import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  ClipboardList,
  FileText,
  GraduationCap,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FieldInvoice, InventoryItem, KhataEntry, SiteMaterial } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { InteractiveTiltCard } from '../components/InteractiveTiltCard';
import { UI_TEXT } from '../i18n/translations';

export default function DashboardPage() {
  const { user, uiLang, voiceLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [ollamaStatus, setOllamaStatus] = useState<{ available: boolean; activeModel: string | null }>({
    available: false,
    activeModel: null,
  });
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [khata, setKhata] = useState<KhataEntry[]>([]);
  const [summary, setSummary] = useState({ totalSales: 0, totalUdhaar: 0, totalExpenses: 0, netProfit: 0 });
  const [materials, setMaterials] = useState<SiteMaterial[]>([]);
  const [invoices, setInvoices] = useState<FieldInvoice[]>([]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const health = await apiFetch<{ ollama: { available: boolean; activeModel: string | null } }>('/api/health');
    setOllamaStatus(health.ollama);

    if (user.role === 'field_worker') {
      const [m, inv] = await Promise.all([
        apiFetch<{ materials: SiteMaterial[] }>('/api/sites/materials'),
        apiFetch<{ invoices: FieldInvoice[] }>('/api/invoices'),
      ]);
      setMaterials(m.materials);
      setInvoices(inv.invoices);
    } else {
      const [inv, kh] = await Promise.all([
        apiFetch<{ items: InventoryItem[] }>('/api/inventory'),
        apiFetch<{ entries: KhataEntry[]; summary: typeof summary }>('/api/khata'),
      ]);
      setInventory(inv.items);
      setKhata(kh.entries);
      setSummary(kh.summary);
    }
  }, [user]);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadData]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const monthPrefix = todayStr.slice(0, 7);

  const todaysSales = useMemo(
    () =>
      khata
        .filter((k) => k.date === todayStr && (k.type === 'sale' || k.type === 'udhaar'))
        .reduce((sum, k) => sum + k.totalAmount, 0),
    [khata, todayStr],
  );

  const monthlyRevenue = useMemo(
    () =>
      khata
        .filter((k) => k.date.startsWith(monthPrefix) && (k.type === 'sale' || k.type === 'udhaar'))
        .reduce((sum, k) => sum + k.totalAmount, 0),
    [khata, monthPrefix],
  );

  const monthlyBilled = useMemo(
    () =>
      invoices
        .filter((inv) => inv.date.startsWith(monthPrefix))
        .reduce((sum, inv) => sum + inv.totalAmount, 0),
    [invoices, monthPrefix],
  );

  const chartData = useMemo(() => {
    const byDate = new Map<string, { date: string; revenue: number; profit: number }>();

    if (user?.role === 'field_worker') {
      invoices.forEach((inv) => {
        const cur = byDate.get(inv.date) ?? { date: inv.date, revenue: 0, profit: 0 };
        cur.revenue += inv.totalAmount;
        cur.profit += Math.round(inv.totalAmount * 0.65);
        byDate.set(inv.date, cur);
      });
    } else {
      khata.forEach((k) => {
        if (k.type !== 'sale' && k.type !== 'udhaar') return;
        const cur = byDate.get(k.date) ?? { date: k.date, revenue: 0, profit: 0 };
        cur.revenue += k.totalAmount;
        cur.profit += k.profitAmount;
        byDate.set(k.date, cur);
      });
    }

    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10)
      .map((row) => ({ ...row, label: row.date.slice(5) }));
  }, [khata, invoices, user?.role]);

  if (!user) return null;

  const outOfStockCount = inventory.filter((i) => i.stock <= 0).length;
  const lowStockCount = inventory.filter((i) => i.stock > 0 && i.stock <= i.lowStockThreshold).length;
  const availableCount = inventory.filter((i) => i.stock > i.lowStockThreshold).length;

  const uniqueSites = new Set(materials.map((m) => m.siteName)).size;
  const pendingMaterials = materials.filter((m) => m.status !== 'done').length;
  const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);

  return (
    <AppShell
      ollamaOnline={ollamaStatus.available}
      ollamaModel={ollamaStatus.activeModel}
    >
      <div className="space-y-6">
        {/* Top Business Overview Header */}
        <section className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DFD4C7] pb-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#668875]">
              <span>{user.subCategory}</span>
              <span className="text-[#B7A394]">•</span>
              <span>Voice: {voiceLang}</span>
            </div>
            <h1 className="vf-page-title mt-1 truncate font-extrabold text-[#292820]">
              {user.businessName}
            </h1>
            <p className="mt-0.5 text-xs text-[#77736B]">
              {t.home} • {user.name}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B7A394] bg-white px-3 py-1.5 text-xs font-semibold text-[#294B38] min-[1025px]:hidden">
            <Calendar className="h-3.5 w-3.5 text-[#668875]" />
            {todayStr}
          </div>
        </section>

        {/* Prominent Voice Assistant Card */}
        <section aria-label="Voice assistant">
          <VoiceCommandBar
            role={user.role}
            language={voiceLang}
            showOrb
            onExecuted={() => loadData()}
          />
        </section>

        {/* Business Metrics */}
        <section aria-label="Business metrics">
          {user.role === 'field_worker' ? (
            <div className="vf-metrics-grid">
              <InteractiveTiltCard maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                    <span>{t.activeSites}</span>
                    <Wrench className="h-4 w-4 text-[#294B38]" />
                  </div>
                  <div className="vf-metric-value mt-2 font-extrabold text-[#294B38]">{uniqueSites}</div>
                  <div className="mt-1 text-[11px] text-[#77736B]">Tracked job locations</div>
                </div>
              </InteractiveTiltCard>

              <InteractiveTiltCard maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                    <span>{t.pendingMaterials}</span>
                    <ClipboardList className="h-4 w-4 text-amber-700" />
                  </div>
                  <div className="vf-metric-value mt-2 font-extrabold text-amber-800">
                    {pendingMaterials}
                  </div>
                  <div className="mt-1 text-[11px] text-[#77736B]">Needed or to order</div>
                </div>
              </InteractiveTiltCard>

              <InteractiveTiltCard maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                    <span>Monthly Revenue</span>
                    <FileText className="h-4 w-4 text-[#668875]" />
                  </div>
                  <div className="vf-metric-value mt-2 font-extrabold text-[#294B38]">
                    ₹{monthlyBilled}
                  </div>
                  <div className="mt-1 text-[11px] text-[#77736B]">{invoices.length} invoices</div>
                </div>
              </InteractiveTiltCard>

              <InteractiveTiltCard maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                    <span>{t.totalBilled}</span>
                    <IndianRupee className="h-4 w-4 text-[#294B38]" />
                  </div>
                  <div className="vf-metric-value mt-2 font-extrabold text-[#294B38]">
                    ₹{totalBilled}
                  </div>
                  <div className="mt-1 text-[11px] text-[#668875]">All completed invoices</div>
                </div>
              </InteractiveTiltCard>
            </div>
          ) : (
            <div className="vf-metrics-grid">
              {user.staffType !== 'staff' && (
                <>
                  <InteractiveTiltCard maxTilt={3}>
                    <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                        <span>Today&apos;s Sales</span>
                        <IndianRupee className="h-4 w-4 text-[#294B38]" />
                      </div>
                      <div className="vf-metric-value mt-2 font-extrabold text-[#294B38]">
                        ₹{todaysSales}
                      </div>
                      <div className="mt-1 text-[11px] text-[#77736B]">Cash, UPI &amp; udhaar today</div>
                    </div>
                  </InteractiveTiltCard>

                  <InteractiveTiltCard maxTilt={3}>
                    <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                        <span>Monthly Revenue</span>
                        <Receipt className="h-4 w-4 text-[#668875]" />
                      </div>
                      <div className="vf-metric-value mt-2 font-extrabold text-[#294B38]">
                        ₹{monthlyRevenue}
                      </div>
                      <div className="mt-1 text-[11px] text-[#77736B]">
                        All-time sales: ₹{summary.totalSales}
                      </div>
                    </div>
                  </InteractiveTiltCard>
                </>
              )}

              {user.staffType !== 'staff' && (
              <InteractiveTiltCard maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                    <span>Total Profit</span>
                    <TrendingUp className="h-4 w-4 text-[#294B38]" />
                  </div>
                  <div className="vf-metric-value mt-2 font-extrabold text-[#294B38]">
                    {summary.netProfit >= 0
                      ? `+₹${Math.round(summary.netProfit * 100) / 100}`
                      : `-₹${Math.round(Math.abs(summary.netProfit) * 100) / 100}`}
                  </div>
                  <div className="mt-1 text-[11px] text-[#668875]">
                    Pending udhaar: ₹{summary.totalUdhaar}
                  </div>
                </div>
              </InteractiveTiltCard>
              )}

              <InteractiveTiltCard maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#77736B]">
                    <span>Low Stock Alerts</span>
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                  </div>
                  <div className="vf-metric-value mt-2 font-extrabold text-[#292820]">
                    {lowStockCount + outOfStockCount}
                  </div>
                  <div className="mt-1 text-[11px] text-[#77736B]">
                    {lowStockCount} low • {outOfStockCount} out of stock
                  </div>
                </div>
              </InteractiveTiltCard>
            </div>
          )}
        </section>

        {/* Quick Actions */}
        <section aria-label="Quick actions">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-[#77736B]">
            {t.quickActions}
          </h2>
          <div className="vf-actions-grid">
            {user.role !== 'field_worker' ? (
              <>
                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/billing"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <Receipt className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>Create Bill</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">{t.billingCardDesc}</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>

                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/inventory"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <Package className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>Check Stock</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">{t.inventoryCardDesc}</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>

                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/khatabook"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <BookOpen className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>View Profit &amp; Loss</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">{t.khatabookCardDesc}</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>

                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/inventory"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between bg-[#FFFFFF] p-4 sm:p-5"
                  >
                    <Plus className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>Add Product</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">Add items via catalog, scan, or voice</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>
              </>
            ) : (
              <>
                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/sites"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <ClipboardList className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>{t.sites}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">{t.sitesCardDesc}</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>

                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/invoices"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <FileText className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>{t.invoices}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">{t.invoicesCardDesc}</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>

                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/learning"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <GraduationCap className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>{t.learning}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">{t.learningCardDesc}</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>

                <InteractiveTiltCard maxTilt={3}>
                  <Link
                    to="/settings"
                    className="vf-card vf-card-interactive group flex h-full min-h-[104px] flex-col justify-between p-4 sm:p-5"
                  >
                    <Wrench className="h-5 w-5 text-[#294B38]" />
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#292820]">
                        <span>{t.settings}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#77736B] group-hover:text-[#294B38]" />
                      </div>
                      <p className="mt-1 text-xs text-[#77736B]">Adjust role, tools &amp; language</p>
                    </div>
                  </Link>
                </InteractiveTiltCard>
              </>
            )}
          </div>
        </section>

        {/* Analytics + Recent Transactions + Inventory Overview */}
        <section aria-label="Analytics and activity" className="vf-analytics-grid">
          {user.staffType !== 'staff' ? (
          <div className="vf-card min-w-0 p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#DFD4C7] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#292820]">
                  {user.role === 'field_worker' ? 'Billing & Revenue Trend' : 'Revenue & Profit Chart'}
                </h2>
                <p className="text-xs text-[#77736B]">
                  Live daily totals from your recorded business transactions
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#294B38]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#294B38]" /> Revenue
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#668875]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#668875]" /> Profit
                </span>
              </div>
            </div>

            {chartData.length > 0 ? (
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="vfRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#294B38" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#294B38" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="vfProfitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#668875" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#668875" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#EAE0D4" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#77736B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#77736B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#B7A394',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#292820',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#294B38"
                      strokeWidth={2.2}
                      fill="url(#vfRevenueGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="profit"
                      name="Profit"
                      stroke="#668875"
                      strokeWidth={2}
                      fill="url(#vfProfitGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#B7A394] bg-[#F5F1EA] px-4 text-center text-xs text-[#77736B]">
                No sales or billing entries recorded yet. Speak a bill above or open Billing to see live revenue analytics.
              </div>
            )}
          </div>
          ) : (
            <div className="vf-card flex flex-col justify-center p-6 text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#668875]">Store Staff View</div>
              <div className="mt-1 text-base font-extrabold text-[#292820]">{user.businessName}</div>
              <p className="mt-2 text-xs text-[#77736B]">
                You have full access to billing, inventory, udhaar tracking, and AI-personalized Staff Learning. Profit &amp; Loss reports are restricted to the business owner.
              </p>
            </div>
          )}

          <div className="min-w-0 space-y-5">
            {/* Recent Transactions */}
            <div className="vf-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between border-b border-[#DFD4C7] pb-2.5">
                <h2 className="text-sm font-bold text-[#292820]">Recent Transactions</h2>
                <Link
                  to={user.role === 'field_worker' ? '/invoices' : '/khatabook'}
                  className="inline-flex min-h-[36px] items-center px-1 text-xs font-semibold text-[#294B38] hover:underline"
                >
                  View all
                </Link>
              </div>

              {user.role === 'field_worker' ? (
                <div className="space-y-2 text-xs">
                  {invoices.length === 0 ? (
                    <p className="rounded-xl bg-[#F5F1EA] px-3.5 py-3 text-[#77736B]">
                      No invoices created yet.
                    </p>
                  ) : (
                    invoices.slice(0, 4).map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold text-[#292820]">
                            {inv.invoiceNumber} — {inv.customerName}
                          </div>
                          <div className="text-[11px] text-[#77736B]">{inv.date}</div>
                        </div>
                        <span className="shrink-0 font-extrabold text-[#294B38]">
                          ₹{inv.totalAmount}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {khata.length === 0 ? (
                    <p className="rounded-xl bg-[#F5F1EA] px-3.5 py-3 text-[#77736B]">
                      No recent bills or transactions yet.
                    </p>
                  ) : (
                    khata.slice(0, 4).map((k) => (
                      <div
                        key={k.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              k.type === 'udhaar'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#DCE9DD] text-[#294B38]'
                            }`}
                          >
                            {k.type}
                          </span>
                          <span className="truncate font-bold text-[#292820]">
                            {k.customerName || 'Walk-in'} — {k.description}
                          </span>
                        </div>
                        <span className="shrink-0 font-extrabold text-[#294B38]">
                          ₹{k.totalAmount}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Inventory / Site Material Overview */}
            <div className="vf-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between border-b border-[#DFD4C7] pb-2.5">
                <h2 className="text-sm font-bold text-[#292820]">
                  {user.role === 'field_worker' ? 'Site Material Overview' : 'Inventory Overview'}
                </h2>
                <Link
                  to={user.role === 'field_worker' ? '/sites' : '/inventory'}
                  className="inline-flex min-h-[36px] items-center px-1 text-xs font-semibold text-[#294B38] hover:underline"
                >
                  Manage
                </Link>
              </div>

              {user.role === 'field_worker' ? (
                <div className="space-y-2 text-xs">
                  {materials.slice(0, 4).map((mat) => (
                    <div
                      key={mat.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-2"
                    >
                      <span className="truncate font-semibold text-[#292820]">
                        {mat.itemName} ({mat.qty} {mat.unit})
                      </span>
                      <span className="shrink-0 rounded-full border border-[#B7A394] bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#294B38]">
                        {mat.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                  {materials.length === 0 && (
                    <p className="rounded-xl bg-[#F5F1EA] px-3.5 py-3 text-[#77736B]">
                      No site materials logged yet.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-2.5">
                      <div className="text-base font-extrabold text-[#294B38]">{availableCount}</div>
                      <div className="text-[11px] font-semibold text-[#77736B]">Available</div>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
                      <div className="text-base font-extrabold text-amber-800">{lowStockCount}</div>
                      <div className="text-[11px] font-semibold text-amber-800">Low Stock</div>
                    </div>
                    <div className="rounded-xl border border-red-200 bg-red-50 p-2.5">
                      <div className="text-base font-extrabold text-red-700">{outOfStockCount}</div>
                      <div className="text-[11px] font-semibold text-red-700">Out</div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    {inventory.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] px-3 py-2"
                      >
                        <span className="truncate font-semibold text-[#292820]">{item.name}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            item.stock <= 0
                              ? 'bg-red-100 text-red-700'
                              : item.stock <= item.lowStockThreshold
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#DCE9DD] text-[#294B38]'
                          }`}
                        >
                          {item.stock} {item.unit}
                        </span>
                      </div>
                    ))}
                    {inventory.length === 0 && (
                      <p className="rounded-xl bg-[#F5F1EA] px-3.5 py-3 text-[#77736B]">
                        No products added yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
