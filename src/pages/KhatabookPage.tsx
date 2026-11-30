import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Calendar, FileDown, QrCode } from 'lucide-react';
import UpiPaymentQr from '../components/UpiPaymentQr';
import type { KhataEntry } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import { downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

export default function KhatabookPage() {
  const { user, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [entries, setEntries] = useState<KhataEntry[]>([]);
  const [summary, setSummary] = useState({
    totalSales: 0,
    cashTotal: 0,
    upiTotal: 0,
    totalUdhaar: 0,
    totalExpenses: 0,
    netProfit: 0,
  });
  const [dateFilter, setDateFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'cash' | 'upi' | 'udhaar' | 'pending'>('all');
  const [paymentAmounts, setPaymentAmounts] = useState<Record<string, string>>({});
  const [savingPaymentId, setSavingPaymentId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState('');
  const [qrEntry, setQrEntry] = useState<KhataEntry | null>(null);

  const loadKhata = useCallback(async () => {
    const params = new URLSearchParams();
    if (dateFilter) params.set('date', dateFilter);
    if (methodFilter !== 'all') params.set('method', methodFilter);
    const qs = params.toString();
    const url = qs ? `/api/khata?${qs}` : '/api/khata';
    const res = await apiFetch<{ entries: KhataEntry[]; summary: typeof summary }>(url);
    setEntries(res.entries);
    setSummary(res.summary);
  }, [dateFilter, methodFilter]);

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

  async function updateEntryStatus(
    entryId: string,
    mode: 'udhaar' | 'paid_cash' | 'paid_upi' | 'sale',
  ) {
    setPaymentError('');
    setSavingPaymentId(entryId);
    try {
      await apiFetch(`/api/khata/${entryId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ mode }),
      });
      await loadKhata();
    } catch (error) {
      setPaymentError((error as Error).message);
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
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="vf-page-title flex items-center gap-2 font-extrabold text-[#292820]">
            <BookOpen className="h-6 w-6 text-[#294B38]" /> {t.khatabook}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Calendar className="h-4 w-4 text-[#668875]" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#B7A394] bg-white px-3 py-1.5 text-xs text-[#292820]"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="min-h-[40px] rounded-xl border border-[#B7A394] bg-[#EAE0D4] px-3 py-1.5 text-xs font-semibold text-[#294B38] hover:bg-white"
              >
                {t.allDates}
              </button>
            )}
          </div>
        </div>

        {user.staffType !== 'staff' && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Entries' },
                { id: 'cash', label: 'Cash Only' },
                { id: 'upi', label: 'UPI Only' },
                { id: 'udhaar', label: 'Udhaar' },
                { id: 'pending', label: 'Pending Payment' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMethodFilter(f.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  methodFilter === f.id
                    ? 'border-[#294B38] bg-[#294B38] text-white'
                    : 'border-[#DFD4C7] bg-white text-[#292820] hover:bg-[#F5F1EA]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        <div className={`grid gap-4 ${user.staffType === 'staff' ? 'sm:grid-cols-1 max-w-xs' : 'sm:grid-cols-2 lg:grid-cols-5'}`}>
          {user.staffType !== 'staff' && (
            <>
              <div className="vf-card p-4 sm:p-5">
                <div className="text-xs font-semibold text-[#77736B]">{t.totalSales}</div>
                <div className="vf-metric-value mt-1.5 font-extrabold text-[#294B38]">₹{summary.totalSales}</div>
              </div>
              <div className="vf-card p-4 sm:p-5">
                <div className="text-xs font-semibold text-[#77736B]">Cash Sales</div>
                <div className="vf-metric-value mt-1.5 font-extrabold text-[#294B38]">₹{summary.cashTotal ?? 0}</div>
              </div>
              <div className="vf-card p-4 sm:p-5">
                <div className="text-xs font-semibold text-[#77736B]">UPI Sales</div>
                <div className="vf-metric-value mt-1.5 font-extrabold text-[#294B38]">₹{summary.upiTotal ?? 0}</div>
              </div>
            </>
          )}
          <div className="vf-card p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#77736B]">{t.pendingUdhaar}</div>
            <div className="vf-metric-value mt-1.5 font-extrabold text-amber-800">₹{summary.totalUdhaar}</div>
          </div>
          {user.staffType !== 'staff' && (
            <div className="vf-card p-4 sm:p-5">
              <div className="text-xs font-semibold text-[#77736B]">{t.netProfit}</div>
              <div className="vf-metric-value mt-1.5 font-extrabold text-[#294B38]">+₹{summary.netProfit}</div>
            </div>
          )}
        </div>

        {paymentError && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {paymentError}
          </p>
        )}

        <div className="space-y-3 md:hidden">
          {entries.map((k) => (
            <div key={k.id} className="vf-card space-y-2.5 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      k.type === 'udhaar' ? 'bg-amber-100 text-amber-800' : 'bg-[#DCE9DD] text-[#294B38]'
                    }`}
                  >
                    {k.type}
                  </span>
                  {user.staffType !== 'staff' && (
                    <select
                      aria-label={`Change status for ${k.customerName || 'entry'}`}
                      disabled={savingPaymentId === k.id}
                      value={
                        k.type === 'udhaar'
                          ? 'udhaar'
                          : k.paymentMethod === 'cash'
                            ? 'paid_cash'
                            : k.paymentMethod === 'upi'
                              ? 'paid_upi'
                              : 'sale'
                      }
                      onChange={(e) =>
                        void updateEntryStatus(
                          k.id,
                          e.target.value as 'udhaar' | 'paid_cash' | 'paid_upi' | 'sale',
                        )
                      }
                      className="rounded-lg border border-[#DFD4C7] bg-[#F5F1EA] px-2 py-0.5 text-[10px] font-bold text-[#292820]"
                    >
                      <option value="sale">Sale</option>
                      <option value="paid_cash">Paid (Cash)</option>
                      <option value="paid_upi">Paid (UPI)</option>
                      <option value="udhaar">Udhaar</option>
                    </select>
                  )}
                  <span className="font-bold text-[#292820]">{k.customerName || 'Walk-in'}</span>
                </div>
                <span className="text-[11px] font-medium text-[#77736B]">{k.date}</span>
              </div>
              <p className="text-[#77736B]">
                {k.items.length > 0
                  ? k.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', ')
                  : k.description}
              </p>
              <div className="flex items-center justify-between border-t border-[#DFD4C7] pt-2.5">
                <div>
                  <span className="text-sm font-extrabold text-[#292820]">₹{k.totalAmount}</span>
                  <span className="ml-2 font-semibold text-[#294B38]">+₹{k.profitAmount}</span>
                  {k.type === 'udhaar' && (
                    <div className="mt-1 text-[11px] text-[#777F77]">
                      Paid ₹{Math.min(k.totalAmount, k.paidAmount ?? 0)} · Remaining ₹
                      {Math.max(0, Math.round((k.totalAmount - (k.paidAmount ?? 0)) * 100) / 100)}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {k.type === 'udhaar' &&
                    Math.max(0, Math.round((k.totalAmount - (k.paidAmount ?? 0)) * 100) / 100) > 0 && (
                      <button
                        type="button"
                        disabled={savingPaymentId === k.id}
                        onClick={() =>
                          void recordPayment(
                            k,
                            Math.max(0, Math.round((k.totalAmount - (k.paidAmount ?? 0)) * 100) / 100),
                          )
                        }
                        className="inline-flex min-h-[38px] items-center rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Mark paid
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => downloadKhataBillPdf(k, user.businessName)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#294B38] px-3.5 py-1.5 font-bold text-white hover:bg-[#203D2D]"
                  >
                    <FileDown className="h-3.5 w-3.5" /> PDF
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="vf-card hidden overflow-hidden p-5 md:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DFD4C7] text-[#77736B]">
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
              <tbody className="divide-y divide-[#EAE0D4]">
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
                    <tr key={k.id} className="hover:bg-[#F7F8F5]">
                      <td className="py-3 pr-3 font-medium text-[#777F77]">{k.date}</td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                              k.type === 'udhaar' ? 'bg-amber-100 text-amber-800' : 'bg-[#DCE9DD] text-[#294B38]'
                            }`}
                          >
                            {k.type}
                          </span>
                          {user.staffType !== 'staff' && (
                            <select
                              aria-label={`Change type for ${k.customerName || 'entry'}`}
                              disabled={savingPaymentId === k.id}
                              value={
                                k.type === 'udhaar'
                                  ? 'udhaar'
                                  : k.paymentMethod === 'cash'
                                    ? 'paid_cash'
                                    : k.paymentMethod === 'upi'
                                      ? 'paid_upi'
                                      : 'sale'
                              }
                              onChange={(e) =>
                                void updateEntryStatus(
                                  k.id,
                                  e.target.value as 'udhaar' | 'paid_cash' | 'paid_upi' | 'sale',
                                )
                              }
                              className="rounded-lg border border-[#DFD4C7] bg-[#F5F1EA] px-1.5 py-0.5 text-[11px] font-semibold text-[#292820]"
                            >
                              <option value="sale">Sale</option>
                              <option value="paid_cash">Paid (Cash)</option>
                              <option value="paid_upi">Paid (UPI)</option>
                              <option value="udhaar">Udhaar</option>
                            </select>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-semibold text-[#202820]">{k.customerName}</td>
                      <td className="py-3 pr-3 text-[#777F77]">
                        {k.items.length > 0
                          ? k.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(', ')
                          : k.description}
                      </td>
                      <td className="py-3 pr-3 text-right font-bold text-[#202820]">₹{k.totalAmount}</td>
                      <td className="py-3 pr-3">
                        {isUdhaar ? (
                          <div className="min-w-48 space-y-1.5">
                            <div className="text-[#777F77]">
                              Paid: ₹{paidAmount} · Remaining: ₹{remainingAmount}
                            </div>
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
                                  className="w-20 rounded-lg border border-[#E5E8E2] bg-white px-2 py-1"
                                />
                                <button
                                  type="submit"
                                  disabled={savingPaymentId === k.id}
                                  className="rounded-lg bg-[#294B38] px-2 py-1 font-bold text-white disabled:opacity-50"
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
                      <td className="py-3 pr-3 text-right font-semibold text-[#294B38]">+₹{k.profitAmount}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(k.type !== 'udhaar' || remainingAmount > 0) && (
                            <button
                              type="button"
                              onClick={() => setQrEntry(k)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#294B38] bg-[#DCE9DD] px-2.5 py-1 font-bold text-[#294B38] hover:bg-[#c8decb]"
                            >
                              <QrCode className="h-3.5 w-3.5" /> QR
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadKhataBillPdf(k, user.businessName)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#F7F8F5] px-2.5 py-1 font-bold text-[#294B38] hover:bg-[#DCE9DD]"
                          >
                            <FileDown className="h-3.5 w-3.5" /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {qrEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm">
            <UpiPaymentQr
              user={user}
              amount={
                qrEntry.type === 'udhaar'
                  ? Math.max(0, Math.round((qrEntry.totalAmount - (qrEntry.paidAmount ?? 0)) * 100) / 100)
                  : qrEntry.totalAmount
              }
              customerName={qrEntry.customerName}
              onClose={() => setQrEntry(null)}
              onMarkPaid={
                qrEntry.type === 'udhaar'
                  ? async () => {
                      const rem = Math.max(
                        0,
                        Math.round((qrEntry.totalAmount - (qrEntry.paidAmount ?? 0)) * 100) / 100,
                      );
                      if (rem > 0) {
                        await recordPayment(qrEntry, rem);
                      }
                      setQrEntry(null);
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}
