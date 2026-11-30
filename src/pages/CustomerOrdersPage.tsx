import { useCallback, useEffect, useState } from 'react';
import { ShoppingBag, CheckCircle2, Phone, PackageCheck } from 'lucide-react';
import type { CustomerOrder } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import TruckLoader from '../components/TruckLoader';

export default function CustomerOrdersPage() {
  const { user, voiceLang } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ orders: CustomerOrder[] }>('/api/customer/orders');
      setOrders(res.orders);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (!user) return null;

  async function updateStatus(id: string, status: 'accepted' | 'ready' | 'completed') {
    await apiFetch(`/api/customer/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadOrders();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="vf-page-title font-extrabold text-[#292820]">
            Incoming Customer Orders
          </h1>
          <p className="mt-1 text-sm text-[#77736B]">
            Orders placed by nearby customers from the Customer Portal. Completing an order auto-updates stock &amp; Khatabook.
          </p>
        </div>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={loadOrders} />

        {loading ? (
          <TruckLoader label="Loading incoming customer orders..." />
        ) : orders.length === 0 ? (
          <div className="vf-card p-8 text-center text-sm text-[#77736B]">
            No customer orders yet. When local shoppers order from your live stock, they appear here instantly.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div
                key={o.id}
                className="vf-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-[#294B38]" />
                    <span className="text-sm font-bold text-[#292820]">{o.customerName}</span>
                    <span className="rounded-full bg-[#DCE9DD] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#294B38]">
                      {o.status}
                    </span>
                    <span className="rounded-full border border-[#DFD4C7] bg-[#F5F1EA] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#292820]">
                      {o.deliveryType} • {o.paymentMethod}
                    </span>
                  </div>
                  <div className="text-[#55524B]">
                    {o.items.map((it) => `${it.name} (${it.qty} ${it.unit} — ₹${it.amount})`).join(' • ')}
                  </div>
                  <div className="flex items-center gap-4 font-bold text-[#294B38]">
                    <span>Total: ₹{o.totalAmount}</span>
                    {o.customerPhone && (
                      <a href={`tel:${o.customerPhone}`} className="inline-flex items-center gap-1 hover:underline">
                        <Phone className="h-3.5 w-3.5" /> {o.customerPhone}
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {o.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(o.id, 'accepted')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accept Order
                    </button>
                  )}
                  {(o.status === 'pending' || o.status === 'accepted') && (
                    <button
                      type="button"
                      onClick={() => updateStatus(o.id, 'ready')}
                      className="rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3.5 py-2 text-xs font-bold text-[#292820] hover:bg-white"
                    >
                      Mark Ready
                    </button>
                  )}
                  {o.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(o.id, 'completed')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#294B38] bg-white px-3.5 py-2 text-xs font-bold text-[#294B38] hover:bg-[#DCE9DD]/40"
                    >
                      <PackageCheck className="h-3.5 w-3.5" /> Complete &amp; Bill
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
