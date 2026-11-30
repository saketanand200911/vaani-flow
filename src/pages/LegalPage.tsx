import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import VaaniLogo from '../components/VaaniLogo';

export type LegalDocType = 'privacy' | 'terms' | 'refund' | 'cookies';

const LEGAL_CONTENT: Record<
  LegalDocType,
  { title: string; updated: string; sections: Array<{ heading: string; body: string[] }> }
> = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'November 30, 2026',
    sections: [
      {
        heading: '1. Data We Collect (Minimal & Purpose-Limited)',
        body: [
          'VaaniFlow collects only the information necessary to run your workspace: your name, business name, phone number or email address, trade category, and business records you explicitly create (bills, inventory, Khatabook entries, wholesaler orders, and customer orders).',
          'Microphone audio is processed via your browser Web Speech API / local voice agent solely when you activate voice commands. Location coordinates (for 3 km / 5 km nearby shop & wholesaler discovery) and profile pictures (PFP) are collected only with your explicit permission.',
        ],
      },
      {
        heading: '2. Third-Party SDKs & Services Audit',
        body: [
          'We disclose every third-party service used in VaaniFlow: Google Identity Services (Google OAuth login), Google Maps Geocoding & Static Maps API (nearby shop/wholesaler distance & pins), Cashfree Payment Gateway (optional online UPI checkout), RapidAPI SMS OTP (phone verification), Supabase PostgreSQL (cloud persistence), and Gmail SMTP (welcome & transactional emails).',
          'We never sell, rent, or trade your personal or business financial data to third-party advertisers or data brokers.',
        ],
      },
      {
        heading: '3. Age Requirement (18+)',
        body: [
          'VaaniFlow is intended for business owners, staff, and adult shoppers aged 18 years or older. We do not knowingly collect personal data from children under 18.',
        ],
      },
      {
        heading: '4. Your Rights: Data Deletion & Email Unsubscribe',
        body: [
          'You can delete your account and all associated business records permanently at any time from Settings -> Profile -> "Delete My Account & Data", or by emailing support@vaaniflow.in.',
          'Every transactional email includes a one-click Unsubscribe link to opt out of non-essential updates.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'November 30, 2026',
    sections: [
      {
        heading: '1. Acceptance & Eligibility',
        body: [
          'By creating an account on VaaniFlow, you confirm that you are at least 18 years old and authorized to represent your business or shop.',
        ],
      },
      {
        heading: '2. Transparent Pricing & No Hidden Fees',
        body: [
          'VaaniFlow core voice billing, Khatabook, inventory, and direct UPI QR generation are free to use with zero hidden charges. If you enable Cashfree Payment Gateway for online checkout, standard gateway fees disclosed by Cashfree apply.',
        ],
      },
      {
        heading: '3. Accuracy of Records & Staff Access',
        body: [
          'You are responsible for reviewing voice-parsed bills, GST rates, and stock quantities before confirming. Owners are responsible for managing staff accounts and permissions.',
        ],
      },
      {
        heading: '4. Business Operator Details & Governing Law',
        body: [
          'Operated by VaaniFlow (India). Support & legal inquiries: support@vaaniflow.in. Governed by the laws of India, including the Digital Personal Data Protection Act (DPDP), 2023.',
        ],
      },
    ],
  },
  refund: {
    title: 'Refund & Cancellation Policy',
    updated: 'November 30, 2026',
    sections: [
      {
        heading: '1. VaaniFlow Platform Usage',
        body: [
          'VaaniFlow workspace tools are free to use, with no hidden fees. You may delete your account and all data anytime from Settings.',
        ],
      },
      {
        heading: '2. Merchant-to-Customer Payments (UPI QR & Cashfree)',
        body: [
          'Direct UPI QR payments go straight from the customer’s UPI app to the merchant’s UPI ID; any order refund or return is settled directly between the merchant and the customer.',
          'For payments processed through Cashfree Payment Gateway, eligible refunds are processed back to the original payment method within 5–7 business days as per banking & RBI timelines.',
        ],
      },
    ],
  },
  cookies: {
    title: 'Cookie & Local Storage Policy',
    updated: 'November 30, 2026',
    sections: [
      {
        heading: '1. Essential Storage (Strictly Necessary)',
        body: [
          'VaaniFlow uses browser localStorage and a Service Worker cache solely to keep you signed in, remember your selected language, and allow offline access to your cached bills and inventory.',
        ],
      },
      {
        heading: '2. Consent & Control (No Dark Patterns)',
        body: [
          'You can choose "Essential Only" or "Accept All" on our cookie banner with equal prominence. You can clear cookies/site storage anytime in your browser settings.',
        ],
      },
    ],
  },
};

export default function LegalPage({ doc }: { doc: LegalDocType }) {
  const data = LEGAL_CONTENT[doc];

  return (
    <div className="min-h-screen bg-[#F5F1EA] text-[#292820]">
      <header className="border-b border-[#514033] bg-[#382820] px-4 py-4 text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <VaaniLogo size={32} />
            <span className="text-lg font-extrabold">VaaniFlow</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#294B38] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10">
        <div className="vf-card p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#294B38]">
            <ShieldCheck className="h-4 w-4" /> VaaniFlow Legal &amp; Compliance
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-[#292820] sm:text-3xl">{data.title}</h1>
          <p className="mt-1 text-xs text-[#59554E]">Last Updated: {data.updated} • Contact: support@vaaniflow.in</p>

          <div className="mt-6 flex flex-wrap gap-2 border-b border-[#DFD4C7] pb-4 text-xs font-semibold">
            <Link to="/privacy" className={`rounded-lg px-3 py-1.5 ${doc === 'privacy' ? 'bg-[#294B38] text-white' : 'bg-[#F5F1EA] text-[#292820]'}`}>Privacy Policy</Link>
            <Link to="/terms" className={`rounded-lg px-3 py-1.5 ${doc === 'terms' ? 'bg-[#294B38] text-white' : 'bg-[#F5F1EA] text-[#292820]'}`}>Terms of Service</Link>
            <Link to="/refund-policy" className={`rounded-lg px-3 py-1.5 ${doc === 'refund' ? 'bg-[#294B38] text-white' : 'bg-[#F5F1EA] text-[#292820]'}`}>Refund Policy</Link>
            <Link to="/cookies" className={`rounded-lg px-3 py-1.5 ${doc === 'cookies' ? 'bg-[#294B38] text-white' : 'bg-[#F5F1EA] text-[#292820]'}`}>Cookie Policy</Link>
          </div>

          <div className="mt-6 space-y-6">
            {data.sections.map((sec) => (
              <section key={sec.heading} className="space-y-2">
                <h2 className="text-base font-bold text-[#294B38]">{sec.heading}</h2>
                {sec.body.map((p, idx) => (
                  <p key={idx} className="text-sm leading-relaxed text-[#292820]">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
