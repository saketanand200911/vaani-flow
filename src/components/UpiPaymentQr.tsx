import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Clock, Loader2, QrCode, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UserProfile } from '../../shared/types';
import { apiFetch } from '../api/client';

interface UpiPaymentQrProps {
  user: UserProfile;
  amount: number;
  entryId?: string;
  customerName?: string;
  note?: string;
  onClose?: () => void;
  onMarkPaid?: () => Promise<void> | void;
  onPaymentDetected?: () => void;
}

const FIVE_MINUTES_SEC = 5 * 60;

export function resolveMerchantVpa(user: UserProfile): string | null {
  if (user.upiId && user.upiId.trim()) return user.upiId.trim();
  if (user.bankAccount && user.ifscCode) {
    return `${user.bankAccount.trim()}@${user.ifscCode.trim().toUpperCase()}.ifsc.npci`;
  }
  return null;
}

export default function UpiPaymentQr({
  user,
  amount,
  entryId,
  customerName,
  note,
  onClose,
  onMarkPaid,
  onPaymentDetected,
}: UpiPaymentQrProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [cashfreeOrderId, setCashfreeOrderId] = useState<string | null>(null);
  const [gatewayMode, setGatewayMode] = useState<'cashfree' | 'direct'>('direct');
  const [secondsLeft, setSecondsLeft] = useState(FIVE_MINUTES_SEC);
  const [nonce, setNonce] = useState(() => Date.now());
  const [markingPaid, setMarkingPaid] = useState(false);
  const [paidConfirmed, setPaidConfirmed] = useState(false);
  const [utr, setUtr] = useState('');

  const exactAmount = Math.max(0, Math.round(amount * 100) / 100);
  const vpa = useMemo(() => resolveMerchantVpa(user), [user]);
  const expired = secondsLeft <= 0;

  const upiUri = useMemo(() => {
    if (!vpa || exactAmount <= 0) return '';
    const params = new URLSearchParams({
      pa: vpa,
      pn: user.businessName || user.name || 'VaaniFlow Merchant',
      am: exactAmount.toFixed(2),
      mam: exactAmount.toFixed(2),
      cu: 'INR',
      tr: entryId ? `VF-${entryId}-${nonce}` : `VF${nonce}`,
      tn: note || `Bill for ${customerName || 'Customer'}`,
    });
    return `upi://pay?${params.toString()}`;
  }, [vpa, exactAmount, user.businessName, user.name, entryId, nonce, note, customerName]);

  const generateQr = useCallback(async () => {
    if (exactAmount <= 0) {
      setQrDataUrl('');
      return;
    }

    if (entryId) {
      try {
        const cf = await apiFetch<{
          ok: boolean;
          orderId?: string;
          qrPayload?: string;
          qrUrl?: string;
        }>('/api/payments/cashfree/create', {
          method: 'POST',
          body: JSON.stringify({
            entryId,
            amount: exactAmount,
            customerName,
          }),
        });
        if (cf.ok && cf.orderId && (cf.qrPayload || cf.qrUrl)) {
          setCashfreeOrderId(cf.orderId);
          setGatewayMode('cashfree');
          const payload = cf.qrPayload || cf.qrUrl || '';
          if (payload.startsWith('data:image/')) {
            setQrDataUrl(payload);
            return;
          }
          const url = await QRCode.toDataURL(payload, {
            width: 260,
            margin: 2,
            color: { dark: '#292820', light: '#FFFFFF' },
          });
          setQrDataUrl(url);
          return;
        }
      } catch {
        // fall back to direct merchant UPI QR
      }
    }

    setCashfreeOrderId(null);
    setGatewayMode('direct');
    if (!upiUri) {
      setQrDataUrl('');
      return;
    }
    const url = await QRCode.toDataURL(upiUri, {
      width: 260,
      margin: 2,
      color: { dark: '#292820', light: '#FFFFFF' },
    });
    setQrDataUrl(url);
  }, [upiUri, exactAmount, entryId, customerName]);

  useEffect(() => {
    void generateQr();
  }, [generateQr]);

  useEffect(() => {
    if (expired || paidConfirmed) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expired, paidConfirmed]);

  // Poll Cashfree or backend every 3s while QR is active to auto-detect & mark Paid
  useEffect(() => {
    if ((!entryId && !cashfreeOrderId) || expired || paidConfirmed) return;
    const poller = window.setInterval(async () => {
      try {
        const endpoint = cashfreeOrderId
          ? `/api/payments/cashfree/status/${encodeURIComponent(cashfreeOrderId)}?entryId=${encodeURIComponent(entryId || '')}`
          : `/api/khata/${encodeURIComponent(entryId!)}/status`;
        const res = await apiFetch<{ paid: boolean }>(endpoint);
        if (res.paid) {
          setPaidConfirmed(true);
          window.dispatchEvent(new CustomEvent('vaani:data-updated'));
          onPaymentDetected?.();
        }
      } catch {
        // ignore transient polling errors
      }
    }, 3000);
    return () => window.clearInterval(poller);
  }, [entryId, cashfreeOrderId, expired, paidConfirmed, onPaymentDetected]);

  async function handleConfirmPayment() {
    setMarkingPaid(true);
    try {
      if (entryId) {
        await apiFetch('/api/payments/confirm', {
          method: 'POST',
          body: JSON.stringify({ entryId, method: 'upi', utr: utr.trim() || undefined }),
        });
      }
      if (onMarkPaid) {
        await onMarkPaid();
      }
      setPaidConfirmed(true);
      window.dispatchEvent(new CustomEvent('vaani:data-updated'));
      onPaymentDetected?.();
    } finally {
      setMarkingPaid(false);
    }
  }

  function handleRegenerate() {
    setNonce(Date.now());
    setSecondsLeft(FIVE_MINUTES_SEC);
  }

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="rounded-2xl border border-[#294B38]/30 bg-white p-4 shadow-lg">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#294B38]">
          <QrCode className="h-4 w-4" />
          UPI Payment QR (Exact ₹{exactAmount})
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close UPI QR"
            className="rounded-lg p-1 text-[#77736B] hover:bg-[#F5F1EA]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {paidConfirmed ? (
        <div className="flex flex-col items-center rounded-xl border border-[#294B38]/30 bg-[#DCE9DD] p-5 text-center">
          <CheckCircle2 className="h-10 w-10 text-[#294B38]" />
          <div className="mt-2 text-base font-extrabold text-[#294B38]">
            Payment Received &amp; Marked Paid!
          </div>
          <div className="mt-1 text-xs text-[#292820]">
            ₹{exactAmount} via UPI{utr.trim() ? ` (UTR: ${utr.trim()})` : ''} has been recorded.
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="mt-4 rounded-xl bg-[#294B38] px-5 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
            >
              Done
            </button>
          )}
        </div>
      ) : !vpa && gatewayMode !== 'cashfree' ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Shopkeeper UPI ID ya Bank Account set nahi hai.{' '}
          <Link to="/settings" className="font-bold underline">
            Settings mein UPI ID add karein
          </Link>{' '}
          taaki customers ko exact amount QR dikh sake.
        </div>
      ) : exactAmount <= 0 ? (
        <div className="rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3 text-xs text-[#77736B]">
          QR generate karne ke liye bill amount ₹0 se zyada hona chahiye.
        </div>
      ) : (
        <div className="flex flex-col items-center text-center">
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE9DD] px-3 py-1 text-xs font-bold text-[#294B38]">
              <Clock className="h-3.5 w-3.5" />
              {expired ? 'QR Expired (5 min limit)' : `Active for ${mins}:${secs}`}
            </span>
            {entryId && !expired && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F1EA] px-2.5 py-1 text-[11px] font-semibold text-[#668875]">
                <Loader2 className="h-3 w-3 animate-spin" /> Listening...
              </span>
            )}
          </div>

          <div className="relative rounded-2xl border border-[#DFD4C7] bg-[#F5F1EA] p-3">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`UPI QR for ₹${exactAmount}`}
                className={`h-52 w-52 rounded-xl bg-white p-1 transition ${expired ? 'opacity-20 blur-sm' : ''}`}
              />
            )}
            {expired && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4">
                <span className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
                  5-Min QR Expired
                </span>
                <button
                  type="button"
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#294B38] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Generate Fresh QR
                </button>
              </div>
            )}
          </div>

          <div className="mt-2.5 text-xs font-semibold text-[#292820]">
            Pay exactly <span className="text-sm font-extrabold text-[#294B38]">₹{exactAmount}</span>{' '}
            {gatewayMode === 'cashfree' ? 'via Cashfree UPI' : `to ${vpa}`}
          </div>

          {!expired && (entryId || onMarkPaid) && (
            <div className="mt-3 w-full space-y-2">
              <input
                type="text"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="Optional: UPI Ref / UTR last 4 digits"
                className="w-full rounded-xl border border-[#DFD4C7] bg-[#F5F1EA]/60 px-3 py-1.5 text-xs text-[#292820] focus:border-[#294B38] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={markingPaid}
                onClick={handleConfirmPayment}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {markingPaid ? 'Marking Paid...' : 'Payment Received · Auto-Mark Paid'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
