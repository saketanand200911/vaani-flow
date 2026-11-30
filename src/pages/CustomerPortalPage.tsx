import { useCallback, useEffect, useState } from 'react';
import {
  MapPin,
  Search,
  ShoppingBag,
  Store,
  CheckCircle2,
  Navigation,
  Plus,
  Minus,
  Phone,
} from 'lucide-react';
import type { CustomerOrder, CustomerOrderItem } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { VoiceInput } from '../components/VoiceInput';
import TruckLoader from '../components/TruckLoader';

interface ShopInventoryMatch {
  id: string;
  name: string;
  stock: number;
  unit: string;
  sellPrice: number;
  inStock: boolean;
}

interface NearbyShop {
  id: string;
  businessName: string;
  ownerName: string;
  subCategory: string;
  address?: string;
  phone?: string;
  distanceKm: number | null;
  matchingItems: ShopInventoryMatch[];
}

export default function CustomerPortalPage() {
  const { user, voiceLang } = useAuth();
  const [query, setQuery] = useState('');
  const [shops, setShops] = useState<NearbyShop[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [cartShopId, setCartShopId] = useState<string | null>(null);
  const [cart, setCart] = useState<CustomerOrderItem[]>([]);
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi'>('cash');
  const [placing, setPlacing] = useState(false);
  const [orderMsg, setOrderMsg] = useState<string | null>(null);

  const loadShopsAndOrders = useCallback(
    async (search = query, lat?: number, lng?: number) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (lat !== undefined && lng !== undefined) {
          params.set('lat', String(lat));
          params.set('lng', String(lng));
        }
        const [sRes, oRes] = await Promise.all([
          apiFetch<{ shops: NearbyShop[] }>(`/api/customer/shops?${params.toString()}`),
          apiFetch<{ orders: CustomerOrder[] }>('/api/customer/orders'),
        ]);
        setShops(sRes.shops);
        setOrders(oRes.orders);
      } finally {
        setLoading(false);
      }
    },
    [query],
  );

  useEffect(() => {
    loadShopsAndOrders('', coords?.lat, coords?.lng);
  }, [coords?.lat, coords?.lng, loadShopsAndOrders]);

  if (!user) return null;

  function detectLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCoords(next);
      loadShopsAndOrders(query, next.lat, next.lng);
    });
  }

  function addToCart(shopId: string, item: ShopInventoryMatch) {
    if (!item.inStock) return;
    if (cartShopId && cartShopId !== shopId) {
      setCart([]);
    }
    setCartShopId(shopId);
    setCart((prev) => {
      const existing = prev.find((c) => c.name === item.name);
      if (existing) {
        return prev.map((c) =>
          c.name === item.name
            ? { ...c, qty: c.qty + 1, amount: Math.round((c.qty + 1) * c.rate * 100) / 100 }
            : c,
        );
      }
      return [...prev, { name: item.name, qty: 1, unit: item.unit, rate: item.sellPrice, amount: item.sellPrice }];
    });
  }

  function updateCartQty(name: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) =>
          c.name === name
            ? { ...c, qty: c.qty + delta, amount: Math.round((c.qty + delta) * c.rate * 100) / 100 }
            : c,
        )
        .filter((c) => c.qty > 0),
    );
  }

  async function placeOrder() {
    if (!cartShopId || cart.length === 0) return;
    setPlacing(true);
    setOrderMsg(null);
    try {
      await apiFetch('/api/customer/orders', {
        method: 'POST',
        body: JSON.stringify({
          shopkeeperId: cartShopId,
          items: cart,
          deliveryType,
          paymentMethod,
        }),
      });
      setCart([]);
      setCartShopId(null);
      setOrderMsg('Order placed! Shopkeeper ke portal par turant bhej diya gaya hai.');
      await loadShopsAndOrders(query, coords?.lat, coords?.lng);
    } finally {
      setPlacing(false);
    }
  }

  const cartTotal = Math.round(cart.reduce((s, c) => s + c.amount, 0) * 100) / 100;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="vf-page-title font-extrabold text-[#292820]">
              Explore Local Shops &amp; Live Stock
            </h1>
            <p className="mt-1 text-sm text-[#77736B]">
              Check real-time stock availability in nearby locality shops and place instant pickup or delivery orders.
            </p>
          </div>
          <button
            type="button"
            onClick={detectLocation}
            className="inline-flex items-center gap-2 rounded-xl bg-[#294B38] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#203D2D]"
          >
            <Navigation className="h-4 w-4" />
            {coords ? 'Location Active' : 'Use My Locality'}
          </button>
        </div>

        <VoiceCommandBar
          role={user.role}
          language={voiceLang}
          onExecuted={() => loadShopsAndOrders(query, coords?.lat, coords?.lng)}
        />

        <div className="vf-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <VoiceInput
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onVoiceValue={(v) => {
                setQuery(v);
                loadShopsAndOrders(v, coords?.lat, coords?.lng);
              }}
              onKeyDown={(e) => e.key === 'Enter' && loadShopsAndOrders(query, coords?.lat, coords?.lng)}
              placeholder="Speak or search item (e.g., Maggi, Atta, Jeera, Oil)..."
            />
          </div>
          <button
            type="button"
            onClick={() => loadShopsAndOrders(query, coords?.lat, coords?.lng)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#294B38] px-5 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
          >
            <Search className="h-4 w-4" /> Check Stock Nearby
          </button>
        </div>

        {orderMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-[#294B38]/30 bg-[#DCE9DD] px-4 py-3 text-xs font-bold text-[#294B38]">
            <CheckCircle2 className="h-4 w-4" /> {orderMsg}
          </div>
        )}

        {cart.length > 0 && (
          <div className="vf-card space-y-3 border-[#294B38] bg-[#DCE9DD]/35 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#292820]">
                <ShoppingBag className="h-5 w-5 text-[#294B38]" /> Your Order Cart (₹{cartTotal})
              </h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <select
                  value={deliveryType}
                  onChange={(e) => setDeliveryType(e.target.value as 'pickup' | 'delivery')}
                  className="rounded-xl border border-[#B7A394] bg-white px-3 py-1.5 font-semibold"
                >
                  <option value="pickup">Self Pickup</option>
                  <option value="delivery">Home Delivery</option>
                </select>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'upi')}
                  className="rounded-xl border border-[#B7A394] bg-white px-3 py-1.5 font-semibold"
                >
                  <option value="cash">Pay Cash</option>
                  <option value="upi">Pay via UPI</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              {cart.map((c) => (
                <div key={c.name} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs">
                  <span className="font-semibold text-[#292820]">
                    {c.name} (₹{c.rate}/{c.unit})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.name, -1)}
                      className="rounded-lg border border-[#DFD4C7] p-1 hover:bg-[#F5F1EA]"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="font-bold">{c.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.name, 1)}
                      className="rounded-lg border border-[#DFD4C7] p-1 hover:bg-[#F5F1EA]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <span className="w-16 text-right font-bold text-[#294B38]">₹{c.amount}</span>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={placing}
              onClick={placeOrder}
              className="rounded-xl bg-[#294B38] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-60"
            >
              {placing ? 'Sending Order...' : `Confirm & Send Order to Shop (₹${cartTotal})`}
            </button>
          </div>
        )}

        {loading ? (
          <TruckLoader label="Checking nearby shops & live stock..." />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {shops.map((shop) => (
              <div key={shop.id} className="vf-card flex flex-col justify-between space-y-4 p-5">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-[#294B38]" />
                        <h2 className="text-base font-bold text-[#292820]">{shop.businessName}</h2>
                      </div>
                      <p className="text-xs text-[#77736B]">
                        {shop.subCategory} • Owner: {shop.ownerName}
                      </p>
                    </div>
                    {shop.distanceKm !== null && (
                      <span className="rounded-full bg-[#DCE9DD] px-2.5 py-1 text-xs font-bold text-[#294B38]">
                        {shop.distanceKm} km
                      </span>
                    )}
                  </div>
                  {(shop.address || shop.phone) && (
                    <div className="flex flex-wrap gap-3 text-[11px] text-[#55524B]">
                      {shop.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#294B38]" /> {shop.address}
                        </span>
                      )}
                      {shop.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-[#294B38]" /> {shop.phone}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#292820]">Live Stock Availability</div>
                  {shop.matchingItems.length === 0 ? (
                    <p className="rounded-xl bg-[#F5F1EA] p-3 text-xs text-[#77736B]">
                      No matching items found in this shop for &ldquo;{query}&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {shop.matchingItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#292820]">{item.name}</div>
                            <div className="text-[11px] text-[#77736B]">
                              ₹{item.sellPrice}/{item.unit} •{' '}
                              <span className={item.inStock ? 'font-bold text-[#294B38]' : 'font-bold text-red-600'}>
                                {item.inStock ? `In Stock (${item.stock} ${item.unit})` : 'Out of Stock'}
                              </span>
                            </div>
                          </div>
                          {item.inStock && (
                            <button
                              type="button"
                              onClick={() => addToCart(shop.id, item)}
                              className="rounded-lg bg-[#294B38] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#203D2D]"
                            >
                              + Add
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="vf-card p-5">
          <h2 className="mb-3 text-base font-bold text-[#292820]">My Placed Orders ({orders.length})</h2>
          {orders.length === 0 ? (
            <p className="text-xs text-[#77736B]">No orders placed yet.</p>
          ) : (
            <div className="space-y-2.5">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#292820]">
                      {o.shopkeeperBusiness} — ₹{o.totalAmount} ({o.deliveryType})
                    </div>
                    <div className="text-[#55524B]">
                      {o.items.map((it) => `${it.name} (${it.qty} ${it.unit})`).join(', ')}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#DCE9DD] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#294B38]">
                    {o.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
