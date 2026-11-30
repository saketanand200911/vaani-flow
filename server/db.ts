import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  CustomerOrder,
  FieldInvoice,
  InventoryItem,
  KhataEntry,
  SiteMaterial,
  StaffSop,
  UserProfile,
  WholesalerOrderList,
  WholesalerRequest,
} from '../shared/types.ts';

import { hydrateDbFromSupabase, syncStateToSupabase } from './supabase.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface IpSessionRecord {
  ipAddress: string;
  userId: string;
  token: string;
  updatedAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  sessions: Record<string, string>; // token -> userId
  ipSessions: Record<string, IpSessionRecord>; // ipAddress -> session
  inventory: InventoryItem[];
  khata: KhataEntry[];
  siteMaterials: SiteMaterial[];
  invoices: FieldInvoice[];
  sops: StaffSop[];
  wholesalerOrders: WholesalerOrderList[];
  wholesalerRequests: WholesalerRequest[];
  customerOrders: CustomerOrder[];
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// TOKEN_SECRET: use a fixed env var (SESSION_SECRET) for consistent HMAC across
// Vercel cold-starts. NEVER use GOOGLE_CLIENT_SECRET as HMAC key — it's a different
// credential entirely. If SESSION_SECRET is not set we use a stable hardcoded fallback
// so tokens remain valid across all serverless instances.
const TOKEN_SECRET =
  process.env.SESSION_SECRET ||
  'vaani-flow-stateless-token-secret-2026';

export function signSessionToken(user: StoredUser): string {
  const safe = sanitizeUser(user);
  const payload = Buffer.from(JSON.stringify(safe), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): UserProfile | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as UserProfile;
  } catch {
    return null;
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function createSeedState(): DatabaseState {
  const demoShopId = 'demo-shop-1';
  const demoFieldId = 'demo-field-1';
  const today = todayISO();
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  return {
    users: [
      {
        id: demoShopId,
        name: 'Ramesh Sharma',
        phone: '9876543210',
        email: 'ramesh@vaaniflow.in',
        passwordHash: hashPassword('demo123'),
        businessName: 'Sharma Kirana & General Store',
        role: 'shopkeeper',
        staffType: 'owner',
        subCategory: 'Kirana / Grocery',
        modules: ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'],
        language: 'Hinglish',
        onboarded: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: demoFieldId,
        name: 'Vikram Patil',
        phone: '9820098200',
        email: 'vikram@vaaniflow.in',
        passwordHash: hashPassword('demo123'),
        businessName: 'Patil AC & Electrical Services',
        role: 'field_worker',
        staffType: 'owner',
        subCategory: 'AC / Appliance Mechanic',
        modules: ['site_materials', 'field_invoice', 'calculator', 'staff_learning'],
        language: 'Hinglish',
        onboarded: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'demo-wholesaler-1',
        name: 'Rajesh Gupta',
        phone: '9811223344',
        email: 'gupta.fmcg@vaaniflow.in',
        passwordHash: hashPassword('demo123'),
        businessName: 'Gupta FMCG & Kirana Wholesale Mart',
        role: 'wholesaler',
        staffType: 'owner',
        subCategory: 'Kirana / Grocery',
        modules: ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'],
        language: 'Hinglish',
        latitude: 28.6139,
        longitude: 77.209,
        address: 'Shop 14, Khari Baoli Grain Market, Delhi',
        locationShared: true,
        onboarded: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'demo-wholesaler-2',
        name: 'Suresh Agarwal',
        phone: '9871002233',
        email: 'agarwal.mart@vaaniflow.in',
        passwordHash: hashPassword('demo123'),
        businessName: 'Agarwal Super Wholesale Agency',
        role: 'wholesaler',
        staffType: 'owner',
        subCategory: 'FMCG Distributor',
        modules: ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'],
        language: 'Hinglish',
        latitude: 28.6304,
        longitude: 77.2177,
        address: 'Block C-8, Sadar Bazar Wholesale Hub, New Delhi',
        locationShared: true,
        discoverable: true,
        onboarded: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'demo-shop-nearby-1',
        name: 'Anil Verma',
        phone: '9810445566',
        email: 'verma.kirana@vaaniflow.in',
        passwordHash: hashPassword('demo123'),
        businessName: 'Verma Daily Needs & Kirana',
        role: 'shopkeeper',
        staffType: 'owner',
        subCategory: 'Kirana / Grocery',
        modules: ['billing', 'calculator', 'inventory', 'khatabook'],
        language: 'Hinglish',
        latitude: 28.6195,
        longitude: 77.2145,
        address: 'Shop 7, Connaught Lane, New Delhi',
        locationShared: true,
        discoverable: true,
        onboarded: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'demo-shop-nearby-2',
        name: 'Pooja Malhotra',
        phone: '9899112233',
        email: 'malhotra.mart@vaaniflow.in',
        passwordHash: hashPassword('demo123'),
        businessName: 'Malhotra Supermart',
        role: 'shopkeeper',
        staffType: 'owner',
        subCategory: 'Kirana / Grocery',
        modules: ['billing', 'calculator', 'inventory', 'khatabook'],
        language: 'Hinglish',
        latitude: 28.622,
        longitude: 77.202,
        address: '12 Mandir Marg, New Delhi',
        locationShared: true,
        discoverable: true,
        onboarded: true,
        createdAt: new Date().toISOString(),
      },
    ],
    sessions: {},
    ipSessions: {},
    inventory: [
      {
        id: 'inv-1',
        userId: demoShopId,
        name: 'Wheat Flour (Atta)',
        stock: 48,
        unit: 'kg',
        costPrice: 34,
        sellPrice: 40,
        lowStockThreshold: 15,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'inv-2',
        userId: demoShopId,
        name: 'Cumin Seeds (Jeera)',
        stock: 6,
        unit: 'kg',
        costPrice: 310,
        sellPrice: 360,
        lowStockThreshold: 8,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'inv-3',
        userId: demoShopId,
        name: 'Cooking Oil (1L)',
        stock: 28,
        unit: 'pcs',
        costPrice: 125,
        sellPrice: 145,
        lowStockThreshold: 10,
        updatedAt: new Date().toISOString(),
      },
    ],
    khata: [
      {
        id: 'kh-1',
        userId: demoShopId,
        type: 'sale',
        customerName: 'Cash Counter',
        description: 'Morning loose grocery sales',
        items: [
          { name: 'Wheat Flour (Atta)', qty: 5, unit: 'kg', rate: 40, amount: 200, costAmount: 170 },
          { name: 'Cooking Oil (1L)', qty: 2, unit: 'pcs', rate: 145, amount: 290, costAmount: 250 },
        ],
        totalAmount: 490,
        profitAmount: 70,
        date: today,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'kh-2',
        userId: demoShopId,
        type: 'udhaar',
        customerName: 'Rameshwar Ji',
        description: '2kg Atta + 250g Jeera (Credit)',
        items: [
          { name: 'Wheat Flour (Atta)', qty: 2, unit: 'kg', rate: 40, amount: 80, costAmount: 68 },
          { name: 'Cumin Seeds (Jeera)', qty: 0.25, unit: 'kg', rate: 360, amount: 90, costAmount: 77.5 },
        ],
        totalAmount: 170,
        profitAmount: 24.5,
        date: today,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'kh-3',
        userId: demoShopId,
        type: 'sale',
        customerName: 'Meena Devi',
        description: 'Yesterday evening bill',
        items: [{ name: 'Cooking Oil (1L)', qty: 4, unit: 'pcs', rate: 145, amount: 580, costAmount: 500 }],
        totalAmount: 580,
        profitAmount: 80,
        date: yesterday,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
    siteMaterials: [
      {
        id: 'sm-1',
        userId: demoFieldId,
        siteName: 'Andheri Site',
        itemName: 'Copper Pipe',
        qty: 2,
        unit: 'pcs',
        status: 'to_order',
        dueDate: 'Tomorrow',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'sm-2',
        userId: demoFieldId,
        siteName: 'Andheri Site',
        itemName: 'Capacitor (45 MFD)',
        qty: 1,
        unit: 'pcs',
        status: 'needed',
        dueDate: 'Tomorrow',
        createdAt: new Date().toISOString(),
      },
    ],
    invoices: [
      {
        id: 'fv-1',
        userId: demoFieldId,
        invoiceNumber: 'VF-1001',
        customerName: 'Mr. Sharma',
        siteName: 'Bandra West Flat 402',
        summary: 'Split AC Gas Refill, Capacitor Replacement & Servicing',
        items: [
          { name: 'AC Gas Refill (R32)', qty: 1, unit: 'job', rate: 1500, amount: 1500 },
          { name: 'Capacitor Replacement', qty: 1, unit: 'pcs', rate: 600, amount: 600 },
        ],
        laborCharge: 400,
        totalAmount: 2500,
        originalTranscript: 'Mr Sharma ke ghar AC gas refill 1500, capacitor 600, service charge 400',
        date: today,
        createdAt: new Date().toISOString(),
      },
    ],
    sops: [
      {
        id: 'sop-1',
        userId: demoShopId,
        title: 'How to Log Rush-Hour Udhaar',
        category: 'Billing & Credit',
        content: 'Speak item quantities and customer name together (e.g., "2 kilo aata Rameshwar ke udhaar mein daal do"). Always confirm the customer name before saving.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'sop-2',
        userId: demoShopId,
        title: 'Loose Grain Pricing Rule',
        category: 'Pricing',
        content: 'Atta is ₹40/kg, Jeera is ₹360/kg (₹90 per 250g). Give ₹2/kg discount only on orders above 10kg.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'sop-3',
        userId: demoFieldId,
        title: 'AC Gas Refill Safety Checklist',
        category: 'Safety SOP',
        content: '1. Turn off main MCB before opening outdoor unit. 2. Check copper flare joints for leaks with soap water. 3. Verify pressure gauge before closing valve.',
        updatedAt: new Date().toISOString(),
      },
    ],
    wholesalerOrders: [],
    wholesalerRequests: [],
    customerOrders: [],
  };
}

let memoryState: DatabaseState | null = null;
let supabaseHydrationPromise: Promise<void> | null = null;
const USE_MEMORY_ONLY =
  process.env.VAANI_IN_MEMORY_DB === '1' || process.env.VERCEL === '1';

export function loadDb(): DatabaseState {
  if (memoryState) return memoryState;
  if (!USE_MEMORY_ONLY && fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (!parsed.ipSessions) parsed.ipSessions = {};
      if (!parsed.wholesalerOrders) parsed.wholesalerOrders = [];
      if (!parsed.wholesalerRequests) parsed.wholesalerRequests = [];
      if (!parsed.customerOrders) parsed.customerOrders = [];
      memoryState = parsed;
      return memoryState;
    } catch {
      // recreate if corrupted
    }
  }
  memoryState = createSeedState();
  saveDb();
  return memoryState;
}

export async function ensureDbHydrated(): Promise<DatabaseState> {
  const db = loadDb();
  if (!supabaseHydrationPromise) {
    supabaseHydrationPromise = hydrateDbFromSupabase(db);
  }
  await supabaseHydrationPromise;
  return db;
}

export function saveDb(): void {
  if (!memoryState) return;
  if (!USE_MEMORY_ONLY) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(memoryState, null, 2), 'utf-8');
  }
  void syncStateToSupabase(memoryState);
}

export function resetDbForTests(): void {
  memoryState = createSeedState();
  supabaseHydrationPromise = null;
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _, ...rest } = user;
  return rest;
}
