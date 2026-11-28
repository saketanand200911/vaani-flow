import { useCallback, useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import type { FieldInvoice, KhataEntry } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { downloadEnglishInvoicePdf, downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

export default function InvoicesPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [fieldInvoices, setFieldInvoices] = useState<FieldInvoice[]>([]);
  const [khataBills, setKhataBills] = useState<KhataEntry[]>([]);

  const loadInvoices = useCallback(async () => {
    if (!user) return;
    if (user.role === 'field_worker') {
      const res = await apiFetch<{ invoices: FieldInvoice[] }>('/api/invoices');
      setFieldInvoices(res.invoices);
    } else {
      const res = await apiFetch<{ entries: KhataEntry[] }>('/api/khata');
      setKhataBills(res.entries);
    }
  }, [user]);

  useEffect(() => {
    loadInvoices();
    const handler = () => loadInvoices();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadInvoices]);

  if (!user) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="vf-page-title flex items-center gap-2 font-extrabold text-[#202820]">
          <FileText className="h-6 w-6 text-[#294B38]" /> {t.invoices}
        </h1>

        <VoiceCommandBar role={user.role} language={voiceLang} showOrb onExecuted={() => loadInvoices()} />

        <div className="space-y-3">
          {user.role === 'field_worker'
            ? fieldInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="vf-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#294B38] px-2 py-0.5 text-xs font-bold text-white">
                        {inv.invoiceNumber}
                      </span>
                      <span className="font-bold text-[#202820]">{inv.customerName}</span>
                      <span className="text-xs text-[#777F77]">• {inv.date}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#777F77]">{inv.summary}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-lg font-extrabold text-[#202820]">₹{inv.totalAmount}</span>
                    <button
                      type="button"
                      onClick={() => downloadEnglishInvoicePdf(inv, user.businessName)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                    >
                      <Download className="h-3.5 w-3.5" /> Download PDF
                    </button>
                  </div>
                </div>
              ))
            : khataBills.map((b) => (
                <div
                  key={b.id}
                  className="vf-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#202820]">{b.customerName}</span>
                      <span className="text-xs text-[#777F77]">• {b.date}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#777F77]">{b.description}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-lg font-extrabold text-[#202820]">₹{b.totalAmount}</span>
                    <button
                      type="button"
                      onClick={() => downloadKhataBillPdf(b, user.businessName)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Detailed PDF
                    </button>
                  </div>
                </div>
              ))}
        </div>
      </div>
    </AppShell>
  );
}
