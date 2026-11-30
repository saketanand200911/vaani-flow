export type UserRole = 'shopkeeper' | 'wholesaler' | 'field_worker' | 'customer';
export type StaffType = 'owner' | 'staff';

export type ModuleId =
  | 'billing'
  | 'calculator'
  | 'inventory'
  | 'khatabook'
  | 'site_materials'
  | 'field_invoice'
  | 'staff_learning';

export type SupportedLanguage =
  | 'Hinglish'
  | 'Hindi'
  | 'English'
  | 'Marathi'
  | 'Tamil'
  | 'Telugu'
  | 'Bengali'
  | 'Gujarati'
  | 'Punjabi'
  | 'Kannada';

export interface UserProfile {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  businessName: string;
  role: UserRole;
  staffType: StaffType;
  ownerId?: string;
  subCategory: string;
  modules: ModuleId[];
  language: SupportedLanguage;
  upiId?: string;
  bankAccount?: string;
  ifscCode?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  locationShared?: boolean;
  discoverable?: boolean;
  avatarUrl?: string;
  onboarded: boolean;
  createdAt: string;
}

export interface WholesalerOrderItem {
  name: string;
  qty: number;
  unit: string;
  notes?: string;
}

export interface WholesalerOrderList {
  id: string;
  userId: string;
  wholesalerName: string;
  items: WholesalerOrderItem[];
  status: 'draft' | 'confirmed' | 'sent';
  originalTranscript?: string;
  date: string;
  createdAt: string;
}

export interface WholesalerRequest {
  id: string;
  shopkeeperId: string;
  shopkeeperName: string;
  shopkeeperBusiness: string;
  shopkeeperPhone?: string;
  shopkeeperEmail?: string;
  shopkeeperCategory: string;
  shopkeeperLat?: number;
  shopkeeperLng?: number;
  shopkeeperAddress?: string;
  wholesalerId: string;
  wholesalerBusiness: string;
  message: string;
  status: 'pending' | 'accepted' | 'completed';
  createdAt: string;
}

export interface CustomerOrderItem {
  name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface CustomerOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  shopkeeperId: string;
  shopkeeperBusiness: string;
  items: CustomerOrderItem[];
  totalAmount: number;
  deliveryType: 'pickup' | 'delivery';
  paymentMethod: 'cash' | 'upi';
  notes?: string;
  status: 'pending' | 'accepted' | 'ready' | 'completed';
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  userId: string;
  name: string;
  stock: number;
  unit: string;
  costPrice: number;
  sellPrice: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface BillLineItem {
  name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  costAmount?: number;
  gstPercent?: number;
  gstAmount?: number;
  brand?: string;
  category?: string;
}

export interface KhataEntry {
  id: string;
  userId: string;
  type: 'sale' | 'udhaar' | 'expense' | 'udhaar_paid';
  customerName?: string;
  description: string;
  items: BillLineItem[];
  totalAmount: number;
  paidAmount?: number;
  paymentMethod?: 'cash' | 'upi' | 'udhaar' | 'pending';
  gstTotal?: number;
  profitAmount: number;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface SiteMaterial {
  id: string;
  userId: string;
  siteName: string;
  itemName: string;
  qty: number;
  unit: string;
  status: 'needed' | 'to_order' | 'done';
  notes?: string;
  dueDate?: string;
  createdAt: string;
}

export interface FieldInvoice {
  id: string;
  userId: string;
  invoiceNumber: string;
  customerName: string;
  siteName: string;
  summary: string;
  items: BillLineItem[];
  laborCharge: number;
  totalAmount: number;
  originalTranscript: string;
  date: string;
  createdAt: string;
}

export interface StaffSop {
  id: string;
  userId: string;
  title: string;
  category: string;
  content: string;
  updatedAt: string;
}

export type VoiceIntentType =
  | 'bill'
  | 'udhaar'
  | 'calculate'
  | 'inventory_add'
  | 'inventory_update'
  | 'site_material'
  | 'field_invoice'
  | 'staff_learn'
  | 'onboarding_profile'
  | 'navigate'
  | 'set_language'
  | 'download_pdf'
  | 'wholesaler_order'
  | 'unknown';

export interface VoiceParseResult {
  intent: VoiceIntentType;
  engine: 'ollama' | 'gemini' | 'fallback';
  model?: string;
  transcript: string;
  englishSummary: string;
  confidence: number;
  data: {
    items?: BillLineItem[];
    customerName?: string;
    isUdhaar?: boolean;
    totalAmount?: number;
    expression?: string;
    calcResult?: number;
    inventoryItem?: { name: string; qty: number; unit: string; sellPrice?: number };
    needsMoreInfo?: boolean;
    missingFields?: Array<'name' | 'qty' | 'sellPrice'>;
    promptQuestion?: string;
    siteName?: string;
    materialStatus?: 'needed' | 'to_order' | 'done';
    dueDate?: string;
    laborCharge?: number;
    answer?: string;
    route?: string;
    wholesalerName?: string;
    uiLangCode?: 'en' | 'hi' | 'mr' | 'ta' | 'te' | 'bn' | 'gu' | 'pa' | 'kn';
    onboarding?: {
      role?: UserRole;
      staffType?: StaffType;
      subCategory?: string;
      language?: SupportedLanguage;
      modules?: ModuleId[];
    };
  };
}
