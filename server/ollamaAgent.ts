import type {
  ModuleId,
  StaffSop,
  SupportedLanguage,
  UserRole,
  VoiceIntentType,
  VoiceParseResult,
} from '../shared/types.ts';
import { findBestCatalogMatch, searchCatalog } from './catalog.ts';

const OLLAMA_BASE_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const PREFERRED_MODEL = process.env.OLLAMA_MODEL || '';

export interface OllamaStatus {
  available: boolean;
  activeModel: string | null;
  models: string[];
  url: string;
}

export async function getOllamaStatus(): Promise<OllamaStatus> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return { available: false, activeModel: null, models: [], url: OLLAMA_BASE_URL };
    }
    const json = (await res.json()) as { models?: { name: string }[] };
    const models = (json.models ?? []).map((m) => m.name);
    let activeModel: string | null = null;

    if (PREFERRED_MODEL && models.includes(PREFERRED_MODEL)) {
      activeModel = PREFERRED_MODEL;
    } else if (models.find((m) => m.startsWith('vaaniflow'))) {
      activeModel = models.find((m) => m.startsWith('vaaniflow')) ?? null;
    } else if (models.find((m) => m.startsWith('llama3'))) {
      activeModel = models.find((m) => m.startsWith('llama3')) ?? null;
    } else if (models.length > 0) {
      activeModel = models[0];
    }

    return { available: true, activeModel, models, url: OLLAMA_BASE_URL };
  } catch {
    return { available: false, activeModel: null, models: [], url: OLLAMA_BASE_URL };
  }
}

export interface VoiceParseContext {
  role: UserRole;
  subCategory: string;
  language: SupportedLanguage;
  mode?: 'workspace' | 'onboarding' | 'staff_learn';
  sops?: StaffSop[];
}

export async function parseVoiceCommand(
  transcript: string,
  context: VoiceParseContext,
): Promise<VoiceParseResult> {
  const cleanTranscript = transcript.trim();
  const mathResult = parseMathCommand(cleanTranscript, context);
  if (mathResult) return mathResult;

  const status = await getOllamaStatus();

  if (status.available && status.activeModel) {
    try {
      const ollamaResult = await queryOllama(cleanTranscript, context, status.activeModel);
      if (ollamaResult) {
        return ollamaResult;
      }
    } catch {
      // Fall back cleanly to deterministic parser if Ollama times out or returns invalid JSON
    }
  }

  return fallbackParse(cleanTranscript, context);
}

async function queryOllama(
  transcript: string,
  context: VoiceParseContext,
  model: string,
): Promise<VoiceParseResult | null> {
  const sopContext =
    context.sops && context.sops.length > 0
      ? context.sops.map((s) => `- [${s.category}] ${s.title}: ${s.content}`).join('\n')
      : 'No custom SOPs saved yet.';

  const catalogMatches = searchCatalog(transcript, 8);
  const catalogContext =
    catalogMatches.length > 0
      ? catalogMatches
          .map(
            (c) =>
              `- ${c.name} (${c.brand}, ${c.category}, ${c.packSizeG}g): ₹${c.priceInr}, GST ${c.gstPercent ?? 12}%`,
          )
          .join('\n')
      : 'No direct packaged catalog match.';

  const systemPrompt = `You are Vaani Flow's Core Multilingual Voice Agent for Indian small businesses and field workers.
User role: ${context.role}, Trade: ${context.subCategory}, Preferred language: ${context.language}, Mode: ${context.mode ?? 'workspace'}.
Matched Indian Grocery Catalog Items (use these real Price_INR values if user omits price):
${catalogContext}
Saved SOPs for Staff Learning:
${sopContext}

Return ONLY valid JSON with this exact shape:
{
  "intent": "bill" | "udhaar" | "calculate" | "inventory_add" | "inventory_update" | "site_material" | "field_invoice" | "staff_learn" | "onboarding_profile",
  "englishSummary": "concise English summary",
  "confidence": 0.92,
  "data": {
    "items": [{"name": "English item name", "qty": 1, "unit": "kg|pcs|unit", "rate": 0, "amount": 0}],
    "customerName": "optional string",
    "isUdhaar": false,
    "totalAmount": 0,
    "expression": "math expression if calculate",
    "calcResult": 0,
    "inventoryItem": {"name": "string", "qty": 1, "unit": "pcs", "sellPrice": 0},
    "siteName": "optional site name",
    "materialStatus": "needed" | "to_order" | "done",
    "dueDate": "optional YYYY-MM-DD or Tomorrow",
    "laborCharge": 0,
    "answer": "step-by-step guidance if staff_learn",
    "onboarding": {"role": "shopkeeper|wholesaler|field_worker", "staffType": "owner|staff", "subCategory": "string", "language": "Hinglish|Hindi|English|Marathi|Tamil|Telugu|Bengali|Gujarati"}
  }
}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: transcript },
      ],
    }),
  });
  clearTimeout(timer);

  if (!res.ok) return null;
  const payload = (await res.json()) as { message?: { content?: string } };
  const rawContent = payload.message?.content;
  if (!rawContent) return null;

  const parsed = JSON.parse(rawContent) as Partial<VoiceParseResult>;
  if (!parsed.intent) return null;

  return {
    intent: parsed.intent as VoiceIntentType,
    engine: 'ollama',
    model,
    transcript,
    englishSummary: parsed.englishSummary || transcript,
    confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.9,
    data: parsed.data || {},
  };
}

export function evaluateSpokenMath(input: string): { expression: string; result: number } | null {
  const normalized = input
    .toLowerCase()
    .replace(/kitna hua|kitna|total|calculate|hisab|batao|equals|=/g, '')
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/(\d)\s*x\s*(?=\d)/g, '$1*')
    .replace(/\b(into|guna|times|x|multiply by)\b/g, '*')
    .replace(/\b(plus|jod|add)\b/g, '+')
    .replace(/\b(minus|ghata|less)\b/g, '-')
    .replace(/\b(divide by|divided by|divide|bhag)\b/g, '/')
    .replace(/\b(rupees?|rs)\b\.?/g, ' ')
    .replace(/,/g, '')
    .replace(/[^0-9a-z+\-*/().\s]/g, ' ')
    .trim();

  if (
    !normalized ||
    /[a-z]/.test(normalized) ||
    /\d\s+\d/.test(normalized) ||
    !/\d/.test(normalized) ||
    !/[+\-*/]/.test(normalized)
  ) {
    return null;
  }

  try {
    // Safe arithmetic-only evaluation
    const sanitized = normalized.replace(/\s+/g, '');
    if (!/^[0-9+\-*/().]+$/.test(sanitized)) return null;
    const result = Function(`"use strict"; return (${sanitized})`)();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return { expression: sanitized, result: Math.round(result * 100) / 100 };
    }
  } catch {
    return null;
  }
  return null;
}

function parseMathCommand(
  transcript: string,
  context: VoiceParseContext,
): VoiceParseResult | null {
  if (context.mode === 'onboarding' || context.mode === 'staff_learn') return null;

  const math = evaluateSpokenMath(transcript);
  if (!math || /kilo|kg|gram|g\b|packet|bora|pipe|udhaar|site/i.test(transcript)) return null;

  return {
    intent: 'calculate',
    engine: 'fallback',
    transcript,
    englishSummary: `${math.expression} = ${math.result}`,
    confidence: 0.94,
    data: { expression: math.expression, calcResult: math.result },
  };
}

const HINDI_ENGLISH_DICT: Record<string, string> = {
  aata: 'Wheat Flour (Atta)',
  chawal: 'Rice',
  cheeni: 'Sugar',
  jeera: 'Cumin Seeds (Jeera)',
  tel: 'Cooking Oil',
  daal: 'Lentils (Dal)',
  namak: 'Salt',
  chai: 'Tea Powder',
  doodh: 'Milk',
  gas: 'AC Gas Refill',
  'copper pipe': 'Copper Pipe',
  capacitor: 'Capacitor',
  switch: 'Electrical Switch',
  wire: 'Electrical Wire',
  pipe: 'PVC Pipe',
  tap: 'Water Tap',
};

function translateItemName(raw: string): string {
  const lower = raw.trim().toLowerCase();
  for (const [key, eng] of Object.entries(HINDI_ENGLISH_DICT)) {
    if (lower.includes(key)) return eng;
  }
  return raw
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fallbackParse(transcript: string, context: VoiceParseContext): VoiceParseResult {
  const lower = transcript.toLowerCase();

  // 0. Global Voice Navigation, Language Switch & PDF Download (Hands-Free Control)
  if (/download.*(pdf|bill|invoice)|(pdf|bill|invoice).*download/i.test(lower)) {
    return {
      intent: 'download_pdf',
      engine: 'fallback',
      transcript,
      englishSummary: 'Downloading latest detailed bill PDF',
      confidence: 0.95,
      data: {},
    };
  }

  if (/(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada).*(?:mein|karo|language|switch|change|set)|(?:language|bhasha).*(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada)/i.test(lower)) {
    let uiLangCode: 'en' | 'hi' | 'mr' | 'ta' | 'te' | 'bn' | 'gu' | 'pa' | 'kn' = 'hi';
    if (/english/i.test(lower)) uiLangCode = 'en';
    else if (/marathi/i.test(lower)) uiLangCode = 'mr';
    else if (/tamil/i.test(lower)) uiLangCode = 'ta';
    else if (/telugu/i.test(lower)) uiLangCode = 'te';
    else if (/bengali/i.test(lower)) uiLangCode = 'bn';
    else if (/gujarati/i.test(lower)) uiLangCode = 'gu';
    else if (/punjabi/i.test(lower)) uiLangCode = 'pa';
    else if (/kannada/i.test(lower)) uiLangCode = 'kn';
    return {
      intent: 'set_language',
      engine: 'fallback',
      transcript,
      englishSummary: `Switching website language`,
      confidence: 0.95,
      data: { uiLangCode },
    };
  }

  if (/\b(open|kholo|jao|dikhao|show|go to)\b/i.test(lower)) {
    let route = '';
    if (/khatabook|khata/i.test(lower)) route = '/khatabook';
    else if (/billing|bill page|calculator/i.test(lower)) route = '/billing';
    else if (/inventory|stock/i.test(lower)) route = '/inventory';
    else if (/site/i.test(lower)) route = '/sites';
    else if (/invoice/i.test(lower)) route = '/invoices';
    else if (/learning|training|staff|sop/i.test(lower)) route = '/learning';
    else if (/setting|customize/i.test(lower)) route = '/settings';
    else if (/home|dashboard/i.test(lower)) route = '/dashboard';
    if (route) {
      return {
        intent: 'navigate',
        engine: 'fallback',
        transcript,
        englishSummary: `Opening ${route.replace('/', '')}`,
        confidence: 0.95,
        data: { route },
      };
    }
  }

  // 1. Onboarding mode
  if (context.mode === 'onboarding') {
    let role: UserRole = context.role;
    if (/wholesal|distributor|thok/i.test(lower)) role = 'wholesaler';
    else if (/electric|plumb|ac|mechanic|field|site|carpenter|contractor|painter/i.test(lower)) role = 'field_worker';
    else if (/shop|kirana|dukaan|hardware|chemist|medical|store/i.test(lower)) role = 'shopkeeper';

    const staffType = /staff|helper|worker|apprentice|naya|junior/i.test(lower) ? 'staff' : 'owner';
    let subCategory = 'Kirana / Grocery';
    if (role === 'field_worker') {
      if (/ac/i.test(lower)) subCategory = 'AC / Appliance Mechanic';
      else if (/plumb/i.test(lower)) subCategory = 'Plumber';
      else if (/electric/i.test(lower)) subCategory = 'Electrician';
      else subCategory = 'Site Contractor';
    } else if (role === 'wholesaler') {
      subCategory = 'FMCG Distributor';
    } else if (/hardware/i.test(lower)) {
      subCategory = 'Hardware';
    } else if (/chemist|medical/i.test(lower)) {
      subCategory = 'Medical / Chemist';
    }

    const modules: ModuleId[] =
      role === 'field_worker'
        ? ['site_materials', 'field_invoice', 'calculator', 'staff_learning']
        : ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'];

    return {
      intent: 'onboarding_profile',
      engine: 'fallback',
      transcript,
      englishSummary: `Configured workspace for ${role.replace('_', ' ')} (${subCategory})`,
      confidence: 0.88,
      data: {
        onboarding: { role, staffType, subCategory, language: context.language, modules },
      },
    };
  }

  // 2. Staff learning / SOP question
  if (
    context.mode === 'staff_learn' ||
    /kaise|how to|safety|steps|sikhao|naya staff|rule|standard rate/i.test(lower)
  ) {
    const matchingSop = context.sops?.find((s) =>
      lower.split(/\s+/).some((w) => w.length > 3 && (s.title.toLowerCase().includes(w) || s.content.toLowerCase().includes(w))),
    );
    const answer = matchingSop
      ? `${matchingSop.title}: ${matchingSop.content}`
      : context.role === 'field_worker'
        ? 'Step 1: Turn off main power supply before inspection. Step 2: Log required materials by site name. Step 3: Speak parts & service charge at the end to generate the English PDF invoice.'
        : 'Step 1: Tap the mic and speak items + quantities in Hinglish. Step 2: Mention customer name if it is udhaar. Step 3: Confirm the card to auto-update stock and Khatabook.';

    return {
      intent: 'staff_learn',
      engine: 'fallback',
      transcript,
      englishSummary: 'Step-by-step staff guidance ready',
      confidence: 0.86,
      data: { answer },
    };
  }

  // 3. Voice Calculator
  const mathResult = parseMathCommand(transcript, context);
  if (mathResult) return mathResult;

  // 4. Inventory Add
  if (/stock|inventory|add kar|jod do|godown/i.test(lower) && !/udhaar|bill|site/i.test(lower)) {
    const match = transcript.match(/(\d+)\s*(packet|kg|kilo|pcs|piece|bora|carton|box)?\s+([a-zA-Z\s]+?)(?:\s+stock|\s+inventory|$)/i);
    const qty = match ? Number(match[1]) : 10;
    const unit = match?.[2] || 'pcs';
    const name = translateItemName(match?.[3] || 'General Item');
    return {
      intent: 'inventory_add',
      engine: 'fallback',
      transcript,
      englishSummary: `Add ${qty} ${unit} of ${name} to inventory`,
      confidence: 0.87,
      data: { inventoryItem: { name, qty, unit, sellPrice: 50 } },
    };
  }

  // 5. Field Worker Site Material
  if (
    context.role === 'field_worker' &&
    (/site|mangwana|chahiye|order|needed|kal/i.test(lower) && !/invoice|bill|charge|service|mr\.?\s/i.test(lower))
  ) {
    const siteMatch = transcript.match(/([a-zA-Z]+)\s+site/i);
    const siteName = siteMatch ? `${siteMatch[1]} Site` : 'Main Site';
    const itemMatches = [...transcript.matchAll(/(\d+)\s+([a-zA-Z\s]+?)(?=,|aur|and|kal|mangwana|chahiye|$)/gi)];
    const items =
      itemMatches.length > 0
        ? itemMatches.map((m) => ({
            name: translateItemName(m[2]),
            qty: Number(m[1]),
            unit: 'pcs',
            rate: 0,
            amount: 0,
          }))
        : [{ name: 'Site Material', qty: 1, unit: 'pcs', rate: 0, amount: 0 }];

    return {
      intent: 'site_material',
      engine: 'fallback',
      transcript,
      englishSummary: `Log ${items.length} material(s) for ${siteName}`,
      confidence: 0.89,
      data: {
        siteName,
        items,
        materialStatus: /mangwana|order/i.test(lower) ? 'to_order' : 'needed',
        dueDate: /kal|tomorrow/i.test(lower) ? 'Tomorrow' : undefined,
      },
    };
  }

  // 6. Field Worker End-of-Job Invoice
  if (context.role === 'field_worker') {
    const custMatch = transcript.match(/(?:mr\.?|mrs\.?|shri)?\s*([A-Z][a-z]+)\s+(?:ke ghar|site|ka|ki)/i);
    const customerName = custMatch ? custMatch[1] : 'Walk-in Customer';
    const numberParts = [...transcript.matchAll(/([a-zA-Z\s]+?)\s+(\d{2,6})\b/gi)];

    let laborCharge = 0;
    const items = [];
    for (const part of numberParts) {
      const label = part[1].replace(/.*?(ke ghar|and|aur|,)/i, '').trim();
      const amt = Number(part[2]);
      if (/service|labour|labor|majdoori|visit/i.test(label)) {
        laborCharge += amt;
      } else if (label.length > 1) {
        items.push({ name: translateItemName(label), qty: 1, unit: 'job', rate: amt, amount: amt });
      }
    }
    const itemsTotal = items.reduce((sum, i) => sum + i.amount, 0);
    const totalAmount = itemsTotal + laborCharge;

    return {
      intent: 'field_invoice',
      engine: 'fallback',
      transcript,
      englishSummary: `English PDF Invoice for ${customerName} (Total ₹${totalAmount})`,
      confidence: 0.9,
      data: {
        customerName,
        siteName: `${customerName} Residence`,
        items,
        laborCharge,
        totalAmount,
      },
    };
  }

  // 7. Shopkeeper / Wholesaler Rush-Hour Billing & Udhaar
  const isUdhaar = /udhaar|khate|credit|baaki/i.test(lower);
  const custMatch = transcript.match(/([A-Za-z]+)\s+(?:ke|ka|ki)\s+(?:udhaar|khate)/i);
  const customerName = custMatch ? custMatch[1] : isUdhaar ? 'Regular Customer' : undefined;

  const itemRegex = /(\d+)\s*(kilo|kg|gram|gm|g|packet|packets|bora|pcs|litre|l)?\s*([a-zA-Z&\s]{2,25}?)(?:\s+(\d+))?(?=,|\band\b|\baur\b|\bke\b|\bka\b|\bki\b|$)/gi;
  const LOOSE_ITEM_WORDS = /\b(jeera|aata|atta|chawal|rice|cheeni|sugar|dal|daal|namak|salt|haldi|mirch|besan|maida|suji|poha|oil|tel)\b/i;
  const items = [];
  for (const m of transcript.matchAll(itemRegex)) {
    const qty = Number(m[1]);
    const unit = m[2] || 'pcs';
    const rawName = m[3].trim();
    if (!rawName || /udhaar|khate|mein|rupaye|rs|plus|into/i.test(rawName)) continue;

    const isLoose = LOOSE_ITEM_WORDS.test(rawName) || /^(kg|kilo|gram|gm|g)$/i.test(unit);
    const catalogHit = !isLoose ? findBestCatalogMatch(rawName) : null;
    const unitRate = m[4]
      ? Math.round((Number(m[4]) / qty) * 100) / 100
      : catalogHit
        ? catalogHit.priceInr
        : 0;
    const explicitAmount = m[4] ? Number(m[4]) : Math.round(unitRate * qty * 100) / 100;
    const gstPercent = isLoose ? 0 : (catalogHit?.gstPercent ?? 12);
    const gstAmount = Math.round(((explicitAmount * gstPercent) / 100) * 100) / 100;

    items.push({
      name: catalogHit ? catalogHit.name : translateItemName(rawName),
      qty,
      unit,
      rate: unitRate,
      amount: explicitAmount,
      gstPercent,
      gstAmount,
      brand: catalogHit?.brand,
      category: isLoose ? 'Loose Kirana Item' : catalogHit?.category,
    });
  }

  const fallbackTotal = items.reduce((s, i) => s + i.amount, 0) || 100;

  return {
    intent: isUdhaar ? 'udhaar' : 'bill',
    engine: 'fallback',
    transcript,
    englishSummary: `${isUdhaar ? 'Udhaar' : 'Bill'} of ₹${fallbackTotal}${customerName ? ` for ${customerName}` : ''}`,
    confidence: 0.88,
    data: {
      items,
      customerName,
      isUdhaar,
      totalAmount: fallbackTotal,
    },
  };
}
