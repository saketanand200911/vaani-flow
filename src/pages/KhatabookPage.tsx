import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Calendar, FileDown } from 'lucide-react';
import type { KhataEntry } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import { downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

export default function KhatabookPage() {
  const { user, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [entries, setEntries] = useState<KhataEntry[]>([]);
  const [summary, setSummary] = useState({ totalSales: 0, totalUdhaar: 0, totalExpenses: 0, netProfit: 0 });
  const [dateFilter, setDateFilter] = useState('');
  const [paymentAmounts, setPaymentAmounts] = useState<Record<string, string>>({});
  const [savingPaymentId, setSavingPaymentId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState('');

  const loadKhata = useCallback(async () => {
    const url = dateFilter ? `/api/khata?date=${encodeURIComponent(dateFilter)}` : '/api/khata';
    const res = await apiFetch<{ entries: KhataEntry[]; summary: typeof summary }>(url);
    setEntries(res.entries);
    setSummary(res.summary);
  }, [dateFilter]);

  async function recordPayment(entry: KhataEntry, amount: number) {
    setPaymentError('');
    setSavingPaymentId(entry.id);
    try {
      await apiFetch(`/api/khata/${encodeURIComponent(entry.id)}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ amount }),
      });
      setPaymentAmounts((previous) => ({ ...previous, [entry.id]: '' }));
      await loadKhata();
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Unable to record payment.');
    } finally {
      setSavingPaymentId(null);
    }
  }

  useEffect(() => {
    loadKhata();
    const handler = () => loadKhata();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadKhata]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <BookOpen className="h-6 w-6 text-blue-600" /> {t.khatabook}
          </h1>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-500" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                {t.allDates}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{t.totalSales}</div>
            <div className="mt-1 text-2xl font-extrabold">₹{summary.totalSales}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{t.pendingUdhaar}</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-700">₹{summary.totalUdhaar}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{t.netProfit}</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700">+₹{summary.netProfit}</div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {paymentError && (
            <p role="alert" className="mb-3 text-sm font-semibold text-red-600">
              {paymentError}
            </p>
          )}
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Items / Details</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3">Udhaar payment</th>
                <th className="py-2 pr-3 text-right">Profit</th>
                <th className="py-2 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((k) => {
                const isUdhaar = k.type === 'udhaar';
                const paidAmount = Math.min(
                  k.totalAmount,
                  Math.max(0, Math.round((k.paidAmount ?? 0) * 100) / 100),
                );
                const remainingAmount = Math.max(
                  0,
                  Math.round((k.totalAmount - paidAmount) * 100) / 100,
                );

                return (
                  <tr key={k.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-medium text-slate-600">{k.date}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                          k.type === 'udhaar'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {k.type}
                      </span>
                      {isUdhaar && (
                        <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-600">
                          {remainingAmount === 0
                            ? 'Paid'
                            : paidAmount > 0
                              ? 'Partially paid'
                              : 'Pending'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-slate-900">{k.customerName}</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {k.items.length > 0
                        ? k.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', ')
                        : k.description}
                    </td>
                    <td className="py-3 pr-3 text-right font-bold text-slate-900">₹{k.totalAmount}</td>
                    <td className="py-3 pr-3">
                      {isUdhaar ? (
                        <div className="min-w-52 space-y-1.5">
                          <div>Paid: ₹{paidAmount} · Remaining: ₹{remainingAmount}</div>
                          {remainingAmount > 0 && (
                            <form
                              className="flex flex-wrap gap-1.5"
                              onSubmit={(event) => {
                                event.preventDefault();
                                void recordPayment(k, Number(paymentAmounts[k.id]));
                              }}
                            >
                              <input
                                aria-label={`Payment amount for ${k.customerName ?? 'customer'}`}
                                type="number"
                                min="0.01"
                                max={remainingAmount}
                                step="0.01"
                                required
                                value={paymentAmounts[k.id] ?? ''}
                                onChange={(event) =>
                                  setPaymentAmounts((previous) => ({
                                    ...previous,
                                    [k.id]: event.target.value,
                                  }))
                                }
                                placeholder="Amount"
                                className="w-24 rounded-lg border border-slate-300 px-2 py-1"
                              />
                              <button
                                type="submit"
                                disabled={savingPaymentId === k.id}
                                className="rounded-lg bg-blue-600 px-2 py-1 font-bold text-white disabled:opacity-50"
                              >
                                Record
                              </button>
                              <button
                                type="button"
                                disabled={savingPaymentId === k.id}
                                onClick={() => void recordPayment(k, remainingAmount)}
                                className="rounded-lg bg-emerald-600 px-2 py-1 font-bold text-white disabled:opacity-50"
                              >
                                Mark paid
                              </button>
                            </form>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right font-semibold text-emerald-700">
                      +₹{k.profitAmount}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => downloadKhataBillPdf(k, user.businessName)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <FileDown className="h-3.5 w-3.5" /> PDF
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
