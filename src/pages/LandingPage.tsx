import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Laptop,
  Menu,
  Mic,
  MicOff,
  Package,
  Smartphone,
  Store,
  Truck,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import VaaniLogo from '../components/VaaniLogo';
import HeroSculpture3D from '../components/HeroSculpture3D';
import VoiceSignatureOrb, { type VoiceOrbState } from '../components/VoiceSignatureOrb';
import FloatingVoiceOrb from '../components/FloatingVoiceOrb';
import { InteractiveTiltCard, MagneticWrap } from '../components/InteractiveTiltCard';
import { useSpeechInput } from '../voice/useSpeechInput';

gsap.registerPlugin(ScrollTrigger);

const SAMPLE_VOICE_DEMOS = [
  {
    spoken: '2 kilo aata 80, 250g jeera 90, Rameshwar ke udhaar mein daal do',
    intent: 'Voice Bill + Khata',
    summary: 'Added 2 kg Wheat Flour (₹80) and 250g Cumin (₹90) to Rameshwar’s ledger — Total ₹170.',
    items: [
      { label: 'Wheat Flour (Atta) × 2 kg', price: '₹80' },
      { label: 'Cumin Seeds (Jeera) × 250 g', price: '₹90' },
    ],
  },
  {
    spoken: '450 into 12 plus 300 kitna hua?',
    intent: 'Voice Calculator',
    summary: '450 × 12 + 300 equals ₹5,700. Ready to save as a bill or khata entry.',
    items: [{ label: 'Calculated Expression: 450 × 12 + 300', price: '₹5,700' }],
  },
  {
    spoken: 'Andheri site pe 2 copper pipe aur 1 capacitor kal mangwana hai',
    intent: 'Field Site Tracker',
    summary: 'Logged 2 copper pipes and 1 capacitor for Andheri Site due tomorrow.',
    items: [
      { label: 'Copper Pipe × 2 pcs (Andheri Site)', price: 'Tomorrow' },
      { label: 'Capacitor × 1 pc (Andheri Site)', price: 'Tomorrow' },
    ],
  },
];

const CORE_FEATURES = [
  {
    icon: Mic,
    title: 'Voice-First Billing',
    desc: 'Speak loose items, quantities, and customer names in one breath — no barcode scanner required.',
  },
  {
    icon: Package,
    title: 'Live Stock & Alerts',
    desc: 'Check stock availability, restock shelves by voice, and catch low-stock items before rush hour.',
  },
  {
    icon: BookOpen,
    title: 'Integrated Khatabook',
    desc: 'Track cash sales, customer udhaar, and daily profit and loss with clean date-filtered ledgers.',
  },
  {
    icon: Calculator,
    title: 'Spoken Math Engine',
    desc: 'Calculate bulk prices aloud in Hinglish or regional languages and push totals straight to a bill.',
  },
  {
    icon: FileText,
    title: 'English PDF Invoices',
    desc: 'Speak job details in your language and export crisp, itemized GST-ready PDFs for any customer.',
  },
  {
    icon: GraduationCap,
    title: 'Staff Voice Coaching',
    desc: 'New staff ask natural questions about rates, billing rules, and SOPs anytime.',
  },
];

const BUSINESS_TYPES = [
  {
    icon: Store,
    title: 'Shopkeepers & Kirana',
    desc: 'Fast counter billing, 4,500+ grocery catalog suggestions, GST slabs, and customer udhaar ledgers.',
    tag: 'Retail & Counter',
  },
  {
    icon: Truck,
    title: 'Wholesalers & Distributors',
    desc: 'Bulk carton billing, godown inventory counts, party-wise credit balances, and margin reports.',
    tag: 'Wholesale & Trade',
  },
  {
    icon: Wrench,
    title: 'Field Technicians & Contractors',
    desc: 'Site-wise material checklists for plumbers, electricians, and AC mechanics with instant PDF quotes.',
    tag: 'Field Services',
  },
];

const HOW_STEPS = [
  {
    step: '01',
    title: 'Describe Your Business',
    desc: 'Speak your trade in Hindi, Hinglish, or 8+ regional languages to tailor your workspace automatically.',
  },
  {
    step: '02',
    title: 'Speak Natural Commands',
    desc: 'Create bills, check inventory, or log udhaar in plain conversation while serving customers.',
  },
  {
    step: '03',
    title: 'Track Revenue & Profit',
    desc: 'Review daily sales, stock alerts, and downloadable PDFs in one calm, readable dashboard.',
  },
];

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [demoIdx, setDemoIdx] = useState(0);
  const [spokenText, setSpokenText] = useState(SAMPLE_VOICE_DEMOS[0].spoken);
  const [processingDemo, setProcessingDemo] = useState(false);
  const { listening, speaking, supported, error: micError, startListening, stopListening, speakText, stopSpeaking } =
    useSpeechInput('Hinglish');

  const activeDemo = SAMPLE_VOICE_DEMOS[demoIdx];
  const orbState: VoiceOrbState = listening
    ? 'listening'
    : processingDemo
      ? 'processing'
      : speaking
        ? 'speaking'
        : 'idle';

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl.fromTo(
        '.hero-sculpture-reveal',
        { opacity: 0.2, scale: 0.94 },
        { opacity: 1, scale: 1, duration: 0.45 },
      )
        .fromTo(
          '.hero-kicker',
          { opacity: 0.2, y: 10 },
          { opacity: 1, y: 0, duration: 0.3 },
          0,
        )
        .fromTo(
          '.hero-line',
          { opacity: 0.2, y: 16 },
          { opacity: 1, y: 0, duration: 0.38, stagger: 0.06 },
          0.05,
        )
        .fromTo(
          '.hero-desc',
          { opacity: 0.2, y: 12 },
          { opacity: 1, y: 0, duration: 0.35 },
          0.14,
        )
        .fromTo(
          '.hero-cta',
          { opacity: 0.2, y: 10 },
          { opacity: 1, y: 0, duration: 0.32, stagger: 0.05 },
          0.18,
        );

      gsap.utils.toArray<HTMLElement>('.scroll-section').forEach((section) => {
        gsap.fromTo(
          section,
          { opacity: 0.9, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: section,
              start: 'top 90%',
              once: true,
            },
          },
        );
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  function runSampleDemo(index: number) {
    setDemoIdx(index);
    const chosen = SAMPLE_VOICE_DEMOS[index];
    setSpokenText(chosen.spoken);
    setProcessingDemo(true);
    window.setTimeout(() => {
      setProcessingDemo(false);
      speakText(chosen.summary);
    }, 600);
  }

  function handleOrbClick() {
    if (speaking) {
      stopSpeaking();
      return;
    }
    if (listening) {
      stopListening();
      return;
    }
    startListening((text) => {
      setSpokenText(text);
    });
  }

  return (
    <div ref={rootRef} className="min-h-screen bg-[#F5F1EA] text-[#292820]">
      {/* Espresso-accented Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#514033] bg-[#382820] text-[#F5F1EA]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#home" className="flex items-center gap-2.5">
            <VaaniLogo size={32} />
            <span className="text-lg font-extrabold tracking-tight text-[#FFFFFF]">VaaniFlow</span>
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-8 text-sm font-medium text-[#EAE0D4] md:flex">
            <a href="#home" className="transition-colors hover:text-[#FFFFFF]">
              Home
            </a>
            <a href="#features" className="transition-colors hover:text-[#FFFFFF]">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#FFFFFF]">
              How It Works
            </a>
            <a href="#businesses" className="transition-colors hover:text-[#FFFFFF]">
              Businesses
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/auth?mode=login"
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#EAE0D4] transition-colors hover:bg-[#514033] hover:text-[#FFFFFF]"
            >
              Sign In
            </Link>
            <MagneticWrap strength={4}>
              <Link
                to="/auth?mode=register"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#668875]/60 bg-[#294B38] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#203D2D]"
              >
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
            </MagneticWrap>
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#B7A394]/60 bg-[#514033] text-[#F5F1EA] hover:bg-[#668875] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#514033] bg-[#382820] px-4 py-4 md:hidden">
            <nav className="grid gap-1.5 text-sm font-semibold text-[#EAE0D4]">
              <a href="#home" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[#514033] hover:text-white">
                Home
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[#514033] hover:text-white">
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[#514033] hover:text-white">
                How It Works
              </a>
              <a href="#businesses" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[#514033] hover:text-white">
                Businesses
              </a>
              <Link
                to="/auth?mode=register"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#294B38] px-4 py-2.5 text-white"
              >
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
      {/* Warm Ivory Hero with Interactive 3D Sculpture */}
      <section id="home" className="relative overflow-hidden bg-[#F5F1EA] pb-14 pt-8 sm:pb-20 sm:pt-14">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
          <div className="relative z-10 min-w-0 lg:col-span-6">
            <div className="hero-kicker inline-flex items-center gap-2 rounded-full border border-[#B7A394] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#294B38]">
              <span className="h-2 w-2 rounded-full bg-[#668875]" />
              Voice-First Business OS
            </div>

            <h1 className="vf-hero-title mt-5 font-extrabold text-[#292820]">
              <span className="hero-line block">Your Business.</span>
              <span className="hero-line mt-1 block text-[#294B38]">Just a Conversation Away.</span>
            </h1>

            <p className="hero-desc mt-5 max-w-xl text-base leading-relaxed text-[#77736B] sm:text-lg">
              Manage billing, inventory and business insights through the power of your voice.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <div className="hero-cta">
                <MagneticWrap strength={5}>
                  <Link
                    to="/auth?mode=register"
                    className="inline-flex min-h-[46px] items-center gap-2.5 rounded-xl bg-[#294B38] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#203D2D]"
                  >
                    <Mic className="h-4 w-4" />
                    Experience Voice AI
                  </Link>
                </MagneticWrap>
              </div>

              <div className="hero-cta">
                <MagneticWrap strength={4}>
                  <a
                    href="#features"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#B7A394] bg-white px-6 py-3 text-sm font-bold text-[#292820] transition hover:bg-[#EAE0D4]/60"
                  >
                    Explore Features
                    <ArrowRight className="h-4 w-4 text-[#668875]" />
                  </a>
                </MagneticWrap>
              </div>
            </div>

            <div className="hero-cta mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#DFD4C7] pt-5 text-xs font-medium text-[#77736B]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#668875]" /> 10 Regional &amp; Hinglish Languages
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#668875]" /> GST Billing &amp; Live Inventory
              </span>
            </div>
          </div>

          <div className="hero-sculpture-reveal relative z-0 h-[280px] w-full sm:h-[380px] lg:col-span-6 lg:h-[460px]">
            <HeroSculpture3D className="h-full w-full" />
          </div>
        </div>
      </section>

      {/* Voice Assistant Showcase */}
      <section id="voice-studio" className="scroll-section border-y border-[#DFD4C7] bg-[#EAE0D4]/65 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <span className="text-xs font-bold uppercase tracking-widest text-[#668875]">
                Voice Interface
              </span>
              <h2 className="vf-section-title mt-2 font-extrabold text-[#292820]">
                Speak naturally. Watch your workspace respond.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#77736B]">
                Tap the microphone orb to test real voice capture, or select a sample command to
                see how VaaniFlow structures bills, math, and site materials.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {SAMPLE_VOICE_DEMOS.map((demo, idx) => (
                  <button
                    key={demo.intent}
                    type="button"
                    onClick={() => runSampleDemo(idx)}
                    className={`min-h-[38px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      demoIdx === idx
                        ? 'border-[#294B38] bg-[#294B38] text-white'
                        : 'border-[#B7A394] bg-white text-[#292820] hover:bg-[#F5F1EA]'
                    }`}
                  >
                    {demo.intent}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="vf-card p-5 sm:p-7">
                <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                  <VoiceSignatureOrb
                    state={orbState}
                    size="lg"
                    onClick={handleOrbClick}
                    ariaLabel={listening ? 'Stop listening' : 'Start voice preview'}
                  />

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#294B38]">
                      <span className="h-2 w-2 rounded-full bg-[#668875]" />
                      State: {orbState}
                    </div>
                    <p className="mt-3 text-base font-bold text-[#292820]">
                      &ldquo;{spokenText}&rdquo;
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#77736B]">
                      {activeDemo.summary}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                      <button
                        type="button"
                        onClick={handleOrbClick}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#203D2D]"
                      >
                        {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                        {listening ? 'Stop Mic' : supported ? 'Try Live Mic' : 'Mic Requires Chrome/Edge'}
                      </button>
                      <button
                        type="button"
                        onClick={() => (speaking ? stopSpeaking() : speakText(activeDemo.summary))}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-4 py-2 text-xs font-semibold text-[#292820] transition hover:bg-[#EAE0D4]"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#668875]" />
                        {speaking ? 'Stop Voice' : 'Hear Reply'}
                      </button>
                    </div>
                    {micError && <p className="mt-2 text-xs text-amber-800">{micError}</p>}
                  </div>
                </div>

                <div className="mt-5 grid gap-2.5 border-t border-[#DFD4C7] pt-4 sm:grid-cols-2">
                  {activeDemo.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3.5 py-2.5 text-xs"
                    >
                      <span className="truncate font-medium text-[#292820]">{item.label}</span>
                      <span className="shrink-0 font-bold text-[#294B38]">{item.price}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section id="features" className="scroll-section bg-[#F5F1EA] py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-[#668875]">
              Capabilities
            </span>
            <h2 className="vf-section-title mt-2 font-extrabold text-[#292820]">
              Built for hands-free daily operations
            </h2>
            <p className="mt-3 text-sm text-[#77736B] sm:text-base">
              Every module listens in plain language and turns spoken context into clean financial records.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_FEATURES.map((feature) => (
              <InteractiveTiltCard key={feature.title} maxTilt={3.5} className="h-full">
                <div className="vf-card vf-card-interactive group flex h-full flex-col p-6">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] text-[#294B38] transition-transform duration-200 group-hover:scale-105">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold tracking-tight text-[#292820]">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#77736B]">{feature.desc}</p>
                </div>
              </InteractiveTiltCard>
            ))}
          </div>
        </div>
      </section>

      {/* Businesses Section */}
      <section id="businesses" className="scroll-section border-y border-[#DFD4C7] bg-[#EAE0D4]/65 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#668875]">
                Businesses
              </span>
              <h2 className="vf-section-title mt-2 font-extrabold text-[#292820]">
                Adapts to every trade automatically
              </h2>
            </div>
            <Link
              to="/auth?mode=demo"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#294B38] hover:underline"
            >
              Try live workspace demo <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {BUSINESS_TYPES.map((biz) => (
              <InteractiveTiltCard key={biz.title} maxTilt={3.5} className="h-full">
                <div className="vf-card vf-card-interactive flex h-full flex-col p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCE9DD] text-[#294B38]">
                      <biz.icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-[#DFD4C7] bg-[#F5F1EA] px-2.5 py-1 text-[11px] font-semibold text-[#668875]">
                      {biz.tag}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-bold text-[#292820]">{biz.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#77736B]">{biz.desc}</p>
                </div>
              </InteractiveTiltCard>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="scroll-section bg-[#F5F1EA] py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-[#668875]">
              How It Works
            </span>
            <h2 className="vf-section-title mt-2 font-extrabold text-[#292820]">
              From voice setup to daily clarity in minutes
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {HOW_STEPS.map((item) => (
              <InteractiveTiltCard key={item.step} maxTilt={3}>
                <div className="vf-card vf-card-interactive h-full p-6">
                  <span className="inline-flex rounded-lg bg-[#DCE9DD] px-2.5 py-1 text-xs font-extrabold text-[#294B38]">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-base font-bold text-[#292820]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#77736B]">{item.desc}</p>
                </div>
              </InteractiveTiltCard>
            ))}
          </div>

          <div className="vf-card mt-14 p-7 text-center sm:p-11">
            <h2 className="vf-section-title font-extrabold text-[#292820]">
              Ready to run your business by voice?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#77736B] sm:text-base">
              Start free with voice-guided onboarding tailored to your shop, warehouse, restaurant, customer portal, or field team.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <MagneticWrap strength={5}>
                <Link
                  to="/auth?mode=register"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#294B38] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#203D2D]"
                >
                  Experience Voice AI <ArrowRight className="h-4 w-4" />
                </Link>
              </MagneticWrap>
              <Link
                to="/auth?mode=demo"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-6 py-3 text-sm font-bold text-[#292820] transition hover:bg-[#EAE0D4]"
              >
                Explore Live Demo
              </Link>
            </div>
          </div>

          {/* Cross-Platform App Download / Offline Install Section */}
          <div id="download-app" className="vf-card mt-10 p-6 sm:p-9">
            <div className="flex flex-col justify-between gap-4 border-b border-[#DFD4C7] pb-5 sm:flex-row sm:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE9DD] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#294B38]">
                  <Download className="h-3.5 w-3.5" /> Offline-Ready App
                </span>
                <h2 className="mt-2 text-xl font-extrabold text-[#292820] sm:text-2xl">
                  Install VaaniFlow App on Any Device
                </h2>
                <p className="mt-1 text-xs text-[#77736B] sm:text-sm">
                  Works on Android, iOS, macOS, Windows &amp; Linux — and keeps working offline after login with automatic cloud sync.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const evt = (window as unknown as { __vfInstallPrompt?: { prompt: () => void } }).__vfInstallPrompt;
                    if (evt) {
                      evt.prompt();
                    } else {
                      alert(
                        'Install directly from your browser:\n• Chrome / Edge (Android, Windows, Mac, Linux): Click the Install icon in the address bar or Menu -> "Install VaaniFlow"\n• iPhone / iPad (Safari): Tap Share (↑) -> "Add to Home Screen"',
                      );
                    }
                  }}
                  className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#294B38] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#203D2D]"
                >
                  <Download className="h-4 w-4" /> Install App Now
                </button>
                <a
                  href="https://github.com/saketanand200911/vaani-flow/releases/latest/download/VaaniFlow-Android.apk"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl border border-[#294B38] bg-white px-4 py-2.5 text-xs font-bold text-[#294B38] hover:bg-[#DCE9DD]/40"
                >
                  <Smartphone className="h-4 w-4" /> Download Android APK
                </a>
                <a
                  href="https://github.com/saketanand200911/vaani-flow/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-4 py-2.5 text-xs font-bold text-[#292820] hover:bg-[#EAE0D4]"
                >
                  <Laptop className="h-4 w-4" /> Desktop (.dmg / .exe)
                </a>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  os: 'Android (.apk)',
                  icon: Smartphone,
                  hint: 'Download APK or Chrome -> Install App',
                  href: 'https://github.com/saketanand200911/vaani-flow/releases/latest/download/VaaniFlow-Android.apk',
                },
                {
                  os: 'iOS (iPhone/iPad)',
                  icon: Smartphone,
                  hint: 'Safari -> Share (↑) -> Add to Home Screen',
                  href: null,
                },
                {
                  os: 'macOS',
                  icon: Laptop,
                  hint: 'Chrome Install App or Native .dmg',
                  href: null,
                },
                {
                  os: 'Windows',
                  icon: Laptop,
                  hint: 'Chrome/Edge Install App or Native .exe',
                  href: null,
                },
                {
                  os: 'Linux',
                  icon: Laptop,
                  hint: 'Chrome Install App or Native .AppImage',
                  href: null,
                },
              ].map((p) => (
                <div key={p.os} className="flex flex-col justify-between rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3.5 text-xs">
                  <div>
                    <div className="flex items-center gap-2 font-bold text-[#292820]">
                      <p.icon className="h-4 w-4 text-[#294B38]" /> {p.os}
                    </div>
                    <div className="mt-1 text-[11px] text-[#77736B]">{p.hint}</div>
                  </div>
                  {p.href && (
                    <a
                      href={p.href}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2.5 inline-flex items-center justify-center gap-1 rounded-lg bg-[#294B38] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#203D2D]"
                    >
                      <Download className="h-3 w-3" /> Download APK
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      </main>

      <footer className="border-t border-[#DFD4C7] bg-[#F5F1EA] py-7 text-center text-xs font-medium text-[#77736B]">
        VaaniFlow — Voice-First Business OS • Warm, Minimal &amp; Hands-Free
      </footer>

      <FloatingVoiceOrb hasBottomNav={false} />
    </div>
  );
}
