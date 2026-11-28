import { useState } from 'react';
import {
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  Calculator,
  Package,
  BookOpen,
  Calendar,
  Plus,
} from 'lucide-react';
import type { InventoryItem, KhataEntry, ModuleId } from '../../shared/types';
import { apiFetch } from '../api/client';
import { VoiceInput } from './VoiceInput';

interface Props {
  modules: ModuleId[];
  inventory: InventoryItem[];
  khata: KhataEntry[];
  summary: { totalSales: number; totalUdhaar: number; totalExpenses: number; netProfit: number };
  dateFilter: string;
  onDateFilterChange: (date: string) => void;
  onRefresh: () => void;
}

export default function ShopkeeperPanel({
  modules,
  inventory,
  khata,
  summary,
  dateFilter,
  onDateFilterChange,
  onRefresh,
}: Props) {
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState<number | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemStock, setNewItemStock] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('kg');
  const [newItemPrice, setNewItemPrice] = useState('');

  const lowStockItems = inventory.filter((i) => i.stock <= i.lowStockThreshold);

  async function handleQuickCalc() {
    setCalcResult(null);
    if (!calcExpr.trim()) return;
    const res = await apiFetch<{ data: { calcResult?: number; expression?: string } }>(
      '/api/voice/parse',
      {
        method: 'POST',
        body: JSON.stringify({ transcript: calcExpr, mode: 'workspace' }),
      },
    );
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
        customerName: 'Quick Calc Sale',
        description: `Voice Calculator: ${calcExpr} = ${calcResult}`,
        totalAmount: calcResult,
        profitAmount: Math.round(calcResult * 0.15 * 100) / 100,
      }),
    });
    setCalcExpr('');
    setCalcResult(null);
    onRefresh();
  }

  async function handleAddInventory(e: React.FormEvent) {
    e.preventDefault();
    if (!newItemName.trim()) return;
    await apiFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        name: newItemName,
        stock: Number(newItemStock) || 0,
        unit: newItemUnit,
        sellPrice: Number(newItemPrice) || 0,
        costPrice: Math.round((Number(newItemPrice) || 0) * 0.8),
      }),
    });
    setNewItemName('');
    setNewItemStock('');
    setNewItemPrice('');
    onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Sales</span>
            <IndianRupee className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">₹{summary.totalSales}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Udhaar</span>
            <BookOpen className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700">₹{summary.totalUdhaar}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Net Profit / Loss</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div
            className={`mt-2 text-2xl font-extrabold ${
              summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {summary.netProfit >= 0 ? `+₹${summary.netProfit}` : `-₹${Math.abs(summary.netProfit)}`}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Low Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{lowStockItems.length}</div>
        </div>
      </div>

      {/* Voice Calculator + Inventory */}
      <div className="grid gap-6 lg:grid-cols-2">
        {modules.includes('calculator') && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Calculator className="h-5 w-5 text-blue-600" /> Voice Calculator
            </h3>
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
                Calculate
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
                  + Add to Khata
                </button>
              </div>
            )}
          </div>
        )}

        {modules.includes('inventory') && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Package className="h-5 w-5 text-blue-600" /> Inventory ({inventory.length} items)
            </h3>
            <form onSubmit={handleAddInventory} className="mb-3 grid grid-cols-4 gap-2">
              <div className="col-span-2">
                <VoiceInput
                  type="text"
                  placeholder="Speak item name"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  onVoiceValue={(v) => setNewItemName(v)}
                  className="py-1.5 text-xs"
                />
              </div>
              <input
                type="number"
                placeholder="Qty"
                value={newItemStock}
                onChange={(e) => setNewItemStock(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="max-h-44 space-y-2 overflow-y-auto">
              {inventory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{item.name}</span>
                    <span className="ml-2 text-slate-500">₹{item.sellPrice}/{item.unit}</span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      item.stock <= item.lowStockThreshold
                        ? 'bg-red-100 text-red-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {item.stock} {item.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Integrated Khatabook with Day/Date Filter & Item Logs */}
      {modules.includes('khatabook') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BookOpen className="h-5 w-5 text-blue-600" /> Integrated Khatabook &amp; Item Logs
            </h3>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => onDateFilterChange(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => onDateFilterChange('')}
                  className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  All Dates
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Items / Details</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {khata.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-medium text-slate-600">{k.date}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                          k.type === 'udhaar'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {k.type}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{k.customerName}</td>
                    <td className="py-2.5 pr-3 text-slate-600">
                      {k.items.length > 0
                        ? k.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', ')
                        : k.description}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold text-slate-900">
                      ₹{k.totalAmount}
                      {k.type === 'udhaar' && (
                        <div className="text-[11px] font-medium text-slate-500">
                          Paid ₹{k.paidAmount ?? 0} · Remaining ₹
                          {Math.max(
                            0,
                            Math.round((k.totalAmount - (k.paidAmount ?? 0)) * 100) / 100,
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-emerald-700">
                      +₹{k.profitAmount}
                    </td>
                  </tr>
                ))}
                {khata.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No transactions found for this date.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
