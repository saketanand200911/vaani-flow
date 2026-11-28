import { useCallback, useEffect, useState } from 'react';
import { Calculator, FileDown, Receipt, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import type { BillLineItem, KhataEntry } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { VoiceInput } from '../components/VoiceInput';
import ProductScanner from '../components/ProductScanner';
import { downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

interface CatalogSuggestion {
  name: string;
  brand: string;
  category: string;
  priceInr: number;
  gstPercent?: number;
}

const BASIC_ITEMS: {
  label: string;
  name: string;
  unit: string;
  qty: number;
  price: number | '';
  gstPercent: number;
  isLoose: boolean;
}[] = [
  { label: 'Jeera / Cumin Seeds (Loose - Manual Price)', name: 'Cumin Seeds (Jeera)', unit: 'gm', qty: 250, price: '', gstPercent: 0, isLoose: true },
  { label: 'Wheat Flour / Atta (Loose - Manual Price)', name: 'Wheat Flour (Atta)', unit: 'kg', qty: 1, price: '', gstPercent: 0, isLoose: true },
  { label: 'Rice / Chawal (Loose - Manual Price)', name: 'Rice (Chawal)', unit: 'kg', qty: 1, price: '', gstPercent: 0, isLoose: true },
  { label: 'Sugar / Cheeni (Loose - Manual Price)', name: 'Sugar (Cheeni)', unit: 'kg', qty: 1, price: '', gstPercent: 0, isLoose: true },
  { label: 'Toor Dal (Loose - Manual Price)', name: 'Toor Dal', unit: 'kg', qty: 1, price: '', gstPercent: 0, isLoose: true },
  { label: 'Haldi / Turmeric (Loose - Manual Price)', name: 'Turmeric (Haldi)', unit: 'gm', qty: 250, price: '', gstPercent: 0, isLoose: true },
  { label: 'Parle Hide & Seek (Packaged - ₹30)', name: 'HIDE & SEEK', unit: 'pcs', qty: 1, price: 30, gstPercent: 18, isLoose: false },
  { label: 'Britannia Good Day Cashew (Packaged - ₹25)', name: 'Britannia Good Day Cashew Cookies', unit: 'pcs', qty: 1, price: 25, gstPercent: 18, isLoose: false },
  { label: 'Maggi Masala Noodles (Packaged - ₹14)', name: 'Maggi Masala Noodles', unit: 'pcs', qty: 1, price: 14, gstPercent: 18, isLoose: false },
  { label: 'Amul Butter 100g (Packaged - ₹58)', name: 'Amul Butter', unit: 'pcs', qty: 1, price: 58, gstPercent: 12, isLoose: false },
];

export default function BillingPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  // Quick Bill Builder state
  const [itemQuery, setItemQuery] = useState('');
  const [suggestions, setSuggestions] = useState<CatalogSuggestion[]>([]);
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [manualPrice, setManualPrice] = useState('');
  const [gstPercent, setGstPercent] = useState(12);
  const [isLooseItem, setIsLooseItem] = useState(false);
  const [draftItems, setDraftItems] = useState<BillLineItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [billType, setBillType] = useState<'sale' | 'udhaar'>('sale');
  const [savingBill, setSavingBill] = useState(false);

  // Calculator & Saved bills
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState<number | null>(null);
  const [bills, setBills] = useState<KhataEntry[]>([]);

  const loadBills = useCallback(async () => {
    const res = await apiFetch<{ entries: KhataEntry[] }>('/api/khata');
    setBills(res.entries);
  }, []);

  useEffect(() => {
    loadBills();
    const handler = () => loadBills();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadBills]);

  async function handleItemSearch(text: string) {
    setItemQuery(text);
    setIsLooseItem(/\b(jeera|aata|atta|chawal|rice|cheeni|sugar|dal|daal|haldi|loose)\b/i.test(text));
    if (text.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const res = await apiFetch<{ items: CatalogSuggestion[] }>(
      `/api/catalog?q=${encodeURIComponent(text)}`,
    );
    setSuggestions(res.items.slice(0, 6));
  }

  function selectSuggestion(s: CatalogSuggestion) {
    setItemQuery(s.name);
    setManualPrice(String(s.priceInr));
    setGstPercent(s.gstPercent ?? 12);
    setUnit('pcs');
    setIsLooseItem(false);
    setSuggestions([]);
  }

  function selectBasicItem(idxStr: string) {
    const idx = Number(idxStr);
    if (Number.isNaN(idx) || !BASIC_ITEMS[idx]) return;
    const chosen = BASIC_ITEMS[idx];
    setItemQuery(chosen.name);
    setQty(String(chosen.qty));
    setUnit(chosen.unit);
    setManualPrice(chosen.price === '' ? '' : String(chosen.price));
    setGstPercent(chosen.gstPercent);
    setIsLooseItem(chosen.isLoose);
    setSuggestions([]);
  }

  function addDraftItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemQuery.trim() || !manualPrice) return;
    const qNum = Number(qty) || 1;
    const rateNum = Number(manualPrice) || 0;
    // For gm units where price is entered for the whole pack (e.g. 250gm jeera = ₹90), treat amount = rateNum if unit is gm
    const amount = unit === 'gm' ? rateNum : Math.round(qNum * rateNum * 100) / 100;
    const gstAmt = Math.round(((amount * gstPercent) / 100) * 100) / 100;

    setDraftItems((prev) => [
      ...prev,
      {
        name: itemQuery.trim(),
        qty: qNum,
        unit,
        rate: rateNum,
        amount,
        gstPercent,
        gstAmount: gstAmt,
      },
    ]);
    setItemQuery('');
    setManualPrice('');
    setQty('1');
    setSuggestions([]);
  }

  async function saveDraftBill() {
    if (draftItems.length === 0) return;
    setSavingBill(true);
    try {
      const subtotal = draftItems.reduce((s, i) => s + i.amount, 0);
      const gstTotal = Math.round(draftItems.reduce((s, i) => s + (i.gstAmount ?? 0), 0) * 100) / 100;
      const grandTotal = Math.round((subtotal + gstTotal) * 100) / 100;
      await apiFetch('/api/khata', {
        method: 'POST',
        body: JSON.stringify({
          type: billType,
          customerName: customerName.trim() || 'Walk-in Customer',
          description: draftItems.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', '),
          items: draftItems,
          gstTotal,
          totalAmount: grandTotal,
          profitAmount: Math.round(subtotal * 0.15 * 100) / 100,
        }),
      });
      setDraftItems([]);
      setCustomerName('Walk-in Customer');
      loadBills();
    } finally {
      setSavingBill(false);
    }
  }

  async function handleQuickCalc() {
    setCalcResult(null);
    if (!calcExpr.trim()) return;
    const res = await apiFetch<{ data: { calcResult?: number } }>('/api/voice/parse', {
      method: 'POST',
      body: JSON.stringify({ transcript: calcExpr, mode: 'workspace' }),
    });
    setCalcResult(res.data.calcResult ?? null);
  }

  function updateCalcExpr(value: string) {
    setCalcExpr(value);
    setCalcResult(null);
  }

  async function addCalcToKhata() {
    if (calcResult === null) return;
    await apiFetch('/api/khata', {
      method: 'POST',
      body: JSON.stringify({
        type: 'sale',
        customerName: 'Quick Calc Customer',
        description: `Voice Calculator: ${calcExpr} = ${calcResult}`,
        totalAmount: calcResult,
        profitAmount: Math.round(calcResult * 0.15 * 100) / 100,
      }),
    });
    setCalcExpr('');
    setCalcResult(null);
    loadBills();
  }

  if (!user) return null;

  const draftSubtotal = draftItems.reduce((s, i) => s + i.amount, 0);
  const draftGst = Math.round(draftItems.reduce((s, i) => s + (i.gstAmount ?? 0), 0) * 100) / 100;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.billing}</h1>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={() => loadBills()} />

        {/* Quick Bill Builder with Auto-Suggestions & Basic Items Dropdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Quick Bill Builder (Auto-Suggest + Loose Manual Price)
          </h2>

          <form onSubmit={addDraftItem} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-12">
              {/* Packaged Item Auto-Suggest Input (Voice-Enabled) */}
              <div className="relative sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Item Name (Speak or Type for Auto-Suggest)
                </label>
                <VoiceInput
                  type="text"
                  value={itemQuery}
                  onChange={(e) => handleItemSearch(e.target.value)}
                  onVoiceValue={(v) => handleItemSearch(v)}
                  placeholder="e.g., Hide & Seek, Good Day, Jeera..."
                />
                {suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                    {suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => selectSuggestion(s)}
                        className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-blue-50"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {s.brand} • {s.category}
                          </div>
                        </div>
                        <span className="font-bold text-blue-700">
                          ₹{s.priceInr} ({s.gstPercent ?? 12}% GST)
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Qty</label>
                <input
                  type="number"
                  step="any"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm"
                >
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="gm">gm</option>
                  <option value="packet">packet</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {isLooseItem ? 'Manual Price (₹ Loose)' : 'Price (₹ Auto / Manual)'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    required
                    step="any"
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    placeholder={isLooseItem ? 'Enter ₹' : '₹'}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </div>
              </div>
            </div>

            {/* Basic Items Dropdown List */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Or Pick from Basic Daily Items (Loose &amp; Packaged):
              </label>
              <select
                defaultValue=""
                onChange={(e) => {
                  selectBasicItem(e.target.value);
                  e.target.value = '';
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 sm:max-w-md"
              >
                <option value="" disabled>
                  -- Select a basic kirana / loose item --
                </option>
                {BASIC_ITEMS.map((b, i) => (
                  <option key={b.label} value={i}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </form>

          {/* Draft Items Cart */}
          {draftItems.length > 0 && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 space-y-1.5 text-xs">
                {draftItems.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-lg bg-white px-3 py-2">
                    <span>
                      <strong>{it.name}</strong> — {it.qty} {it.unit} (GST {it.gstPercent}%)
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold">₹{it.amount}</span>
                      <button
                        type="button"
                        onClick={() => setDraftItems((p) => p.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <VoiceInput
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    onVoiceValue={(v) => setCustomerName(v)}
                    placeholder="Customer Name"
                    className="bg-white py-1.5 text-xs"
                  />
                  <select
                    value={billType}
                    onChange={(e) => setBillType(e.target.value as 'sale' | 'udhaar')}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="sale">Paid (Cash/UPI)</option>
                    <option value="udhaar">Udhaar (Credit)</option>
                  </select>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold text-slate-900">
                    Total: ₹{Math.round((draftSubtotal + draftGst) * 100) / 100} (incl. ₹{draftGst} GST)
                  </span>
                  <button
                    type="button"
                    disabled={savingBill}
                    onClick={saveDraftBill}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Save Bill
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <ProductScanner
          actionLabel="Add to Bill"
          onAddItem={async (item) => {
            const gstPct = item.gstPercent ?? 12;
            const gstAmt = item.gstAmount ?? Math.round(((item.priceInr * gstPct) / 100) * 100) / 100;
            setDraftItems((prev) => [
              ...prev,
              {
                name: item.name,
                qty: 1,
                unit: 'pcs',
                rate: item.priceInr,
                amount: item.priceInr,
                gstPercent: gstPct,
                gstAmount: gstAmt,
                brand: item.brand,
                category: item.category,
              },
            ]);
          }}
        />

        {/* Voice Calculator */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
            <Calculator className="h-5 w-5 text-blue-600" /> {t.voiceCalcTitle}
          </h2>
          <div className="flex gap-2">
            <div className="flex-1">
              <VoiceInput
                type="text"
                value={calcExpr}
                onChange={(e) => updateCalcExpr(e.target.value)}
                onVoiceValue={updateCalcExpr}
                onKeyDown={(e) => e.key === 'Enter' && handleQuickCalc()}
                placeholder="Speak or type: 450 into 12 plus 300"
              />
            </div>
            <button
              type="button"
              onClick={handleQuickCalc}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t.calculate}
            </button>
          </div>
          {calcResult !== null && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-blue-50 p-3">
              <span className="text-lg font-extrabold text-blue-800">Result: ₹{calcResult}</span>
              <button
                type="button"
                onClick={addCalcToKhata}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                + Save as Bill
              </button>
            </div>
          )}
        </div>

        {/* Detailed Customer Bills with Plain White PDF Download */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <Receipt className="h-5 w-5 text-blue-600" /> {t.customerBills}
          </h2>
          <div className="space-y-3">
            {bills.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{b.customerName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                        b.type === 'udhaar' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {b.type}
                    </span>
                    <span className="text-xs text-slate-500">• {b.date}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {b.items.length > 0
                      ? b.items.map((i) => `${i.name} (${i.qty} ${i.unit} @ ₹${i.rate})`).join(', ')
                      : b.description}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-slate-900">₹{b.totalAmount}</div>
                    {b.type === 'udhaar' && (
                      <div className="text-[11px] font-medium text-slate-500">
                        Paid ₹{b.paidAmount ?? 0} · Remaining ₹
                        {Math.max(
                          0,
                          Math.round((b.totalAmount - (b.paidAmount ?? 0)) * 100) / 100,
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadKhataBillPdf(b, user.businessName)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Bill PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
