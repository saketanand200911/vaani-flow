import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Clock, QrCode, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UserProfile } from '../../shared/types';

interface UpiPaymentQrProps {
  user: UserProfile;
  amount: number;
  customerName?: string;
  note?: string;
  onClose?: () => void;
  onMarkPaid?: () => Promise<void> | void;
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
  customerName,
  note,
  onClose,
  onMarkPaid,
}: UpiPaymentQrProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState(FIVE_MINUTES_SEC);
  const [nonce, setNonce] = useState(() => Date.now());
  const [markingPaid, setMarkingPaid] = useState(false);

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
      tr: `VF${nonce}`,
      tn: note || `Bill for ${customerName || 'Customer'}`,
    });
    return `upi://pay?${params.toString()}`;
  }, [vpa, exactAmount, user.businessName, user.name, nonce, note, customerName]);

  const generateQr = useCallback(async () => {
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
  }, [upiUri]);

  useEffect(() => {
    void generateQr();
  }, [generateQr]);

  useEffect(() => {
    if (expired) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expired]);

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

      {!vpa ? (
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
          <div className="mb-2 flex items-center gap-1.5 rounded-full bg-[#DCE9DD] px-3 py-1 text-xs font-bold text-[#294B38]">
            <Clock className="h-3.5 w-3.5" />
            {expired ? 'QR Expired (5 min limit)' : `Active for ${mins}:${secs}`}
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
            Pay exactly <span className="text-sm font-extrabold text-[#294B38]">₹{exactAmount}</span> to{' '}
            <span className="font-bold">{vpa}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-[#77736B]">
            Works on GPay, PhonePe, Paytm, BHIM · Amount locked (kam/zyada nahi hoga)
          </div>

          {onMarkPaid && !expired && (
            <button
              type="button"
              disabled={markingPaid}
              onClick={async () => {
                setMarkingPaid(true);
                try {
                  await onMarkPaid();
                } finally {
                  setMarkingPaid(false);
                }
              }}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {markingPaid ? 'Updating...' : 'Payment Received · Mark Paid'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
