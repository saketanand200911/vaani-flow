import { CheckCircle2, Mic } from 'lucide-react';
import { ALL_MODULES, TRADE_PRESETS } from '../../shared/tradeConfig';
import type { ModuleId, StaffType, SupportedLanguage, UserRole } from '../../shared/types';
import { MODULE_ICON_MAP } from './moduleIcons';

interface WorkspacePreviewCardProps {
  role: UserRole;
  subCategory: string;
  businessName: string;
  language: SupportedLanguage;
  staffType: StaffType;
  modules: ModuleId[];
  expanded?: boolean;
}

interface PreviewMetric {
  label: string;
  value: string;
  hint: string;
  moduleId?: ModuleId;
}

function getTradeMetrics(role: UserRole, subCategory: string): {
  sampleBusiness: string;
  sampleVoice: string;
  metrics: PreviewMetric[];
  activityTitle: string;
  activityRows: { title: string; meta: string; amount: string }[];
} {
  if (role === 'field_worker') {
    const isPlumber = /plumb/i.test(subCategory);
    const isElectrician = /electric/i.test(subCategory);
    return {
      sampleBusiness: isPlumber
        ? 'Patil Plumbing & Pipe Works'
        : isElectrician
          ? 'Verma Electrical Services'
          : 'Sharma AC & Field Services',
      sampleVoice: isPlumber
        ? 'Andheri site pe 2 CPVC elbow aur 1 brass valve kal mangwana hai'
        : TRADE_PRESETS.field_worker.voiceExamples[0],
      metrics: [
        { label: 'Active Job Sites', value: '3 Sites', hint: '2 materials pending', moduleId: 'site_materials' },
        { label: 'Customer Estimates', value: '₹4,850', hint: 'Ready for English PDF', moduleId: 'field_invoice' },
        { label: 'Quick Quote Math', value: 'Instant', hint: 'Parts + labor by voice', moduleId: 'calculator' },
      ],
      activityTitle: isPlumber ? 'Live Job & Estimate Feed' : 'Site Material & Bill Feed',
      activityRows: isPlumber
        ? [
            { title: 'Bandra Flat 402 — Sink & Valve', meta: 'Site materials • 3 items', amount: '₹1,650' },
            { title: 'Mr. Kulkarni Estimate PDF', meta: 'Labor + fittings ready', amount: '₹2,400' },
          ]
        : [
            { title: 'Andheri Site — Copper Pipe & Capacitor', meta: 'Material order • Tomorrow', amount: '₹1,900' },
            { title: 'Mr. Sharma AC Service Invoice', meta: 'English PDF generated', amount: '₹2,500' },
          ],
    };
  }

  if (role === 'wholesaler') {
    return {
      sampleBusiness: 'Mahalaxmi Wholesale Traders',
      sampleVoice: TRADE_PRESETS.wholesaler.voiceExamples[0],
      metrics: [
        { label: 'Bulk Orders Today', value: '₹48,200', hint: '6 party dispatches', moduleId: 'billing' },
        { label: 'Party Khata Due', value: '₹14,500', hint: 'Gupta Traders • 2 more', moduleId: 'khatabook' },
        { label: 'Godown Stock', value: '420 Units', hint: '3 cartons low stock', moduleId: 'inventory' },
      ],
      activityTitle: 'Wholesale Dispatch & Khata',
      activityRows: [
        { title: 'Gupta Traders — 20 Bora Chawal', meta: 'Added to party khata', amount: '₹24,000' },
        { title: 'Oil & Pulses Restock', meta: '100 cartons logged by voice', amount: '+100 ctn' },
      ],
    };
  }

  const isHardware = /hardware/i.test(subCategory);
  const isMedical = /medical|chemist/i.test(subCategory);
  return {
    sampleBusiness: isHardware
      ? 'Om Hardware & Tools'
      : isMedical
        ? 'Jeevan Medical Store'
        : 'Sharma Kirana Store',
    sampleVoice: TRADE_PRESETS.shopkeeper.voiceExamples[0],
    metrics: [
      { label: 'Rush-Hour Bills', value: '18 Bills', hint: '₹3,420 counter sales', moduleId: 'billing' },
      { label: 'Udhaar & Khata', value: '₹1,850', hint: 'Rameshwar + 4 customers', moduleId: 'khatabook' },
      { label: 'Stock Watch', value: '4 Low', hint: 'Auto-alerts active', moduleId: 'inventory' },
    ],
    activityTitle: 'Live Shop Counter Feed',
    activityRows: isHardware
      ? [
          { title: 'Fastener & Paint Counter Bill', meta: 'Voice bill + GST ready', amount: '₹740' },
          { title: 'Ramesh Contractor Udhaar', meta: 'Logged in Khatabook', amount: '₹1,200' },
        ]
      : [
          { title: '2kg Aata, 250g Jeera — Rameshwar', meta: 'Added to Udhaar Khata', amount: '₹170' },
          { title: '50 Pack Maggi Noodles', meta: 'Stock updated by voice', amount: '+50 pcs' },
        ],
  };
}

export default function WorkspacePreviewCard({
  role,
  subCategory,
  businessName,
  language,
  staffType,
  modules,
  expanded = false,
}: WorkspacePreviewCardProps) {
  const trade = getTradeMetrics(role, subCategory);
  const displayName = businessName.trim() || trade.sampleBusiness;
  const activeModuleObjects = ALL_MODULES.filter((m) => modules.includes(m.id));
  const visibleMetrics = trade.metrics.filter(
    (metric) => !metric.moduleId || modules.includes(metric.moduleId),
  );
  const metricsToRender = visibleMetrics.length > 0 ? visibleMetrics : trade.metrics.slice(0, 2);

  return (
    <div className="vf-card overflow-hidden">
      {/* Light Sage Top Chrome */}
      <div className="flex items-center justify-between border-b border-[#E5E8E2] bg-[#F7F8F5] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#294B38]" />
            <span className="truncate text-sm font-bold tracking-tight text-[#202820]">
              {displayName}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#777F77]">
            {subCategory} • {staffType === 'owner' ? 'Owner View' : 'Staff View'} • {language}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[#DCE9DD] bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#294B38]">
          Live Preview
        </span>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start gap-2.5 rounded-xl border border-[#DCE9DD] bg-[#F4F7F2] px-3.5 py-2.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#294B38] text-white">
            <Mic className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#668875]">
              Try speaking once inside
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#202820]">
              &ldquo;{trade.sampleVoice}&rdquo;
            </p>
          </div>
        </div>

        <div className={`grid gap-2.5 ${expanded ? 'sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {metricsToRender.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-[#E3EBE3] bg-[#F4F7F2]/65 p-3"
            >
              <div className="text-[11px] font-medium text-[#777F77]">{metric.label}</div>
              <div className="mt-1 text-base font-extrabold tracking-tight text-[#202820]">
                {metric.value}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold text-[#294B38]">{metric.hint}</div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#E3EBE3] bg-white p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#202820]">{trade.activityTitle}</span>
            <span className="text-[10px] font-semibold text-[#777F77]">Sample entries</span>
          </div>
          <div className="space-y-2">
            {trade.activityRows.map((row) => (
              <div
                key={row.title}
                className="flex items-center justify-between gap-3 rounded-lg bg-[#F4F7F2] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#202820]">{row.title}</div>
                  <div className="truncate text-[11px] text-[#777F77]">{row.meta}</div>
                </div>
                <span className="shrink-0 text-xs font-bold text-[#294B38]">{row.amount}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#202820]">
              Active Workspace Tools ({activeModuleObjects.length})
            </span>
            {activeModuleObjects.length === 0 && (
              <span className="text-[11px] font-medium text-amber-700">Pick at least 1 tool</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeModuleObjects.map((m) => {
              const Icon = MODULE_ICON_MAP[m.id];
              return (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE9DD] bg-[#F4F7F2] px-2.5 py-1 text-[11px] font-semibold text-[#294B38]"
                >
                  <Icon className="h-3 w-3 text-[#668875]" />
                  {m.label}
                  <CheckCircle2 className="h-3 w-3 text-[#294B38]" />
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
