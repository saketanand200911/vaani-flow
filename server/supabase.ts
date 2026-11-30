import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DatabaseState, IpSessionRecord, StoredUser } from './db.ts';
import type {
  FieldInvoice,
  InventoryItem,
  KhataEntry,
  SiteMaterial,
  StaffSop,
} from '../shared/types.ts';

let cachedClient: SupabaseClient | null = null;

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes('your-project')) return null;
  return { url, key };
}

export function isSupabaseEnabled(): boolean {
  return Boolean(getSupabaseConfig());
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  if (!cachedClient) {
    cachedClient = createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

function mapUserToRow(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone ?? null,
    email: u.email ?? null,
    password_hash: u.passwordHash,
    business_name: u.businessName,
    role: u.role,
    staff_type: u.staffType,
    owner_id: u.ownerId ?? null,
    sub_category: u.subCategory,
    modules: u.modules,
    language: u.language,
    upi_id: u.upiId ?? null,
    bank_account: u.bankAccount ?? null,
    ifsc_code: u.ifscCode ?? null,
    latitude: u.latitude ?? null,
    longitude: u.longitude ?? null,
    address: u.address ?? null,
    location_shared: Boolean(u.locationShared),
    discoverable: u.discoverable !== false,
    avatar_url: u.avatarUrl ?? null,
    onboarded: u.onboarded,
    created_at: u.createdAt,
  };
}

function mapRowToUser(row: Record<string, unknown>): StoredUser {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: row.phone ? String(row.phone) : undefined,
    email: row.email ? String(row.email) : undefined,
    passwordHash: String(row.password_hash),
    businessName: String(row.business_name),
    role: row.role as StoredUser['role'],
    staffType: row.staff_type as StoredUser['staffType'],
    ownerId: row.owner_id ? String(row.owner_id) : undefined,
    subCategory: String(row.sub_category),
    modules: (row.modules as StoredUser['modules']) || [],
    language: row.language as StoredUser['language'],
    upiId: row.upi_id ? String(row.upi_id) : undefined,
    bankAccount: row.bank_account ? String(row.bank_account) : undefined,
    ifscCode: row.ifsc_code ? String(row.ifsc_code) : undefined,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : undefined,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : undefined,
    address: row.address ? String(row.address) : undefined,
    locationShared: Boolean(row.location_shared),
    discoverable: row.discoverable === undefined || row.discoverable === null ? true : Boolean(row.discoverable),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    onboarded: Boolean(row.onboarded),
    createdAt: String(row.created_at),
  };
}

/**
 * Refreshes only the users table from Supabase so multi-tab / serverless instances
 * immediately see newly registered or updated wholesalers & shopkeepers.
 */
export async function refreshUsersFromSupabase(db: DatabaseState): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { data, error } = await client.from('vf_users').select('*');
    if (error || !data) return;
    const existingById = new Map(db.users.map((u) => [u.id, u]));
    for (const row of data) {
      existingById.set(String(row.id), mapRowToUser(row));
    }
    db.users = Array.from(existingById.values());
  } catch {
    // Non-fatal: continue with in-memory db.users
  }
}

/**
 * Loads all VaaniFlow tables from Supabase into the in-memory DatabaseState.
 * Falls back silently if Supabase is not configured or tables are not created yet.
 */
export async function hydrateDbFromSupabase(db: DatabaseState): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  try {
    const [usersRes, invRes, khataRes, sitesRes, invcRes, sopsRes, ipRes] = await Promise.all([
      client.from('vf_users').select('*'),
      client.from('vf_inventory').select('*'),
      client.from('vf_khata').select('*'),
      client.from('vf_site_materials').select('*'),
      client.from('vf_invoices').select('*'),
      client.from('vf_sops').select('*'),
      client.from('vf_ip_sessions').select('*'),
    ]);

    if (usersRes.error) {
      console.warn('[supabase] hydrate skipped:', usersRes.error.message);
      return;
    }

    if (usersRes.data && usersRes.data.length > 0) {
      const existingById = new Map(db.users.map((u) => [u.id, u]));
      for (const row of usersRes.data) {
        existingById.set(String(row.id), mapRowToUser(row));
      }
      db.users = Array.from(existingById.values());
    }

    if (invRes.data && invRes.data.length > 0) {
      const map = new Map(db.inventory.map((i) => [i.id, i]));
      for (const r of invRes.data) {
        map.set(String(r.id), {
          id: String(r.id),
          userId: String(r.user_id),
          name: String(r.name),
          stock: Number(r.stock),
          unit: String(r.unit),
          costPrice: Number(r.cost_price),
          sellPrice: Number(r.sell_price),
          lowStockThreshold: Number(r.low_stock_threshold),
          updatedAt: String(r.updated_at),
        });
      }
      db.inventory = Array.from(map.values());
    }

    if (khataRes.data && khataRes.data.length > 0) {
      const map = new Map(db.khata.map((k) => [k.id, k]));
      for (const r of khataRes.data) {
        map.set(String(r.id), {
          id: String(r.id),
          userId: String(r.user_id),
          type: r.type as KhataEntry['type'],
          customerName: String(r.customer_name),
          description: String(r.description),
          items: (r.items as KhataEntry['items']) || [],
          totalAmount: Number(r.total_amount),
          paidAmount: r.paid_amount != null ? Number(r.paid_amount) : undefined,
          paymentMethod: r.payment_method ? (String(r.payment_method) as KhataEntry['paymentMethod']) : undefined,
          gstTotal: r.gst_total != null ? Number(r.gst_total) : undefined,
          profitAmount: Number(r.profit_amount),
          date: String(r.date),
          createdAt: String(r.created_at),
        });
      }
      db.khata = Array.from(map.values());
    }

    if (sitesRes.data && sitesRes.data.length > 0) {
      const map = new Map(db.siteMaterials.map((s) => [s.id, s]));
      for (const r of sitesRes.data) {
        map.set(String(r.id), {
          id: String(r.id),
          userId: String(r.user_id),
          siteName: String(r.site_name),
          itemName: String(r.item_name),
          qty: Number(r.qty),
          unit: String(r.unit),
          status: r.status as SiteMaterial['status'],
          dueDate: String(r.due_date),
          createdAt: String(r.created_at),
        });
      }
      db.siteMaterials = Array.from(map.values());
    }

    if (invcRes.data && invcRes.data.length > 0) {
      const map = new Map(db.invoices.map((iv) => [iv.id, iv]));
      for (const r of invcRes.data) {
        map.set(String(r.id), {
          id: String(r.id),
          userId: String(r.user_id),
          invoiceNumber: String(r.invoice_number),
          customerName: String(r.customer_name),
          siteName: String(r.site_name),
          summary: String(r.summary),
          items: (r.items as FieldInvoice['items']) || [],
          laborCharge: Number(r.labor_charge),
          totalAmount: Number(r.total_amount),
          originalTranscript: String(r.original_transcript),
          date: String(r.date),
          createdAt: String(r.created_at),
        });
      }
      db.invoices = Array.from(map.values());
    }

    if (sopsRes.data && sopsRes.data.length > 0) {
      const map = new Map(db.sops.map((s) => [s.id, s]));
      for (const r of sopsRes.data) {
        map.set(String(r.id), {
          id: String(r.id),
          userId: String(r.user_id),
          title: String(r.title),
          category: String(r.category),
          content: String(r.content),
          updatedAt: String(r.updated_at),
        });
      }
      db.sops = Array.from(map.values());
    }

    if (ipRes.data) {
      for (const r of ipRes.data) {
        db.ipSessions[String(r.ip_address)] = {
          ipAddress: String(r.ip_address),
          userId: String(r.user_id),
          token: String(r.token),
          updatedAt: String(r.updated_at),
        };
      }
    }
  } catch (err) {
    console.warn('[supabase] hydrate error:', (err as Error).message);
  }
}

/**
 * Resilient upsert: if Supabase schema cache lacks a newly-added optional column,
 * strip that column and retry so core data never fails to sync.
 */
async function safeUpsert(
  client: SupabaseClient,
  table: string,
  rows: Array<Record<string, unknown>>,
): Promise<void> {
  if (rows.length === 0) return;
  let current = rows;
  for (let attempt = 0; attempt < 10; attempt++) {
    const { error } = await client.from(table).upsert(current, { onConflict: 'id' });
    if (!error) return;
    const msg = error.message || '';
    const m =
      msg.match(/Could not find the '([^']+)' column/i) ||
      msg.match(/column [a-z0-9_]+\.([a-z0-9_]+) does not exist/i);
    if (!m) {
      console.warn(`[supabase] upsert ${table} error:`, msg);
      return;
    }
    const missingCol = m[1];
    current = current.map((r) => {
      const copy = { ...r };
      delete copy[missingCol];
      return copy;
    });
  }
}

/**
 * Persists current DatabaseState to Supabase in the background.
 */
export async function syncStateToSupabase(db: DatabaseState): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  try {
    await safeUpsert(client, 'vf_users', db.users.map(mapUserToRow));
    await safeUpsert(
      client,
      'vf_inventory',
      db.inventory.map((i: InventoryItem) => ({
        id: i.id,
        user_id: i.userId,
        name: i.name,
        stock: i.stock,
        unit: i.unit,
        cost_price: i.costPrice,
        sell_price: i.sellPrice,
        low_stock_threshold: i.lowStockThreshold,
        updated_at: i.updatedAt,
      })),
    );
    await safeUpsert(
      client,
      'vf_khata',
      db.khata.map((k: KhataEntry) => ({
        id: k.id,
        user_id: k.userId,
        type: k.type,
        customer_name: k.customerName,
        description: k.description,
        items: k.items,
        total_amount: k.totalAmount,
        paid_amount: k.paidAmount ?? null,
        payment_method: k.paymentMethod ?? null,
        gst_total: k.gstTotal ?? null,
        profit_amount: k.profitAmount,
        date: k.date,
        created_at: k.createdAt,
      })),
    );
    if (db.siteMaterials.length > 0) {
      await client.from('vf_site_materials').upsert(
        db.siteMaterials.map((s: SiteMaterial) => ({
          id: s.id,
          user_id: s.userId,
          site_name: s.siteName,
          item_name: s.itemName,
          qty: s.qty,
          unit: s.unit,
          status: s.status,
          due_date: s.dueDate,
          created_at: s.createdAt,
        })),
        { onConflict: 'id' },
      );
    }
    if (db.invoices.length > 0) {
      await client.from('vf_invoices').upsert(
        db.invoices.map((iv: FieldInvoice) => ({
          id: iv.id,
          user_id: iv.userId,
          invoice_number: iv.invoiceNumber,
          customer_name: iv.customerName,
          site_name: iv.siteName,
          summary: iv.summary,
          items: iv.items,
          labor_charge: iv.laborCharge,
          total_amount: iv.totalAmount,
          original_transcript: iv.originalTranscript,
          date: iv.date,
          created_at: iv.createdAt,
        })),
        { onConflict: 'id' },
      );
    }
    if (db.sops.length > 0) {
      await client.from('vf_sops').upsert(
        db.sops.map((s: StaffSop) => ({
          id: s.id,
          user_id: s.userId,
          title: s.title,
          category: s.category,
          content: s.content,
          updated_at: s.updatedAt,
        })),
        { onConflict: 'id' },
      );
    }
    const ipEntries = Object.values(db.ipSessions) as IpSessionRecord[];
    if (ipEntries.length > 0) {
      await client.from('vf_ip_sessions').upsert(
        ipEntries.map((s) => ({
          ip_address: s.ipAddress,
          user_id: s.userId,
          token: s.token,
          updated_at: s.updatedAt,
        })),
        { onConflict: 'ip_address' },
      );
    }
  } catch (err) {
    console.warn('[supabase] sync error:', (err as Error).message);
  }
}

export async function deleteInventoryInSupabase(id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.from('vf_inventory').delete().eq('id', id);
}

export async function deleteIpSessionInSupabase(ipAddress: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.from('vf_ip_sessions').delete().eq('ip_address', ipAddress);
}

export async function getIpSessionFromSupabase(ipAddress: string): Promise<IpSessionRecord | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('vf_ip_sessions')
    .select('*')
    .eq('ip_address', ipAddress)
    .maybeSingle();
  if (error || !data) return null;
  return {
    ipAddress: String(data.ip_address),
    userId: String(data.user_id),
    token: String(data.token),
    updatedAt: String(data.updated_at),
  };
}
