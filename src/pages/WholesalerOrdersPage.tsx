import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Download, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import type { WholesalerOrderItem, WholesalerOrderList } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { VoiceInput } from '../components/VoiceInput';
import { downloadWholesalerOrderPdf } from '../utils/pdfGenerator';

export default function WholesalerOrdersPage() {
  const { user, voiceLang } = useAuth();
  const [orders, setOrders] = useState<WholesalerOrderList[]>([]);
  const [wholesalerName, setWholesalerName] = useState('');
  const [draftItems, setDraftItems] = useState<WholesalerOrderItem[]>([
    { name: '', qty: 1, unit: 'packet' },
  ]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    const res = await apiFetch<{ orders: WholesalerOrderList[] }>('/api/wholesaler-orders');
    setOrders(res.orders);
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (!user) return null;

  function addRow() {
    setDraftItems((prev) => [...prev, { name: '', qty: 1, unit: 'packet' }]);
  }

  function updateRow(idx: number, patch: Partial<WholesalerOrderItem>) {
    setDraftItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function removeRow(idx: number) {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleConfirmOrder(e: React.FormEvent) {
    e.preventDefault();
    const valid = draftItems.filter((it) => it.name.trim());
    if (valid.length === 0) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ order: WholesalerOrderList }>('/api/wholesaler-orders', {
        method: 'POST',
        body: JSON.stringify({
          wholesalerName: wholesalerName.trim() || 'Preferred Wholesaler',
          items: valid,
          status: 'confirmed',
        }),
      });
      setDraftItems([{ name: '', qty: 1, unit: 'packet' }]);
      setWholesalerName('');
      setStatusMsg('Wholesaler delivery list confirmed & saved! Download PDF anytime.');
      await loadOrders();
      downloadWholesalerOrderPdf(res.order, user?.businessName || 'VaaniFlow Store');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="vf-page-title font-extrabold text-[#292820]">
              Wholesaler Delivery Order List
            </h1>
            <p className="mt-1 text-sm text-[#77736B]">
              Speak or type items to send to your wholesaler — saved in a separate log with instant PDF download.
            </p>
          </div>
          <span className="rounded-full border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-1 text-xs font-semibold text-[#294B38]">
            Separate from Inventory &amp; Khatabook
          </span>
        </div>

        <VoiceCommandBar
          role={user.role}
          language={voiceLang}
          onExecuted={() => {
            loadOrders();
          }}
        />

        <form onSubmit={handleConfirmOrder} className="vf-card space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#292820]">
              <ClipboardList className="h-5 w-5 text-[#294B38]" /> Build &amp; Confirm Delivery List
            </h2>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3 py-1.5 text-xs font-bold text-[#294B38] hover:bg-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Item
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#77736B]">
              Wholesaler Name (Optional)
            </label>
            <VoiceInput
              type="text"
              value={wholesalerName}
              onChange={(e) => setWholesalerName(e.target.value)}
              onVoiceValue={(v) => setWholesalerName(v)}
              placeholder="e.g., Gupta FMCG Wholesale Mart"
            />
          </div>

          <div className="space-y-2.5">
            {draftItems.map((row, idx) => (
              <div key={idx} className="grid gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <VoiceInput
                    type="text"
                    value={row.name}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                    onVoiceValue={(v) => updateRow(idx, { name: v })}
                    placeholder="Item name (e.g., Maggi 2-Minute Noodles)"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min={1}
                    value={row.qty}
                    onChange={(e) => updateRow(idx, { qty: Number(e.target.value) || 1 })}
                    className="min-h-[44px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
                    placeholder="Qty"
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={row.unit}
                    onChange={(e) => updateRow(idx, { unit: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
                  >
                    <option value="packet">packet</option>
                    <option value="kg">kg</option>
                    <option value="box">box</option>
                    <option value="carton">carton</option>
                    <option value="bora">bora</option>
                    <option value="pcs">pcs</option>
                    <option value="litre">litre</option>
                  </select>
                </div>
                <div className="flex items-center sm:col-span-1">
                  {draftItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="rounded-xl p-2 text-red-600 hover:bg-red-50"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#294B38] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#203D2D] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Confirming...' : 'Confirm & Download List PDF'}
            </button>
            {statusMsg && <span className="text-xs font-semibold text-[#294B38]">{statusMsg}</span>}
          </div>
        </form>

        <div className="vf-card p-5 sm:p-6">
          <h2 className="mb-4 text-base font-bold text-[#292820]">
            Saved Wholesaler Delivery Order Log ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DFD4C7] bg-[#F5F1EA] p-6 text-center text-sm text-[#77736B]">
              No wholesaler delivery lists yet. Speak &quot;50 packet maggi, 10 kilo atta wholesaler ko bhejna hai&quot; or add items above.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#DFD4C7] bg-[#F5F1EA] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#292820]">{order.wholesalerName}</span>
                      <span className="rounded-full bg-[#DCE9DD] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#294B38]">
                        {order.status}
                      </span>
                      <span className="text-xs text-[#77736B]">{order.date}</span>
                    </div>
                    <div className="mt-1.5 text-xs text-[#55524B]">
                      {order.items.map((it) => `${it.name} (${it.qty} ${it.unit})`).join(' • ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadWholesalerOrderPdf(order, user.businessName)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#294B38] bg-white px-4 py-2 text-xs font-bold text-[#294B38] hover:bg-[#DCE9DD]/40"
                  >
                    <Download className="h-3.5 w-3.5" /> Download List PDF
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
