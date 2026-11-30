import type { VoiceParseResult } from '../../shared/types';

export function recalculatePreviewTotals(preview: VoiceParseResult): VoiceParseResult {
  const items = preview.data.items || [];
  const totalAmount = Math.round(items.reduce((s, it) => s + (it.amount || 0), 0) * 100) / 100;
  const isUdhaar = preview.intent === 'udhaar';
  return {
    ...preview,
    englishSummary:
      preview.intent === 'wholesaler_order'
        ? `Wholesaler delivery list (${items.length} items)`
        : `${isUdhaar ? 'Udhaar' : 'Bill'} of ₹${totalAmount}${preview.data.customerName ? ` for ${preview.data.customerName}` : ''}`,
    data: {
      ...preview.data,
      items,
      isUdhaar,
      totalAmount,
      needsMoreInfo:
        (preview.intent === 'bill' || preview.intent === 'udhaar') &&
        (items.length === 0 || totalAmount <= 0 || items.some((i) => i.amount <= 0)),
    },
  };
}

/**
 * Applies spoken/typed follow-up edits ("maggi hata do", "maggi 3 kar do", "udhaar kar do", "confirm")
 * to an open bill/udhaar/order preview before saving.
 */
export function applyVoiceEditToPreview(
  transcript: string,
  preview: VoiceParseResult,
): { updated: VoiceParseResult; message: string; confirmNow?: boolean } | null {
  if (!['bill', 'udhaar', 'wholesaler_order'].includes(preview.intent)) return null;
  const lower = transcript.toLowerCase().trim();
  const items = [...(preview.data.items || [])];

  if (/^(confirm|save|save karo|theek hai|ok|done|haan|yes)$/i.test(lower)) {
    return { updated: preview, message: 'Confirming & saving...', confirmNow: true };
  }

  // Remove item: "maggi hata do", "remove maggi", "delete atta"
  if (/\b(hata|hatao|remove|delete|nikal|cancel)\b/i.test(lower)) {
    const cleaned = lower.replace(/\b(hata|hatao|do|de|remove|delete|nikal|cancel|ko|se|item)\b/gi, ' ').trim();
    const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
    const remaining = items.filter((it) => {
      const nameLower = it.name.toLowerCase();
      return !tokens.some((tok) => nameLower.includes(tok));
    });
    if (remaining.length < items.length) {
      const updated = recalculatePreviewTotals({
        ...preview,
        data: { ...preview.data, items: remaining },
      });
      return { updated, message: `Item removed. Updated total: ₹${updated.data.totalAmount ?? 0}` };
    }
  }

  // Update quantity: "maggi 3 kar do", "make maggi 5", "atta 2 kilo kar do"
  const qtyMatch = lower.match(/\b(\d+(?:\.\d+)?)\b/);
  if (qtyMatch && /\b(kar\s*do|kr\s*do|make|change|update|set|qty|quantity)\b/i.test(lower)) {
    const nextQty = Math.max(0.25, Number(qtyMatch[1]) || 1);
    const cleaned = lower
      .replace(/\b(\d+(?:\.\d+)?)\b/g, ' ')
      .replace(/\b(kar\s*do|kr\s*do|make|change|update|set|qty|quantity|ko|packet|kilo|kg|pcs)\b/gi, ' ')
      .trim();
    const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
    let changed = false;
    const nextItems = items.map((it) => {
      const nameLower = it.name.toLowerCase();
      if (tokens.length === 0 || tokens.some((tok) => nameLower.includes(tok))) {
        changed = true;
        const unitRate = it.rate > 0 ? it.rate : it.qty > 0 ? it.amount / it.qty : 0;
        const nextAmount = Math.round(unitRate * nextQty * 100) / 100;
        return { ...it, qty: nextQty, rate: Math.round(unitRate * 100) / 100, amount: nextAmount };
      }
      return it;
    });
    if (changed) {
      const updated = recalculatePreviewTotals({
        ...preview,
        data: { ...preview.data, items: nextItems },
      });
      return { updated, message: `Quantity updated. New total: ₹${updated.data.totalAmount ?? 0}` };
    }
  }

  // Toggle bill vs udhaar: "udhaar me kar do" / "sale me kar do"
  if (/\b(udhaar|udhar|khate)\b/i.test(lower) && /\b(kar\s*do|kr\s*do|change|switch|move)\b/i.test(lower)) {
    const updated = recalculatePreviewTotals({ ...preview, intent: 'udhaar' });
    return { updated, message: 'Switched to Udhaar.' };
  }
  if (/\b(sale|bill|cash)\b/i.test(lower) && /\b(kar\s*do|kr\s*do|change|switch|move)\b/i.test(lower)) {
    const updated = recalculatePreviewTotals({ ...preview, intent: 'bill' });
    return { updated, message: 'Switched to Sale Bill.' };
  }

  return null;
}
