import type { ModuleId, SupportedLanguage, UserRole } from './types.ts';

export interface TradePreset {
  role: UserRole;
  label: string;
  subCategories: string[];
  defaultModules: ModuleId[];
  voiceExamples: string[];
}

export const TRADE_PRESETS: Record<UserRole, TradePreset> = {
  shopkeeper: {
    role: 'shopkeeper',
    label: 'Shopkeeper',
    subCategories: ['Kirana / Grocery', 'Hardware', 'Medical / Chemist', 'Electronics', 'Garments', 'General Store'],
    defaultModules: ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'],
    voiceExamples: [
      '2 kilo aata 80 rupaye, 250g jeera 90, Rameshwar ke udhaar mein daal do',
      '450 into 12 plus 300 kitna hua?',
      '50 packet Maggi stock mein add kar do',
      'Naya staff hoon, udhaar kaise log karna hai?',
    ],
  },
  wholesaler: {
    role: 'wholesaler',
    label: 'Wholesaler',
    subCategories: ['FMCG Distributor', 'Grain & Pulses', 'Hardware & Plumbing', 'Pharma Wholesale', 'Textiles'],
    defaultModules: ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'],
    voiceExamples: [
      '20 bora chawal 24000, Gupta Traders ke khate mein likho',
      '120 into 85 plus 1500 kitna hua?',
      '100 carton tel inventory mein add karo',
    ],
  },
  field_worker: {
    role: 'field_worker',
    label: 'Field Worker',
    subCategories: ['AC / Appliance Mechanic', 'Electrician', 'Plumber', 'Carpenter', 'Painter', 'Site Contractor'],
    defaultModules: ['site_materials', 'field_invoice', 'calculator', 'staff_learning'],
    voiceExamples: [
      'Andheri site pe 2 copper pipe aur 1 capacitor kal mangwana hai',
      'Mr Sharma ke ghar AC gas refill 1500, capacitor 600, service charge 400',
      'AC gas refill ke safety steps kya hain?',
    ],
  },
  customer: {
    role: 'customer',
    label: 'Customer (Shop Nearby)',
    subCategories: ['Daily Grocery & Essentials', 'Pharmacy & Health', 'Food & Beverages', 'Home & Hardware'],
    defaultModules: ['calculator'],
    voiceExamples: [
      'Aas paas 2 packet Maggi kis dukaan pe milega?',
      '1 kilo atta aur 1 litre tel order karo',
    ],
  },
};

export const ALL_MODULES: { id: ModuleId; label: string; description: string }[] = [
  { id: 'billing', label: 'Rush-Hour Voice Billing', description: 'Speak loose items & generate instant bills' },
  { id: 'calculator', label: 'Voice Calculator', description: 'Hands-free math & quick bill/khata add' },
  { id: 'inventory', label: 'Voice Inventory', description: 'Add, update & track stock by voice' },
  { id: 'khatabook', label: 'Integrated Khatabook', description: 'Sales, udhaar, profit/loss & date filter' },
  { id: 'site_materials', label: 'Site Material Tracker', description: 'Track materials needed per job site' },
  { id: 'field_invoice', label: 'English PDF Invoice', description: 'Regional voice to downloadable English PDF' },
  { id: 'staff_learning', label: 'Staff Onboarding & Learning', description: 'Voice SOPs & step-by-step worker training' },
];

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  'Hinglish',
  'Hindi',
  'English',
  'Marathi',
  'Tamil',
  'Telugu',
  'Bengali',
  'Gujarati',
  'Punjabi',
  'Kannada',
];
