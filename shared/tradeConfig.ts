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
    label: 'Shop / Small Business',
    subCategories: [
      'Kirana / Grocery',
      'Restaurant / Cafe / Dhaba',
      'Bakery & Sweet Shop',
      'Tea Stall / Fast Food',
      'Salon & Parlour',
      'Tailor & Boutique',
      'Hardware & Paint',
      'Medical / Chemist',
      'Electronics & Mobile Repair',
      'Stationery & Book Store',
      'Dairy & Milk Booth',
      'Fruits & Vegetables',
      'Garments & Footwear',
      'General Store',
    ],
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
    label: 'Wholesaler / Distributor',
    subCategories: [
      'FMCG & Kirana Distributor',
      'Restaurant & HoReCa Supply',
      'Grain, Pulses & Oil',
      'Fruits & Veg Mandi',
      'Hardware & Plumbing',
      'Pharma Wholesale',
      'Electronics & Spare Parts',
      'Textiles & Garments',
    ],
    defaultModules: ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'],
    voiceExamples: [
      '20 bora chawal 24000, Gupta Traders ke khate mein likho',
      '120 into 85 plus 1500 kitna hua?',
      '100 carton tel inventory mein add karo',
    ],
  },
  field_worker: {
    role: 'field_worker',
    label: 'Mechanic / Repair / Field',
    subCategories: [
      'AC / Appliance Mechanic',
      'Auto / Bike Mechanic',
      'Mobile & Laptop Repair',
      'Electrician',
      'Plumber',
      'Carpenter',
      'Painter',
      'Site Contractor',
      'Welder & Fabrication',
      'Home Cleaning & Pest Control',
    ],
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

export function getVoiceExamplesForTrade(role: UserRole, subCategory?: string): string[] {
  const sub = (subCategory || '').toLowerCase();
  if (/restaurant|cafe|dhaba|bakery|tea|fast food/i.test(sub)) {
    return [
      '2 masala dosa 160, 1 cold coffee 80, Table 4 ka bill',
      '10 kilo paneer wholesaler ko bhejna hai',
      '450 into 12 plus 300 kitna hua?',
      'Naya staff hoon, udhaar kaise log karna hai?',
    ];
  }
  if (/mechanic|repair|electrician|plumber|carpenter|welder|auto|bike|mobile|ac/i.test(sub)) {
    return [
      'Mr Sharma ke ghar AC gas refill 1500, service charge 400',
      '1 clutch plate 450, labour 300, Rahul ke udhaar mein daal do',
      '2 copper pipe aur 1 capacitor kal mangwana hai',
      '450 into 12 plus 300 kitna hua?',
    ];
  }
  if (/salon|parlour|tailor|boutique/i.test(sub)) {
    return [
      '1 haircut 200, 1 facial 600, Priya ji ka bill',
      '2 blouse stitching 900, Meena ke udhaar mein daal do',
      '450 into 12 plus 300 kitna hua?',
      'Naya staff hoon, udhaar kaise log karna hai?',
    ];
  }
  if (/medical|chemist|pharma/i.test(sub)) {
    return [
      '2 strip paracetamol 60, 1 cough syrup 110',
      '50 strip Dolo stock mein add kar do',
      '450 into 12 plus 300 kitna hua?',
      'Naya staff hoon, udhaar kaise log karna hai?',
    ];
  }
  return TRADE_PRESETS[role]?.voiceExamples ?? TRADE_PRESETS.shopkeeper.voiceExamples;
}
