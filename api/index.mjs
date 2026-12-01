var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/supabase.ts
var supabase_exports = {};
__export(supabase_exports, {
  deleteInventoryInSupabase: () => deleteInventoryInSupabase,
  deleteIpSessionInSupabase: () => deleteIpSessionInSupabase,
  getIpSessionFromSupabase: () => getIpSessionFromSupabase,
  getSupabaseClient: () => getSupabaseClient,
  hydrateDbFromSupabase: () => hydrateDbFromSupabase,
  isSupabaseEnabled: () => isSupabaseEnabled,
  refreshUsersFromSupabase: () => refreshUsersFromSupabase,
  syncStateToSupabase: () => syncStateToSupabase
});
import { createClient } from "@supabase/supabase-js";
function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes("your-project")) return null;
  return { url, key };
}
function isSupabaseEnabled() {
  return Boolean(getSupabaseConfig());
}
function getSupabaseClient() {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  if (!cachedClient) {
    cachedClient = createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return cachedClient;
}
function mapUserToRow(u) {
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
    created_at: u.createdAt
  };
}
function mapRowToUser(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: row.phone ? String(row.phone) : void 0,
    email: row.email ? String(row.email) : void 0,
    passwordHash: String(row.password_hash),
    businessName: String(row.business_name),
    role: row.role,
    staffType: row.staff_type,
    ownerId: row.owner_id ? String(row.owner_id) : void 0,
    subCategory: String(row.sub_category),
    modules: row.modules || [],
    language: row.language,
    upiId: row.upi_id ? String(row.upi_id) : void 0,
    bankAccount: row.bank_account ? String(row.bank_account) : void 0,
    ifscCode: row.ifsc_code ? String(row.ifsc_code) : void 0,
    latitude: row.latitude !== null && row.latitude !== void 0 ? Number(row.latitude) : void 0,
    longitude: row.longitude !== null && row.longitude !== void 0 ? Number(row.longitude) : void 0,
    address: row.address ? String(row.address) : void 0,
    locationShared: Boolean(row.location_shared),
    discoverable: row.discoverable === void 0 || row.discoverable === null ? true : Boolean(row.discoverable),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : void 0,
    onboarded: Boolean(row.onboarded),
    createdAt: String(row.created_at)
  };
}
async function refreshUsersFromSupabase(db) {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { data, error } = await client.from("vf_users").select("*");
    if (error || !data) return;
    const existingById = new Map(db.users.map((u) => [u.id, u]));
    for (const row of data) {
      existingById.set(String(row.id), mapRowToUser(row));
    }
    db.users = Array.from(existingById.values());
  } catch {
  }
}
async function hydrateDbFromSupabase(db) {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const [usersRes, invRes, khataRes, sitesRes, invcRes, sopsRes, ipRes] = await Promise.all([
      client.from("vf_users").select("*"),
      client.from("vf_inventory").select("*"),
      client.from("vf_khata").select("*"),
      client.from("vf_site_materials").select("*"),
      client.from("vf_invoices").select("*"),
      client.from("vf_sops").select("*"),
      client.from("vf_ip_sessions").select("*")
    ]);
    if (usersRes.error) {
      console.warn("[supabase] hydrate skipped:", usersRes.error.message);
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
          updatedAt: String(r.updated_at)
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
          type: r.type,
          customerName: String(r.customer_name),
          description: String(r.description),
          items: r.items || [],
          totalAmount: Number(r.total_amount),
          paidAmount: r.paid_amount != null ? Number(r.paid_amount) : void 0,
          paymentMethod: r.payment_method ? String(r.payment_method) : void 0,
          gstTotal: r.gst_total != null ? Number(r.gst_total) : void 0,
          profitAmount: Number(r.profit_amount),
          date: String(r.date),
          createdAt: String(r.created_at)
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
          status: r.status,
          dueDate: String(r.due_date),
          createdAt: String(r.created_at)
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
          items: r.items || [],
          laborCharge: Number(r.labor_charge),
          totalAmount: Number(r.total_amount),
          originalTranscript: String(r.original_transcript),
          date: String(r.date),
          createdAt: String(r.created_at)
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
          updatedAt: String(r.updated_at)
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
          updatedAt: String(r.updated_at)
        };
      }
    }
  } catch (err) {
    console.warn("[supabase] hydrate error:", err.message);
  }
}
async function safeUpsert(client, table, rows) {
  if (rows.length === 0) return;
  let current = rows;
  for (let attempt = 0; attempt < 10; attempt++) {
    const { error } = await client.from(table).upsert(current, { onConflict: "id" });
    if (!error) return;
    const msg = error.message || "";
    const m = msg.match(/Could not find the '([^']+)' column/i) || msg.match(/column [a-z0-9_]+\.([a-z0-9_]+) does not exist/i);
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
async function syncStateToSupabase(db) {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await safeUpsert(client, "vf_users", db.users.map(mapUserToRow));
    await safeUpsert(
      client,
      "vf_inventory",
      db.inventory.map((i) => ({
        id: i.id,
        user_id: i.userId,
        name: i.name,
        stock: i.stock,
        unit: i.unit,
        cost_price: i.costPrice,
        sell_price: i.sellPrice,
        low_stock_threshold: i.lowStockThreshold,
        updated_at: i.updatedAt
      }))
    );
    await safeUpsert(
      client,
      "vf_khata",
      db.khata.map((k) => ({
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
        created_at: k.createdAt
      }))
    );
    if (db.siteMaterials.length > 0) {
      await client.from("vf_site_materials").upsert(
        db.siteMaterials.map((s) => ({
          id: s.id,
          user_id: s.userId,
          site_name: s.siteName,
          item_name: s.itemName,
          qty: s.qty,
          unit: s.unit,
          status: s.status,
          due_date: s.dueDate,
          created_at: s.createdAt
        })),
        { onConflict: "id" }
      );
    }
    if (db.invoices.length > 0) {
      await client.from("vf_invoices").upsert(
        db.invoices.map((iv) => ({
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
          created_at: iv.createdAt
        })),
        { onConflict: "id" }
      );
    }
    if (db.sops.length > 0) {
      await client.from("vf_sops").upsert(
        db.sops.map((s) => ({
          id: s.id,
          user_id: s.userId,
          title: s.title,
          category: s.category,
          content: s.content,
          updated_at: s.updatedAt
        })),
        { onConflict: "id" }
      );
    }
    const ipEntries = Object.values(db.ipSessions);
    if (ipEntries.length > 0) {
      await client.from("vf_ip_sessions").upsert(
        ipEntries.map((s) => ({
          ip_address: s.ipAddress,
          user_id: s.userId,
          token: s.token,
          updated_at: s.updatedAt
        })),
        { onConflict: "ip_address" }
      );
    }
  } catch (err) {
    console.warn("[supabase] sync error:", err.message);
  }
}
async function deleteInventoryInSupabase(id) {
  const client = getSupabaseClient();
  if (!client) return;
  await client.from("vf_inventory").delete().eq("id", id);
}
async function deleteIpSessionInSupabase(ipAddress) {
  const client = getSupabaseClient();
  if (!client) return;
  await client.from("vf_ip_sessions").delete().eq("ip_address", ipAddress);
}
async function getIpSessionFromSupabase(ipAddress) {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.from("vf_ip_sessions").select("*").eq("ip_address", ipAddress).maybeSingle();
  if (error || !data) return null;
  return {
    ipAddress: String(data.ip_address),
    userId: String(data.user_id),
    token: String(data.token),
    updatedAt: String(data.updated_at)
  };
}
var cachedClient;
var init_supabase = __esm({
  "server/supabase.ts"() {
    "use strict";
    cachedClient = null;
  }
});

// server/index.ts
import express from "express";
import crypto3 from "node:crypto";
import path3 from "node:path";
import fs3 from "node:fs";
import { fileURLToPath } from "node:url";

// server/db.ts
init_supabase();
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
var DATA_DIR = path.resolve(process.cwd(), "server", "data");
var DB_FILE = path.join(DATA_DIR, "db.json");
function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}
var TOKEN_SECRET = process.env.SESSION_SECRET || "vaani-flow-stateless-token-secret-2026";
function signSessionToken(user) {
  const safe = sanitizeUser(user);
  const payload = Buffer.from(JSON.stringify(safe), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifySessionToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
  } catch {
    return null;
  }
}
function todayISO() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function createSeedState() {
  const demoShopId = "demo-shop-1";
  const demoFieldId = "demo-field-1";
  const today = todayISO();
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  return {
    users: [
      {
        id: demoShopId,
        name: "Ramesh Sharma",
        phone: "9876543210",
        email: "ramesh@vaaniflow.in",
        passwordHash: hashPassword("demo123"),
        businessName: "Sharma Kirana & General Store",
        role: "shopkeeper",
        staffType: "owner",
        subCategory: "Kirana / Grocery",
        modules: ["billing", "calculator", "inventory", "khatabook", "staff_learning"],
        language: "Hinglish",
        onboarded: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: demoFieldId,
        name: "Vikram Patil",
        phone: "9820098200",
        email: "vikram@vaaniflow.in",
        passwordHash: hashPassword("demo123"),
        businessName: "Patil AC & Electrical Services",
        role: "field_worker",
        staffType: "owner",
        subCategory: "AC / Appliance Mechanic",
        modules: ["site_materials", "field_invoice", "calculator", "staff_learning"],
        language: "Hinglish",
        onboarded: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "demo-wholesaler-1",
        name: "Rajesh Gupta",
        phone: "9811223344",
        email: "gupta.fmcg@vaaniflow.in",
        passwordHash: hashPassword("demo123"),
        businessName: "Gupta FMCG & Kirana Wholesale Mart",
        role: "wholesaler",
        staffType: "owner",
        subCategory: "Kirana / Grocery",
        modules: ["billing", "calculator", "inventory", "khatabook", "staff_learning"],
        language: "Hinglish",
        latitude: 28.6139,
        longitude: 77.209,
        address: "Shop 14, Khari Baoli Grain Market, Delhi",
        locationShared: true,
        onboarded: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "demo-wholesaler-2",
        name: "Suresh Agarwal",
        phone: "9871002233",
        email: "agarwal.mart@vaaniflow.in",
        passwordHash: hashPassword("demo123"),
        businessName: "Agarwal Super Wholesale Agency",
        role: "wholesaler",
        staffType: "owner",
        subCategory: "FMCG Distributor",
        modules: ["billing", "calculator", "inventory", "khatabook", "staff_learning"],
        language: "Hinglish",
        latitude: 28.6304,
        longitude: 77.2177,
        address: "Block C-8, Sadar Bazar Wholesale Hub, New Delhi",
        locationShared: true,
        discoverable: true,
        onboarded: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "demo-shop-nearby-1",
        name: "Anil Verma",
        phone: "9810445566",
        email: "verma.kirana@vaaniflow.in",
        passwordHash: hashPassword("demo123"),
        businessName: "Verma Daily Needs & Kirana",
        role: "shopkeeper",
        staffType: "owner",
        subCategory: "Kirana / Grocery",
        modules: ["billing", "calculator", "inventory", "khatabook"],
        language: "Hinglish",
        latitude: 28.6195,
        longitude: 77.2145,
        address: "Shop 7, Connaught Lane, New Delhi",
        locationShared: true,
        discoverable: true,
        onboarded: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "demo-shop-nearby-2",
        name: "Pooja Malhotra",
        phone: "9899112233",
        email: "malhotra.mart@vaaniflow.in",
        passwordHash: hashPassword("demo123"),
        businessName: "Malhotra Supermart",
        role: "shopkeeper",
        staffType: "owner",
        subCategory: "Kirana / Grocery",
        modules: ["billing", "calculator", "inventory", "khatabook"],
        language: "Hinglish",
        latitude: 28.622,
        longitude: 77.202,
        address: "12 Mandir Marg, New Delhi",
        locationShared: true,
        discoverable: true,
        onboarded: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    sessions: {},
    ipSessions: {},
    inventory: [
      {
        id: "inv-1",
        userId: demoShopId,
        name: "Wheat Flour (Atta)",
        stock: 48,
        unit: "kg",
        costPrice: 34,
        sellPrice: 40,
        lowStockThreshold: 15,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "inv-2",
        userId: demoShopId,
        name: "Cumin Seeds (Jeera)",
        stock: 6,
        unit: "kg",
        costPrice: 310,
        sellPrice: 360,
        lowStockThreshold: 8,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "inv-3",
        userId: demoShopId,
        name: "Cooking Oil (1L)",
        stock: 28,
        unit: "pcs",
        costPrice: 125,
        sellPrice: 145,
        lowStockThreshold: 10,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    khata: [
      {
        id: "kh-1",
        userId: demoShopId,
        type: "sale",
        customerName: "Cash Counter",
        description: "Morning loose grocery sales",
        items: [
          { name: "Wheat Flour (Atta)", qty: 5, unit: "kg", rate: 40, amount: 200, costAmount: 170 },
          { name: "Cooking Oil (1L)", qty: 2, unit: "pcs", rate: 145, amount: 290, costAmount: 250 }
        ],
        totalAmount: 490,
        profitAmount: 70,
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "kh-2",
        userId: demoShopId,
        type: "udhaar",
        customerName: "Rameshwar Ji",
        description: "2kg Atta + 250g Jeera (Credit)",
        items: [
          { name: "Wheat Flour (Atta)", qty: 2, unit: "kg", rate: 40, amount: 80, costAmount: 68 },
          { name: "Cumin Seeds (Jeera)", qty: 0.25, unit: "kg", rate: 360, amount: 90, costAmount: 77.5 }
        ],
        totalAmount: 170,
        profitAmount: 24.5,
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "kh-3",
        userId: demoShopId,
        type: "sale",
        customerName: "Meena Devi",
        description: "Yesterday evening bill",
        items: [{ name: "Cooking Oil (1L)", qty: 4, unit: "pcs", rate: 145, amount: 580, costAmount: 500 }],
        totalAmount: 580,
        profitAmount: 80,
        date: yesterday,
        createdAt: new Date(Date.now() - 864e5).toISOString()
      }
    ],
    siteMaterials: [
      {
        id: "sm-1",
        userId: demoFieldId,
        siteName: "Andheri Site",
        itemName: "Copper Pipe",
        qty: 2,
        unit: "pcs",
        status: "to_order",
        dueDate: "Tomorrow",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "sm-2",
        userId: demoFieldId,
        siteName: "Andheri Site",
        itemName: "Capacitor (45 MFD)",
        qty: 1,
        unit: "pcs",
        status: "needed",
        dueDate: "Tomorrow",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    invoices: [
      {
        id: "fv-1",
        userId: demoFieldId,
        invoiceNumber: "VF-1001",
        customerName: "Mr. Sharma",
        siteName: "Bandra West Flat 402",
        summary: "Split AC Gas Refill, Capacitor Replacement & Servicing",
        items: [
          { name: "AC Gas Refill (R32)", qty: 1, unit: "job", rate: 1500, amount: 1500 },
          { name: "Capacitor Replacement", qty: 1, unit: "pcs", rate: 600, amount: 600 }
        ],
        laborCharge: 400,
        totalAmount: 2500,
        originalTranscript: "Mr Sharma ke ghar AC gas refill 1500, capacitor 600, service charge 400",
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    sops: [
      {
        id: "sop-1",
        userId: demoShopId,
        title: "How to Log Rush-Hour Udhaar",
        category: "Billing & Credit",
        content: 'Speak item quantities and customer name together (e.g., "2 kilo aata Rameshwar ke udhaar mein daal do"). Always confirm the customer name before saving.',
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "sop-2",
        userId: demoShopId,
        title: "Loose Grain Pricing Rule",
        category: "Pricing",
        content: "Atta is \u20B940/kg, Jeera is \u20B9360/kg (\u20B990 per 250g). Give \u20B92/kg discount only on orders above 10kg.",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "sop-3",
        userId: demoFieldId,
        title: "AC Gas Refill Safety Checklist",
        category: "Safety SOP",
        content: "1. Turn off main MCB before opening outdoor unit. 2. Check copper flare joints for leaks with soap water. 3. Verify pressure gauge before closing valve.",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    wholesalerOrders: [],
    wholesalerRequests: [],
    customerOrders: []
  };
}
var memoryState = null;
var supabaseHydrationPromise = null;
var USE_MEMORY_ONLY = process.env.VAANI_IN_MEMORY_DB === "1" || process.env.VERCEL === "1";
function loadDb() {
  if (memoryState) return memoryState;
  if (!USE_MEMORY_ONLY && fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (!parsed.ipSessions) parsed.ipSessions = {};
      if (!parsed.wholesalerOrders) parsed.wholesalerOrders = [];
      if (!parsed.wholesalerRequests) parsed.wholesalerRequests = [];
      if (!parsed.customerOrders) parsed.customerOrders = [];
      memoryState = parsed;
      return memoryState;
    } catch {
    }
  }
  memoryState = createSeedState();
  saveDb();
  return memoryState;
}
async function ensureDbHydrated() {
  const db = loadDb();
  if (!supabaseHydrationPromise) {
    supabaseHydrationPromise = hydrateDbFromSupabase(db);
  }
  await supabaseHydrationPromise;
  return db;
}
function saveDb() {
  if (!memoryState) return;
  if (!USE_MEMORY_ONLY) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(memoryState, null, 2), "utf-8");
  }
  void syncStateToSupabase(memoryState);
}
function sanitizeUser(user) {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

// server/index.ts
init_supabase();

// server/mailer.ts
import nodemailer from "nodemailer";
function buildWelcomeHtml({ to, name, businessName, appUrl }) {
  const baseUrl = appUrl.replace(/\/+$/, "");
  const customizeUrl = `${baseUrl}/onboarding`;
  const unsubscribeUrl = `${baseUrl}/api/email/unsubscribe?email=${encodeURIComponent(to)}`;
  const subject = `Welcome to VaaniFlow, ${name}! Customize your workspace`;
  const html = `
  <div style="font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px 24px; background: #ffffff; color: #202820; border: 1px solid #E5E8E2; border-radius: 16px;">
    <div style="margin-bottom: 18px;">
      <span style="display: inline-block; background: #294B38; color: #ffffff; font-weight: 800; font-size: 14px; padding: 6px 12px; border-radius: 10px;">VaaniFlow</span>
    </div>
    <h1 style="font-size: 22px; font-weight: 800; margin: 0 0 10px; color: #202820;">
      Namaste ${name}, welcome to VaaniFlow!
    </h1>
    <p style="font-size: 14px; line-height: 1.6; color: #555E55; margin: 0 0 16px;">
      Your voice-first workspace for <strong>${businessName}</strong> is ready. You can manage billing, Khatabook udhaar, inventory, and GST PDF invoices completely hands-free in Hinglish &amp; 9 Indian languages.
    </p>
    <div style="margin: 24px 0;">
      <a href="${customizeUrl}" style="display: inline-block; background: #294B38; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 12px;">
        Open Website &amp; Customize Workspace &rarr;
      </a>
    </div>
    <p style="font-size: 12px; color: #777F77; line-height: 1.5; margin: 0 0 8px;">
      Or copy this link into your browser:<br />
      <a href="${customizeUrl}" style="color: #294B38;">${customizeUrl}</a>
    </p>
    <hr style="border: none; border-top: 1px solid #E5E8E2; margin: 20px 0;" />
    <p style="font-size: 11px; color: #59554E; margin: 0;">
      VaaniFlow \u2014 Voice-First Business OS \u2022 <a href="${baseUrl}" style="color: #294B38;">${baseUrl}</a> \u2022 <a href="${unsubscribeUrl}" style="color: #59554E;">Unsubscribe</a>
    </p>
  </div>`;
  const text = `Namaste ${name}, welcome to VaaniFlow!

Your workspace for ${businessName} is ready.

Open VaaniFlow & customize your workspace:
${customizeUrl}

Visit website: ${baseUrl}
Unsubscribe: ${unsubscribeUrl}
`;
  return { subject, html, text };
}
async function sendWelcomeEmail(payload) {
  if (!payload.to) return { sent: false, error: "Recipient email missing" };
  const { subject, html, text } = buildWelcomeHtml(payload);
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER || "VaaniFlow <onboarding@vaaniflow.in>";
  if (process.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ from, to: [payload.to], subject, html, text })
      });
      if (!res.ok) {
        const errBody = await res.text();
        console.warn("[mailer] Resend failed:", errBody);
        return { sent: false, provider: "resend", error: errBody };
      }
      return { sent: true, provider: "resend" };
    } catch (err) {
      return { sent: false, provider: "resend", error: err.message };
    }
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      await transporter.sendMail({ from, to: payload.to, subject, html, text });
      return { sent: true, provider: "smtp" };
    } catch (err) {
      console.warn("[mailer] SMTP failed:", err.message);
      return { sent: false, provider: "smtp", error: err.message };
    }
  }
  console.info(
    `[mailer] Welcome email skipped (no RESEND_API_KEY or SMTP_* configured). Would send to ${payload.to} -> ${payload.appUrl.replace(/\/+$/, "")}/onboarding`
  );
  return { sent: false, error: "Email provider not configured" };
}

// server/otp.ts
import crypto2 from "node:crypto";
var OTP_SECRET = process.env.SESSION_SECRET || "vaani-flow-stateless-token-secret-2026";
var RAPIDAPI_HOST = "sms-verify3.p.rapidapi.com";
function normalizeIndianPhone(raw) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (raw.trim().startsWith("+")) return `+${digits}`;
  return `+${digits}`;
}
function extractLocalTenDigits(raw) {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}
function signOtpChallenge(phone, code) {
  const payloadObj = {
    phone: extractLocalTenDigits(phone),
    codeHash: crypto2.createHash("sha256").update(code.trim()).digest("hex"),
    exp: Date.now() + 10 * 60 * 1e3
    // 10 minutes
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf-8").toString("base64url");
  const sig = crypto2.createHmac("sha256", OTP_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyOtpChallenge(otpToken, phone, enteredCode) {
  const parts = otpToken.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto2.createHmac("sha256", OTP_SECRET).update(payload).digest("base64url");
  if (sig.length !== expectedSig.length) return false;
  if (!crypto2.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (Date.now() > parsed.exp) return false;
    if (parsed.phone !== extractLocalTenDigits(phone)) return false;
    const enteredHash = crypto2.createHash("sha256").update(enteredCode.trim()).digest("hex");
    return crypto2.timingSafeEqual(Buffer.from(parsed.codeHash), Buffer.from(enteredHash));
  } catch {
    return false;
  }
}
async function sendSmsOtp(rawPhone) {
  const phone = normalizeIndianPhone(rawPhone);
  const localDigits = extractLocalTenDigits(rawPhone);
  if (localDigits.length < 10) {
    return { ok: false, phone, delivery: "dev_fallback", error: "Enter a valid 10-digit mobile number." };
  }
  const rapidKey = process.env.RAPIDAPI_SMS_KEY;
  if (rapidKey && !rapidKey.startsWith("your-")) {
    try {
      const res = await fetch(`https://${RAPIDAPI_HOST}/send-numeric-verify`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-rapidapi-host": RAPIDAPI_HOST,
          "x-rapidapi-key": rapidKey
        },
        body: JSON.stringify({ target: phone })
      });
      const data = await res.json().catch(() => ({}));
      const sentCode = data.verify_code ?? data.code ?? data.otp;
      if (res.ok && sentCode !== void 0 && sentCode !== null) {
        const otpToken2 = signOtpChallenge(phone, String(sentCode));
        return { ok: true, otpToken: otpToken2, phone, delivery: "sms" };
      }
      return {
        ok: false,
        phone,
        delivery: "sms",
        error: data.message || data.error || `SMS provider error (${res.status})`
      };
    } catch (err) {
      return {
        ok: false,
        phone,
        delivery: "sms",
        error: err.message || "Failed to reach SMS OTP provider."
      };
    }
  }
  const fallbackCode = String(crypto2.randomInt(1e5, 999999));
  const otpToken = signOtpChallenge(phone, fallbackCode);
  return {
    ok: true,
    otpToken,
    phone,
    delivery: "dev_fallback",
    devOtp: fallbackCode
  };
}

// server/cashfree.ts
var API_VERSION = "2023-08-01";
function getCashfreeConfig() {
  const clientId = process.env.CASHFREE_CLIENT_ID;
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET;
  if (!clientId || !clientSecret || clientId.startsWith("your-")) return null;
  const isSandbox = clientId.startsWith("TEST") || clientSecret.includes("_test_");
  return {
    clientId,
    clientSecret,
    baseUrl: isSandbox ? "https://sandbox.cashfree.com/pg" : "https://api.cashfree.com/pg"
  };
}
async function createCashfreeUpiOrder(params) {
  const cfg = getCashfreeConfig();
  if (!cfg) return { ok: false, error: "Cashfree credentials not configured." };
  const orderId = `VF_${params.entryId.replace(/[^a-zA-Z0-9_-]/g, "")}_${Date.now()}`;
  const cleanPhone = (params.customerPhone || "9999999999").replace(/\D/g, "").slice(-10) || "9999999999";
  const amount = Math.max(1, Math.round(params.amount * 100) / 100);
  try {
    const orderRes = await fetch(`${cfg.baseUrl}/orders`, {
      method: "POST",
      headers: {
        "x-client-id": cfg.clientId,
        "x-client-secret": cfg.clientSecret,
        "x-api-version": API_VERSION,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: "INR",
        customer_details: {
          customer_id: `cust_${params.entryId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
          customer_name: params.customerName || "Walk-in Customer",
          customer_phone: cleanPhone
        },
        order_meta: {
          payment_methods: "upi"
        },
        order_tags: {
          entryId: params.entryId
        },
        order_note: `VaaniFlow Bill ${params.entryId}`
      })
    });
    const orderJson = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok || !orderJson.payment_session_id) {
      return {
        ok: false,
        error: orderJson.message || `Cashfree order failed (${orderRes.status})`
      };
    }
    const sessionRes = await fetch(`${cfg.baseUrl}/orders/sessions`, {
      method: "POST",
      headers: {
        "x-api-version": API_VERSION,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        payment_session_id: orderJson.payment_session_id,
        payment_method: {
          upi: {
            channel: "qrcode"
          }
        }
      })
    });
    const sessionJson = await sessionRes.json().catch(() => ({}));
    const qrPayload = sessionJson.data?.payload?.qrcode || sessionJson.data?.payload?.default || void 0;
    return {
      ok: true,
      orderId: orderJson.order_id || orderId,
      paymentSessionId: orderJson.payment_session_id,
      qrPayload,
      qrUrl: sessionJson.data?.url,
      mode: cfg.baseUrl.includes("sandbox") ? "sandbox" : "production"
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
async function fetchCashfreeOrderStatus(orderId) {
  const cfg = getCashfreeConfig();
  if (!cfg) return { paid: false, status: "UNCONFIGURED" };
  try {
    const res = await fetch(`${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}`, {
      headers: {
        "x-client-id": cfg.clientId,
        "x-client-secret": cfg.clientSecret,
        "x-api-version": API_VERSION
      }
    });
    if (!res.ok) return { paid: false, status: `HTTP_${res.status}` };
    const json = await res.json();
    const status = json.order_status || "ACTIVE";
    return { paid: status === "PAID", status };
  } catch {
    return { paid: false, status: "ERROR" };
  }
}

// server/index.ts
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// server/catalog.ts
import fs2 from "node:fs";
import path2 from "node:path";
var cachedCatalog = null;
function getGroceryCatalog() {
  if (cachedCatalog) return cachedCatalog;
  const filePath = path2.resolve(process.cwd(), "server", "data", "groceryCatalog.json");
  if (!fs2.existsSync(filePath)) {
    cachedCatalog = [];
    return cachedCatalog;
  }
  const raw = fs2.readFileSync(filePath, "utf-8");
  cachedCatalog = JSON.parse(raw);
  return cachedCatalog;
}
var STOP_WORDS = /* @__PURE__ */ new Set([
  "for",
  "the",
  "and",
  "with",
  "from",
  "to",
  "of",
  "in",
  "on",
  "by",
  "ke",
  "ka",
  "ki",
  "ko",
  "se",
  "me",
  "mein",
  "pe",
  "par",
  "liye",
  "naam",
  "packet",
  "packets",
  "pcs",
  "piece",
  "pieces",
  "kg",
  "kilo",
  "gram",
  "gm",
  "aur",
  "udhaar",
  "bill",
  "ji",
  "bhai",
  "bhaiya"
]);
function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}
function tokenSimilarity(a, b) {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  return 1 - levenshtein(a, b) / maxLen;
}
var SYNONYMS = {
  maggie: "maggi",
  magi: "maggi",
  magy: "maggi",
  maigi: "maggi",
  biskit: "biscuit",
  biscut: "biscuit",
  biskut: "biscuit",
  kurkurey: "kurkure",
  laiz: "lays",
  parley: "parle",
  chay: "tea",
  chai: "tea",
  kafi: "coffee",
  sabun: "soap",
  makkhan: "butter",
  dahi: "curd",
  shampu: "shampoo",
  colgate: "toothpaste"
};
function searchCatalog(query, limit = 15) {
  const catalog = getGroceryCatalog();
  const q = query.trim().toLowerCase().split(/\s+/).map((w) => SYNONYMS[w] || w).join(" ");
  if (!q) return catalog.slice(0, limit);
  const tokens = q.split(/\s+/).filter((t) => (t.length >= 3 || tokensOrSingle(q)) && !STOP_WORDS.has(t));
  if (tokens.length === 0) return [];
  const scored = [];
  const SPECIALTY_WORDS = ["cuppa", "cup", "korean", "bbq", "chilly", "chicken", "sauce", "imli", "special", "nutri", "atta", "pazzta", "oats"];
  const qLower = q.toLowerCase();
  for (const item of catalog) {
    const nameLower = item.name.toLowerCase();
    const brandLower = item.brand.toLowerCase();
    const nameWords = `${nameLower} ${brandLower}`.split(/[^a-z0-9]+/).filter(Boolean);
    let score = 0;
    for (const tok of tokens) {
      if (nameWords.includes(tok)) {
        score += 10;
      } else if (nameWords.some((w) => w.startsWith(tok) || tok.length >= 4 && tokenSimilarity(tok, w) >= 0.78)) {
        score += 6;
      } else if (nameLower.includes(tok) && tok.length >= 4) {
        score += 3;
      }
    }
    if (score > 0) {
      if (nameLower.includes(qLower)) score += 5;
      for (const sw of SPECIALTY_WORDS) {
        if (nameLower.includes(sw) && !qLower.includes(sw)) {
          score -= 3;
        }
      }
      if (/2-minute/i.test(item.name)) score += 4;
      scored.push({ item, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}
function tokensOrSingle(q) {
  return !q.includes(" ") && q.length >= 2;
}
function findBestCatalogMatch(spokenText) {
  const tokens = spokenText.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
  if (tokens.length === 0) return null;
  const cleaned = tokens.join(" ");
  const matches = searchCatalog(cleaned, 1);
  return matches.length > 0 ? matches[0] : null;
}

// shared/tradeConfig.ts
var TRADE_PRESETS = {
  shopkeeper: {
    role: "shopkeeper",
    label: "Shop / Small Business",
    subCategories: [
      "Kirana / Grocery",
      "Restaurant / Cafe / Dhaba",
      "Bakery & Sweet Shop",
      "Tea Stall / Fast Food",
      "Salon & Parlour",
      "Tailor & Boutique",
      "Hardware & Paint",
      "Medical / Chemist",
      "Electronics & Mobile Repair",
      "Stationery & Book Store",
      "Dairy & Milk Booth",
      "Fruits & Vegetables",
      "Garments & Footwear",
      "General Store"
    ],
    defaultModules: ["billing", "calculator", "inventory", "khatabook", "staff_learning"],
    voiceExamples: [
      "2 kilo aata 80 rupaye, 250g jeera 90, Rameshwar ke udhaar mein daal do",
      "450 into 12 plus 300 kitna hua?",
      "50 packet Maggi stock mein add kar do",
      "Naya staff hoon, udhaar kaise log karna hai?"
    ]
  },
  wholesaler: {
    role: "wholesaler",
    label: "Wholesaler / Distributor",
    subCategories: [
      "FMCG & Kirana Distributor",
      "Restaurant & HoReCa Supply",
      "Grain, Pulses & Oil",
      "Fruits & Veg Mandi",
      "Hardware & Plumbing",
      "Pharma Wholesale",
      "Electronics & Spare Parts",
      "Textiles & Garments"
    ],
    defaultModules: ["billing", "calculator", "inventory", "khatabook", "staff_learning"],
    voiceExamples: [
      "20 bora chawal 24000, Gupta Traders ke khate mein likho",
      "120 into 85 plus 1500 kitna hua?",
      "100 carton tel inventory mein add karo"
    ]
  },
  field_worker: {
    role: "field_worker",
    label: "Mechanic / Repair / Field",
    subCategories: [
      "AC / Appliance Mechanic",
      "Auto / Bike Mechanic",
      "Mobile & Laptop Repair",
      "Electrician",
      "Plumber",
      "Carpenter",
      "Painter",
      "Site Contractor",
      "Welder & Fabrication",
      "Home Cleaning & Pest Control"
    ],
    defaultModules: ["site_materials", "field_invoice", "calculator", "staff_learning"],
    voiceExamples: [
      "Andheri site pe 2 copper pipe aur 1 capacitor kal mangwana hai",
      "Mr Sharma ke ghar AC gas refill 1500, capacitor 600, service charge 400",
      "AC gas refill ke safety steps kya hain?"
    ]
  },
  customer: {
    role: "customer",
    label: "Customer (Shop Nearby)",
    subCategories: ["Daily Grocery & Essentials", "Pharmacy & Health", "Food & Beverages", "Home & Hardware"],
    defaultModules: ["calculator"],
    voiceExamples: [
      "Aas paas 2 packet Maggi kis dukaan pe milega?",
      "1 kilo atta aur 1 litre tel order karo"
    ]
  }
};
function getVoiceExamplesForTrade(role, subCategory) {
  const sub = (subCategory || "").toLowerCase();
  if (/restaurant|cafe|dhaba|bakery|tea|fast food/i.test(sub)) {
    return [
      "2 masala dosa 160, 1 cold coffee 80, Table 4 ka bill",
      "10 kilo paneer wholesaler ko bhejna hai",
      "450 into 12 plus 300 kitna hua?",
      "Naya staff hoon, udhaar kaise log karna hai?"
    ];
  }
  if (/mechanic|repair|electrician|plumber|carpenter|welder|auto|bike|mobile|ac/i.test(sub)) {
    return [
      "Mr Sharma ke ghar AC gas refill 1500, service charge 400",
      "1 clutch plate 450, labour 300, Rahul ke udhaar mein daal do",
      "2 copper pipe aur 1 capacitor kal mangwana hai",
      "450 into 12 plus 300 kitna hua?"
    ];
  }
  if (/salon|parlour|tailor|boutique/i.test(sub)) {
    return [
      "1 haircut 200, 1 facial 600, Priya ji ka bill",
      "2 blouse stitching 900, Meena ke udhaar mein daal do",
      "450 into 12 plus 300 kitna hua?",
      "Naya staff hoon, udhaar kaise log karna hai?"
    ];
  }
  if (/medical|chemist|pharma/i.test(sub)) {
    return [
      "2 strip paracetamol 60, 1 cough syrup 110",
      "50 strip Dolo stock mein add kar do",
      "450 into 12 plus 300 kitna hua?",
      "Naya staff hoon, udhaar kaise log karna hai?"
    ];
  }
  return TRADE_PRESETS[role]?.voiceExamples ?? TRADE_PRESETS.shopkeeper.voiceExamples;
}

// server/ollamaAgent.ts
var OLLAMA_BASE_URL = process.env.OLLAMA_URL || "http://localhost:11434";
var PREFERRED_MODEL = process.env.OLLAMA_MODEL || "";
async function getOllamaStatus() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return { available: false, activeModel: null, models: [], url: OLLAMA_BASE_URL };
    }
    const json = await res.json();
    const models = (json.models ?? []).map((m) => m.name);
    let activeModel = null;
    if (PREFERRED_MODEL && models.includes(PREFERRED_MODEL)) {
      activeModel = PREFERRED_MODEL;
    } else if (models.find((m) => m.startsWith("vaaniflow"))) {
      activeModel = models.find((m) => m.startsWith("vaaniflow")) ?? null;
    } else if (models.find((m) => m.startsWith("qwen"))) {
      activeModel = models.find((m) => m.startsWith("qwen")) ?? null;
    } else if (models.find((m) => m.startsWith("mistral"))) {
      activeModel = models.find((m) => m.startsWith("mistral")) ?? null;
    } else if (models.find((m) => m.startsWith("llama3"))) {
      activeModel = models.find((m) => m.startsWith("llama3")) ?? null;
    } else if (models.length > 0) {
      activeModel = models[0];
    }
    return { available: true, activeModel, models, url: OLLAMA_BASE_URL };
  } catch {
    return { available: false, activeModel: null, models: [], url: OLLAMA_BASE_URL };
  }
}
function localizeMsg(lang, hinglish, hindi, english) {
  if (lang === "Hindi") return hindi;
  if (lang === "English") return english;
  return hinglish;
}
function parseControlCommand(transcript, context) {
  const lower = transcript.toLowerCase().trim();
  if (/download.*(pdf|bill|invoice|rashid|parchi)|(pdf|bill|invoice|rashid|parchi).*download/i.test(lower)) {
    return {
      intent: "download_pdf",
      engine: "fallback",
      transcript,
      englishSummary: localizeMsg(
        context.language,
        "Latest bill PDF download kar raha hoon",
        "\u0928\u0935\u0940\u0928\u0924\u092E \u092C\u093F\u0932 PDF \u0921\u093E\u0909\u0928\u0932\u094B\u0921 \u0915\u0930 \u0930\u0939\u093E \u0939\u0942\u0901",
        "Downloading latest detailed bill PDF"
      ),
      confidence: 0.96,
      data: {}
    };
  }
  if (/(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada).*(?:mein|me|karo|kar|language|switch|change|set)|(?:language|bhasha).*(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada)/i.test(lower)) {
    let uiLangCode = "hi";
    if (/english/i.test(lower)) uiLangCode = "en";
    else if (/marathi/i.test(lower)) uiLangCode = "mr";
    else if (/tamil/i.test(lower)) uiLangCode = "ta";
    else if (/telugu/i.test(lower)) uiLangCode = "te";
    else if (/bengali/i.test(lower)) uiLangCode = "bn";
    else if (/gujarati/i.test(lower)) uiLangCode = "gu";
    else if (/punjabi/i.test(lower)) uiLangCode = "pa";
    else if (/kannada/i.test(lower)) uiLangCode = "kn";
    return {
      intent: "set_language",
      engine: "fallback",
      transcript,
      englishSummary: localizeMsg(
        context.language,
        "Website language badal raha hoon",
        "\u0935\u0947\u092C\u0938\u093E\u0907\u091F \u0915\u0940 \u092D\u093E\u0937\u093E \u092C\u0926\u0932 \u0930\u0939\u093E \u0939\u0942\u0901",
        "Switching website language"
      ),
      confidence: 0.96,
      data: { uiLangCode }
    };
  }
  const hasNavVerb = /\b(open|khol|kholo|kholna|kholne|khole|jao|ja|le chalo|chalo|dikhao|dikha|dikhaye|show|go to|launch|view)\b/i.test(lower);
  const hasBillingAmounts = /\d+\s*(?:rupay|rupya|rupaye|rs|kilo|kg|gm|g|packet)/i.test(lower);
  if (hasNavVerb && !hasBillingAmounts) {
    let route = "";
    if (/khatabook|khata\s*book|khata|udhaar|udhar|ledger|credit\s*book/i.test(lower)) route = "/khatabook";
    else if (/wholesaler\s*(?:order|list|delivery)|delivery\s*list|order\s*list/i.test(lower)) route = "/wholesaler-orders";
    else if (/(?:shopkeeper|incoming)\s*requests?|requests?\s*(?:page|portal|list)/i.test(lower)) route = "/wholesaler-requests";
    else if (/wholesalers?|aas\s*paas|nearby\s*wholesaler|distributors?/i.test(lower)) route = "/wholesalers";
    else if (/billing|bill\s*page|calculator|calc|hisab/i.test(lower)) route = "/billing";
    else if (/inventory|stock|samaan|maal|godown|products?/i.test(lower)) route = "/inventory";
    else if (/sites?|field/i.test(lower)) route = "/sites";
    else if (/invoices?|rashid|parchi|receipts?/i.test(lower)) route = "/invoices";
    else if (/learning|training|staff|sop|sikhao|guide/i.test(lower)) route = "/learning";
    else if (/settings?|customize|profile/i.test(lower)) route = "/settings";
    else if (/home|dashboard|main/i.test(lower)) route = "/dashboard";
    if (route) {
      const pageName = route.replace("/", "") || "dashboard";
      return {
        intent: "navigate",
        engine: "fallback",
        transcript,
        englishSummary: localizeMsg(
          context.language,
          `${pageName} khol raha hoon`,
          `${pageName} \u0916\u094B\u0932 \u0930\u0939\u093E \u0939\u0942\u0901`,
          `Opening ${pageName}`
        ),
        confidence: 0.97,
        data: { route }
      };
    }
  }
  const firstName = context.userName ? context.userName.split(" ")[0] : "Partner";
  if (context.staffType === "staff" && /\b(profit|munafa|fayda|loss|nuksan|nuksaan|margin|cost price|khareed|kamai|revenue|total sale)\b/i.test(
    lower
  )) {
    const answer = localizeMsg(
      context.language,
      `${firstName} ji, profit, loss aur cost price ki jaankari confidential hai aur sirf business owner ke liye hai. Aap stock, selling price, udhaar ya store SOPs ke baare mein pooch sakte hain.`,
      `${firstName} \u091C\u0940, \u0932\u093E\u092D, \u0939\u093E\u0928\u093F \u0914\u0930 \u0932\u093E\u0917\u0924 \u092E\u0942\u0932\u094D\u092F \u0915\u0940 \u091C\u093E\u0928\u0915\u093E\u0930\u0940 \u0917\u094B\u092A\u0928\u0940\u092F \u0939\u0948 \u0914\u0930 \u0915\u0947\u0935\u0932 \u0935\u094D\u092F\u0935\u0938\u093E\u092F \u0915\u0947 \u092E\u093E\u0932\u093F\u0915 \u0915\u0947 \u0932\u093F\u090F \u0939\u0948\u0964 \u0906\u092A \u0938\u094D\u091F\u0949\u0915, \u092C\u093F\u0915\u094D\u0930\u0940 \u092E\u0942\u0932\u094D\u092F, \u0909\u0927\u093E\u0930 \u092F\u093E \u0938\u094D\u091F\u094B\u0930 \u0928\u093F\u092F\u092E\u094B\u0902 \u0915\u0947 \u092C\u093E\u0930\u0947 \u092E\u0947\u0902 \u092A\u0942\u091B \u0938\u0915\u0924\u0947 \u0939\u0948\u0902\u0964`,
      `${firstName} ji, profit, loss, and cost price details are confidential to the business owner. You can ask me about stock, selling prices, udhaar, or store SOPs.`
    );
    return {
      intent: "staff_learn",
      engine: "fallback",
      transcript,
      englishSummary: answer,
      confidence: 0.98,
      data: { answer }
    };
  }
  return null;
}
var HINDI_NUM_MAP = {
  ek: "1",
  do: "2",
  teen: "3",
  char: "4",
  paanch: "5",
  panch: "5",
  che: "6",
  chhe: "6",
  saat: "7",
  aath: "8",
  nau: "9",
  das: "10",
  aadha: "0.5",
  adha: "0.5",
  dedh: "1.5",
  dhai: "2.5"
};
function normalizeHindiNumbers(text) {
  const devanagariDigits = "\u0966\u0967\u0968\u0969\u096A\u096B\u096C\u096D\u096E\u096F";
  let out = text.replace(/[०-९]/g, (d) => String(devanagariDigits.indexOf(d)));
  out = out.replace(/रुपये|रुपए|रुपय/g, "rupaye").replace(/उधार/g, "udhaar").replace(/खाते|खाता/g, "khate").replace(/बिल/g, "bill").replace(/किलो/g, "kilo").replace(/पैकेट/g, "packet").replace(/बोरा/g, "bora").replace(/लिखो/g, "likho").replace(/करो/g, "karo").replace(/बताओ/g, "batao").replace(/कितने/g, "kitne").replace(/के\s+नाम\s+पे/g, "ke naam pe");
  return out.replace(
    /(?<!\b(?:kar|kr|daal|dal|bhej|likh|de|le|jod)\s+)\b(ek|do|teen|char|paanch|panch|che|chhe|saat|aath|nau|das|aadha|adha|dedh|dhai)\b(?=\s+(?:kilo|kg|gram|gm|g|packet|packets|bora|carton|box|pcs|piece|litre|l|bottle|bottles|maggi|maggie|atta|aata|jeera|sugar|shakkar|cheeni|rice|chawal|oil|tel|milk|doodh|bread|egg|eggs|anda|ande)\b)/gi,
    (m) => HINDI_NUM_MAP[m.toLowerCase()] || m
  );
}
async function parseVoiceCommand(transcript, context) {
  const cleanTranscript = normalizeHindiNumbers(transcript.trim());
  const controlResult = parseControlCommand(cleanTranscript, context);
  if (controlResult) return controlResult;
  const mathResult = parseMathCommand(cleanTranscript, context);
  if (mathResult) return mathResult;
  const deterministic = fallbackParse(cleanTranscript, context);
  if ((deterministic.intent === "bill" || deterministic.intent === "udhaar") && deterministic.data.items && deterministic.data.items.length > 0 && deterministic.data.items.every((i) => i.amount > 0)) {
    return deterministic;
  }
  if (context.mode === "staff_learn" && deterministic.intent === "staff_learn") {
    return deterministic;
  }
  if (deterministic.intent === "inventory_add" && deterministic.data.needsMoreInfo) {
    return deterministic;
  }
  if (deterministic.intent === "wholesaler_order" && deterministic.data.items && deterministic.data.items.length > 0) {
    return deterministic;
  }
  if (deterministic.intent === "field_invoice" && (deterministic.data.totalAmount ?? 0) > 0) {
    return deterministic;
  }
  const applyPostGuards = (aiResult) => {
    if (aiResult.intent === "staff_learn" && (!aiResult.data?.answer || aiResult.data.answer.trim().length < 30)) {
      return deterministic;
    }
    const hasExplicitUdhaar = /\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(cleanTranscript);
    if ((aiResult.intent === "udhaar" || aiResult.data?.isUdhaar) && !hasExplicitUdhaar) {
      aiResult.intent = "bill";
      if (aiResult.data) aiResult.data.isUdhaar = false;
    }
    if ((aiResult.intent === "bill" || aiResult.intent === "udhaar") && ((aiResult.data?.totalAmount ?? 0) <= 0 || !aiResult.data?.items || aiResult.data.items.length === 0 || aiResult.data.items.some((i) => i.amount <= 0))) {
      aiResult.data = {
        ...aiResult.data,
        needsMoreInfo: true,
        promptQuestion: "Is item ka rate/price kitna hai? Neeche price daalkar Confirm karein."
      };
    }
    return aiResult;
  };
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const geminiResult = await queryGemini(cleanTranscript, context, geminiKey);
      if (geminiResult) {
        return applyPostGuards(geminiResult);
      }
    } catch {
    }
  }
  const status = await getOllamaStatus();
  if (status.available && status.activeModel) {
    try {
      const ollamaResult = await queryOllama(cleanTranscript, context, status.activeModel);
      if (ollamaResult) {
        return applyPostGuards(ollamaResult);
      }
    } catch {
    }
  }
  return deterministic;
}
function buildVoiceSystemPrompt(transcript, context) {
  const sopContext = context.sops && context.sops.length > 0 ? context.sops.map((s) => `- [${s.category}] ${s.title}: ${s.content}`).join("\n") : "No custom SOPs saved yet.";
  const catalogMatches = searchCatalog(transcript, 8);
  const catalogContext = catalogMatches.length > 0 ? catalogMatches.map(
    (c) => `- ${c.name} (${c.brand}, ${c.category}, ${c.packSizeG}g): \u20B9${c.priceInr}, MRP Inclusive`
  ).join("\n") : "No direct packaged catalog match.";
  const firstName = context.userName ? context.userName.split(" ")[0] : "Partner";
  const inventoryContext = context.inventory && context.inventory.length > 0 ? context.inventory.slice(0, 15).map((i) => `- ${i.name}: ${i.stock} ${i.unit}, Sell \u20B9${i.sellPrice}`).join("\n") : "No inventory items added yet.";
  const pendingUdhaar = (context.khata ?? []).filter((k) => k.type === "udhaar").reduce((sum, k) => sum + Math.max(0, k.totalAmount - (k.paidAmount ?? 0)), 0);
  const totalSales = (context.khata ?? []).filter((k) => k.type === "sale").reduce((sum, k) => sum + k.totalAmount, 0);
  const isStaff = context.staffType === "staff";
  const salesLine = isStaff ? `Pending Udhaar: \u20B9${pendingUdhaar} (Owner profit/loss/revenue is confidential \u2014 NEVER reveal to staff)` : `Total Sales Recorded: \u20B9${totalSales}, Pending Udhaar: \u20B9${pendingUdhaar}`;
  return `You are Vaani Flow's Core Multilingual Voice Agent for Indian small businesses, restaurants, wholesalers, and field workers.
Address the user respectfully by name ("${firstName} ji") when answering questions.
User: ${context.userName || "Business Owner"} (${isStaff ? "Store Staff" : "Business Owner"}), Business: ${context.businessName || "Shop"}, Role: ${context.role}, Trade: ${context.subCategory}, Preferred Language: ${context.language}, Mode: ${context.mode ?? "workspace"}.
Live Business Snapshot:
- ${salesLine}
- Current Inventory:
${inventoryContext}
Matched Indian Grocery Catalog Items (use Price_INR ONLY if user did not state a price; MRP already includes GST so set gstPercent=0, gstAmount=0):
${catalogContext}
Saved SOPs:
${sopContext}

STRICT ANTI-HALLUCINATION RULES:
1. Respond with englishSummary and answer in ${context.language}.
2. NEVER mark intent "udhaar" or isUdhaar=true unless the user explicitly says "udhaar", "udhar", "khate", "credit", or "baaki".
3. NEVER invent items or prices not mentioned by the user or present in Inventory/Catalog. If an item's price is unknown, set rate=0, amount=0, data.needsMoreInfo=true, and ask for its price in data.promptQuestion.
4. Return ONLY valid JSON with keys: intent, englishSummary, confidence, data.`;
}
async function queryGemini(transcript, context, apiKey) {
  const systemPrompt = buildVoiceSystemPrompt(transcript, context);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9e3);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: transcript }] }],
        generationConfig: {
          temperature: 0.05,
          responseMimeType: "application/json"
        }
      })
    }
  );
  clearTimeout(timer);
  if (!res.ok) return null;
  const payload = await res.json();
  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;
  const parsed = JSON.parse(rawText);
  if (!parsed.intent) return null;
  return {
    intent: parsed.intent,
    engine: "gemini",
    model: "gemini-2.5-flash",
    transcript,
    englishSummary: parsed.englishSummary || "Voice command parsed",
    confidence: parsed.confidence ?? 0.94,
    data: parsed.data || {}
  };
}
async function queryOllama(transcript, context, model) {
  const sopContext = context.sops && context.sops.length > 0 ? context.sops.map((s) => `- [${s.category}] ${s.title}: ${s.content}`).join("\n") : "No custom SOPs saved yet.";
  const catalogMatches = searchCatalog(transcript, 8);
  const catalogContext = catalogMatches.length > 0 ? catalogMatches.map(
    (c) => `- ${c.name} (${c.brand}, ${c.category}, ${c.packSizeG}g): \u20B9${c.priceInr}, GST ${c.gstPercent ?? 12}%`
  ).join("\n") : "No direct packaged catalog match.";
  const firstName = context.userName ? context.userName.split(" ")[0] : "Partner";
  const inventoryContext = context.inventory && context.inventory.length > 0 ? context.inventory.slice(0, 15).map((i) => `- ${i.name}: ${i.stock} ${i.unit}, Sell \u20B9${i.sellPrice}`).join("\n") : "No inventory items added yet.";
  const pendingUdhaar = (context.khata ?? []).filter((k) => k.type === "udhaar").reduce((sum, k) => sum + Math.max(0, k.totalAmount - (k.paidAmount ?? 0)), 0);
  const totalSales = (context.khata ?? []).filter((k) => k.type === "sale").reduce((sum, k) => sum + k.totalAmount, 0);
  const isStaff = context.staffType === "staff";
  const salesLine = isStaff ? `Pending Udhaar: \u20B9${pendingUdhaar} (Owner profit/loss/revenue is confidential \u2014 NEVER reveal to staff)` : `Total Sales Recorded: \u20B9${totalSales}, Pending Udhaar: \u20B9${pendingUdhaar}`;
  const systemPrompt = `You are Vaani Flow's Core Multilingual Voice Agent for Indian small businesses and field workers.
Address the user respectfully by name ("${firstName} ji") when answering questions.
User: ${context.userName || "Business Owner"} (${isStaff ? "Store Staff" : "Business Owner"}), Business: ${context.businessName || "Shop"}, Role: ${context.role}, Trade: ${context.subCategory}, Preferred Language: ${context.language}, Mode: ${context.mode ?? "workspace"}.
Live Business Snapshot:
- ${salesLine}
- Current Inventory:
${inventoryContext}
Matched Indian Grocery Catalog Items (use Price_INR ONLY if user did not state a price):
${catalogContext}
Saved SOPs:
${sopContext}

STRICT RULES (NEVER VIOLATE):
1. NEVER invent, guess, or hallucinate item names, quantities, prices, or customer names that were NOT spoken by the user.
2. ALWAYS respond in the user's Preferred Language (${context.language}) mixed naturally with English (e.g., Hinglish = Hindi+English, Marathish = Marathi+English, Tanglish = Tamil+English, etc.) for "answer", "englishSummary", and "promptQuestion". Understand code-mixed English + ${context.language} in both Roman and native Indian scripts.
3. Understand BOTH "qty unit item price" (e.g. "2 kilo aata 80 rupaye") AND "price rupay ka item" (e.g. "90 rupay ka atta aur 80 rupay ka jeera rameshwar ke naam pe" -> Atta \u20B990, Jeera \u20B980, customerName: "Rameshwar", totalAmount: 170).
4. Always calculate totalAmount as the exact sum of all item amounts.
5. If user says "X ke naam pe" / "X ke udhaar" / "X ke khate", set customerName = "X". Use intent "udhaar" if udhaar/khate/credit/baaki/naam pe is mentioned, else "bill".
6. If user asks to add a product/item WITHOUT giving product name or price (e.g. "ek product add kr"), set intent "inventory_add", data.needsMoreInfo = true, and ask for product name, quantity, and price in "promptQuestion" in ${context.language}.
7. If user asks a question about stock, udhaar, or how-to, set intent "staff_learn" and answer directly using the Live Business Snapshot and SOPs, addressing ${firstName} ji.
8. Return ONLY valid JSON with this exact shape:
{
  "intent": "bill" | "udhaar" | "calculate" | "inventory_add" | "inventory_update" | "site_material" | "field_invoice" | "staff_learn" | "onboarding_profile" | "navigate" | "set_language" | "download_pdf",
  "englishSummary": "concise summary in ${context.language}",
  "confidence": 0.95,
  "data": {
    "items": [{"name": "Item name", "qty": 1, "unit": "kg|pcs|unit", "rate": 0, "amount": 0}],
    "customerName": "optional string",
    "isUdhaar": false,
    "totalAmount": 0,
    "expression": "math expression if calculate",
    "calcResult": 0,
    "inventoryItem": {"name": "string", "qty": 1, "unit": "pcs", "sellPrice": 0},
    "needsMoreInfo": false,
    "promptQuestion": "optional question if needsMoreInfo",
    "siteName": "optional site name",
    "materialStatus": "needed" | "to_order" | "done",
    "dueDate": "optional YYYY-MM-DD or Tomorrow",
    "laborCharge": 0,
    "answer": "direct personalized answer if staff_learn in ${context.language}",
    "route": "optional route if navigate",
    "onboarding": {"role": "shopkeeper|wholesaler|field_worker", "staffType": "owner|staff", "subCategory": "string", "language": "Hinglish|Hindi|English|Marathi|Tamil|Telugu|Bengali|Gujarati|Punjabi|Kannada"}
  }
}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12e3);
  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: controller.signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: "json",
      options: {
        temperature: 0.05,
        top_p: 0.85,
        num_predict: 450
      },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: transcript }
      ]
    })
  });
  clearTimeout(timer);
  if (!res.ok) return null;
  const payload = await res.json();
  const rawContent = payload.message?.content;
  if (!rawContent) return null;
  const parsed = JSON.parse(rawContent);
  if (!parsed.intent) return null;
  const data = parsed.data || {};
  if ((parsed.intent === "bill" || parsed.intent === "udhaar") && Array.isArray(data.items)) {
    const lowerT = transcript.toLowerCase();
    const validItems = data.items.filter((item) => {
      if (!item?.name) return false;
      const tokens = item.name.toLowerCase().replace(/[()]/g, " ").split(/\s+/).filter((w) => w.length >= 3);
      return tokens.some((tok) => lowerT.includes(tok) || tok === "wheat" && /aata|atta/.test(lowerT) || tok === "cumin" && /jeera/.test(lowerT) || tok === "sugar" && /cheeni/.test(lowerT) || tok === "rice" && /chawal/.test(lowerT));
    });
    if (data.items.length > 0 && validItems.length === 0) {
      return null;
    }
    if (validItems.length > 0) {
      data.items = validItems;
      const sum = Math.round(validItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0) * 100) / 100;
      if (sum > 0) data.totalAmount = sum;
    }
  }
  let summary = parsed.englishSummary || transcript;
  if ((parsed.intent === "bill" || parsed.intent === "udhaar") && typeof data.totalAmount === "number") {
    const label = parsed.intent === "udhaar" || data.isUdhaar ? "Udhaar" : "Bill";
    summary = `${label} of \u20B9${data.totalAmount}${data.customerName ? ` for ${data.customerName}` : ""}`;
  }
  return {
    intent: parsed.intent,
    engine: "ollama",
    model,
    transcript,
    englishSummary: summary,
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.9,
    data
  };
}
function evaluateSpokenMath(input) {
  const normalized = input.toLowerCase().replace(/kitna hua|kitna|total|calculate|hisab|batao|equals|=/g, "").replace(/[×✕]/g, "*").replace(/[÷]/g, "/").replace(/[−–]/g, "-").replace(/(\d)\s*x\s*(?=\d)/g, "$1*").replace(/\b(into|guna|times|x|multiply by)\b/g, "*").replace(/\b(plus|jod|add)\b/g, "+").replace(/\b(minus|ghata|less)\b/g, "-").replace(/\b(divide by|divided by|divide|bhag)\b/g, "/").replace(/\b(rupees?|rs)\b\.?/g, " ").replace(/,/g, "").replace(/[^0-9a-z+\-*/().\s]/g, " ").trim();
  if (!normalized || /[a-z]/.test(normalized) || /\d\s+\d/.test(normalized) || !/\d/.test(normalized) || !/[+\-*/]/.test(normalized)) {
    return null;
  }
  try {
    const sanitized = normalized.replace(/\s+/g, "");
    if (!/^[0-9+\-*/().]+$/.test(sanitized)) return null;
    const result = Function(`"use strict"; return (${sanitized})`)();
    if (typeof result === "number" && Number.isFinite(result)) {
      return { expression: sanitized, result: Math.round(result * 100) / 100 };
    }
  } catch {
    return null;
  }
  return null;
}
function parseMathCommand(transcript, context) {
  if (context.mode === "onboarding" || context.mode === "staff_learn") return null;
  const math = evaluateSpokenMath(transcript);
  if (!math || /kilo|kg|gram|g\b|packet|bora|pipe|udhaar|site/i.test(transcript)) return null;
  return {
    intent: "calculate",
    engine: "fallback",
    transcript,
    englishSummary: `${math.expression} = ${math.result}`,
    confidence: 0.94,
    data: { expression: math.expression, calcResult: math.result }
  };
}
var HINDI_ENGLISH_DICT = {
  aata: "Wheat Flour (Atta)",
  atta: "Wheat Flour (Atta)",
  gehu: "Wheat Flour (Atta)",
  chawal: "Rice",
  cheeni: "Sugar",
  sakkar: "Sugar",
  shakar: "Sugar",
  shakkar: "Sugar",
  gud: "Jaggery (Gud)",
  jeera: "Cumin Seeds (Jeera)",
  tel: "Cooking Oil",
  sarso: "Mustard Oil",
  ghee: "Desi Ghee",
  makkhan: "Butter",
  paneer: "Paneer",
  dahi: "Curd (Dahi)",
  daal: "Lentils (Dal)",
  dal: "Lentils (Dal)",
  namak: "Salt",
  haldi: "Turmeric (Haldi)",
  mirch: "Chilli Powder",
  mirchi: "Chilli Powder",
  dhania: "Coriander (Dhania)",
  masala: "Spices (Masala)",
  besan: "Gram Flour (Besan)",
  maida: "Refined Flour (Maida)",
  suji: "Semolina (Suji)",
  poha: "Flattened Rice (Poha)",
  chai: "Tea Powder",
  chaipatti: "Tea Powder",
  "chai patti": "Tea Powder",
  doodh: "Milk",
  dudh: "Milk",
  paani: "Water Bottle",
  anda: "Eggs",
  biskut: "Biscuits",
  sabun: "Bath Soap",
  surf: "Detergent Powder",
  adrak: "Ginger (Adrak)",
  lahsun: "Garlic (Lahsun)",
  pyaaz: "Onion (Pyaaz)",
  aloo: "Potato (Aloo)",
  tamatar: "Tomato (Tamatar)",
  gas: "AC Gas Refill",
  "copper pipe": "Copper Pipe",
  capacitor: "Capacitor",
  switch: "Electrical Switch",
  socket: "Electrical Socket",
  mcb: "MCB Breaker",
  wire: "Electrical Wire",
  taar: "Electrical Wire",
  bulb: "LED Bulb",
  pankha: "Ceiling Fan",
  motor: "Motor",
  compressor: "AC Compressor",
  pipe: "PVC Pipe",
  tap: "Water Tap",
  nal: "Water Tap",
  valve: "Valve"
};
function translateItemName(raw) {
  const lower = raw.trim().toLowerCase();
  for (const [key, eng] of Object.entries(HINDI_ENGLISH_DICT)) {
    if (lower.includes(key)) return eng;
  }
  return raw.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}
function fallbackParse(transcript, context) {
  transcript = normalizeHindiNumbers(transcript);
  const lower = transcript.toLowerCase();
  const controlResult = parseControlCommand(transcript, context);
  if (controlResult) return controlResult;
  if (context.mode === "onboarding") {
    let role = context.role;
    if (/wholesal|distributor|thok/i.test(lower)) role = "wholesaler";
    else if (/electric|plumb|ac|mechanic|field|site|carpenter|contractor|painter/i.test(lower)) role = "field_worker";
    else if (/shop|kirana|dukaan|hardware|chemist|medical|store/i.test(lower)) role = "shopkeeper";
    const staffType = /staff|helper|worker|apprentice|naya|junior/i.test(lower) ? "staff" : "owner";
    let subCategory = "Kirana / Grocery";
    if (role === "field_worker") {
      if (/ac/i.test(lower)) subCategory = "AC / Appliance Mechanic";
      else if (/plumb/i.test(lower)) subCategory = "Plumber";
      else if (/electric/i.test(lower)) subCategory = "Electrician";
      else subCategory = "Site Contractor";
    } else if (role === "wholesaler") {
      subCategory = "FMCG Distributor";
    } else if (/hardware/i.test(lower)) {
      subCategory = "Hardware";
    } else if (/chemist|medical/i.test(lower)) {
      subCategory = "Medical / Chemist";
    }
    const modules = role === "field_worker" ? ["site_materials", "field_invoice", "calculator", "staff_learning"] : ["billing", "calculator", "inventory", "khatabook", "staff_learning"];
    return {
      intent: "onboarding_profile",
      engine: "fallback",
      transcript,
      englishSummary: `Configured workspace for ${role.replace("_", " ")} (${subCategory})`,
      confidence: 0.88,
      data: {
        onboarding: { role, staffType, subCategory, language: context.language, modules }
      }
    };
  }
  const firstName = context.userName ? context.userName.split(" ")[0] : "Partner";
  const isGreeting = /^(hey|hi|hello|namaste|namaskar)\b/i.test(lower.trim()) && lower.trim().split(/\s+/).length <= 5;
  const isBusinessQuery = /\b(udhaar|sale|sales|profit|stock|inventory|baaki|kitna|kitne|batao|how much|price|rate|daam|bhav)\b/i.test(lower) && !/\b(naam|daal do|add kar|bill bana|rupay|rupaye|kaise|how to|log karna|likhna|steps|sikhao|naya staff)\b/i.test(lower) && /\?|kitna|kitne|kitni|kya|batao|check|how|price|rate|daam|bhav/i.test(lower) || /\b(kitne\s+ki\s+hai|kitne\s+ka\s+hai|kya\s+rate\s+hai|price\s+kya\s+hai)\b/i.test(lower);
  if (isGreeting) {
    return {
      intent: "staff_learn",
      engine: "fallback",
      transcript,
      englishSummary: `Namaste ${firstName} ji!`,
      confidence: 0.95,
      data: {
        answer: `Namaste ${firstName} ji! Main ${context.businessName || "aapke business"} ke liye ready hoon. Aap bill banane, udhaar likhne, stock check karne ya hisab ke liye bol sakte hain.`
      }
    };
  }
  if (isBusinessQuery) {
    const khata = context.khata ?? [];
    const inv = context.inventory ?? [];
    const pendingUdhaar = khata.filter((k) => k.type === "udhaar").reduce((s, k) => s + Math.max(0, k.totalAmount - (k.paidAmount ?? 0)), 0);
    const totalSales = khata.filter((k) => k.type === "sale").reduce((s, k) => s + k.totalAmount, 0);
    let answer = `${firstName} ji, ${context.businessName || "aapki dukaan"} mein abhi total sales \u20B9${totalSales} aur pending udhaar \u20B9${pendingUdhaar} hai.`;
    const matchedInv = inv.find(
      (item) => lower.split(/\s+/).some((w) => w.length > 2 && item.name.toLowerCase().includes(w))
    );
    const isExplicitPriceAsk = /\b(price|rate|daam|bhav|kitne\s+ki|kitne\s+ka)\b/i.test(lower) && !/\b(udhaar|baaki|sales|profit)\b/i.test(lower);
    const matchedCat = !matchedInv && isExplicitPriceAsk ? findBestCatalogMatch(lower) : null;
    if (matchedInv) {
      answer = `${firstName} ji, ${matchedInv.name} ka sell price \u20B9${matchedInv.sellPrice}/${matchedInv.unit} hai (Current stock: ${matchedInv.stock} ${matchedInv.unit}).`;
    } else if (matchedCat) {
      answer = `${firstName} ji, ${matchedCat.name} (${matchedCat.packSizeG}g) ka MRP \u20B9${matchedCat.priceInr} hai.`;
    } else if (/udhaar|baaki/i.test(lower)) {
      const topDebtors = khata.filter((k) => k.type === "udhaar" && k.totalAmount - (k.paidAmount ?? 0) > 0).slice(0, 3).map((k) => `${k.customerName}: \u20B9${k.totalAmount - (k.paidAmount ?? 0)}`).join(", ");
      answer = `${firstName} ji, total pending udhaar \u20B9${pendingUdhaar} hai.${topDebtors ? ` Top baaki: ${topDebtors}.` : ""}`;
    }
    return {
      intent: "staff_learn",
      engine: "fallback",
      transcript,
      englishSummary: answer,
      confidence: 0.92,
      data: { answer }
    };
  }
  if (context.mode === "staff_learn" || /kaise|how to|safety|steps|sikhao|naya staff|rule|standard rate/i.test(lower)) {
    const matchingSop = context.sops?.find(
      (s) => !/Live Store Catalog|Low-Stock/i.test(s.title) && lower.split(/\s+/).some((w) => w.length > 3 && (s.title.toLowerCase().includes(w) || s.content.toLowerCase().includes(w)))
    );
    let answer;
    if (matchingSop) {
      answer = `${firstName} ji, ${matchingSop.title}: ${matchingSop.content}`;
    } else if (/udhaar|udhar|baaki|khata|credit/i.test(lower)) {
      answer = localizeMsg(
        context.language,
        `${firstName} ji, Udhaar likhne ke liye: Step 1: Mic button dabayein aur saaman + customer ka naam + "udhaar" bolein (jaise: "2 kilo aata Rameshwar ke udhaar mein daal do"). Step 2: Preview check karke "Confirm & Save" dabayein. Step 3: Jab customer paise wapas karein, toh Khatabook page par "Record" ya "Mark Paid" button se entry clear kar dein.`,
        `${firstName} \u091C\u0940, \u0909\u0927\u093E\u0930 \u0932\u093F\u0916\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F: Step 1: \u092E\u093E\u0907\u0915 \u0926\u092C\u093E\u0915\u0930 \u0938\u093E\u092E\u093E\u0928 + \u0917\u094D\u0930\u093E\u0939\u0915 \u0915\u093E \u0928\u093E\u092E + "\u0909\u0927\u093E\u0930" \u092C\u094B\u0932\u0947\u0902 (\u091C\u0948\u0938\u0947: "2 \u0915\u093F\u0932\u094B \u0906\u091F\u093E \u0930\u093E\u092E\u0947\u0936\u094D\u0935\u0930 \u0915\u0947 \u0909\u0927\u093E\u0930 \u092E\u0947\u0902 \u0921\u093E\u0932 \u0926\u094B")\u0964 Step 2: \u092A\u094D\u0930\u093F\u0935\u094D\u092F\u0942 \u0926\u0947\u0916\u0915\u0930 "Confirm & Save" \u0926\u092C\u093E\u090F\u0902\u0964 Step 3: \u092A\u0948\u0938\u0947 \u092E\u093F\u0932\u0928\u0947 \u092A\u0930 Khatabook \u092A\u0947\u091C \u0938\u0947 "Record" \u092F\u093E "Mark Paid" \u0915\u0930 \u0926\u0947\u0902\u0964`,
        `${firstName} ji, to log Udhaar (credit): Step 1: Tap the mic and speak the items, customer name, and "udhaar" (e.g., "2 kg atta for Rameshwar udhaar"). Step 2: Review the preview and tap "Confirm & Save". Step 3: When they pay later, open Khatabook and click "Record" or "Mark Paid".`
      );
    } else if (/stock|inventory|samaan|add|godown/i.test(lower)) {
      answer = localizeMsg(
        context.language,
        `${firstName} ji, Stock / Inventory mein naya saaman jodne ke liye: Step 1: Mic dabayein aur "stock mein add kar do" bolein (jaise: "50 packet Maggi stock mein add kar do"). Step 2: Agar rate poocha jaye toh selling price batayein aur Confirm karein. Step 3: Stock apne aap Inventory page par update ho jayega.`,
        `${firstName} \u091C\u0940, \u0938\u094D\u091F\u0949\u0915 \u091C\u094B\u0921\u093C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F: \u092E\u093E\u0907\u0915 \u0926\u092C\u093E\u0915\u0930 \u092C\u094B\u0932\u0947\u0902 "50 packet Maggi stock mein add kar do", \u092B\u093F\u0930 Confirm \u0915\u0930\u0947\u0902\u0964`,
        `${firstName} ji, to add stock: Tap the mic and say e.g. "Add 50 packets Maggi to stock", fill sell price if asked, and Confirm.`
      );
    } else if (/wholesaler|order|delivery/i.test(lower)) {
      answer = localizeMsg(
        context.language,
        `${firstName} ji, Wholesaler ko order list bhejne ke liye Order List page par jayein ya mic se bolein: "50 packet maggi, 10 kilo atta wholesaler ko bhejna hai". Confirm karte hi alag log mein list save hogi aur PDF download ho jayega.`,
        `${firstName} \u091C\u0940, \u0939\u094B\u0932\u0938\u0947\u0932\u0930 \u0915\u094B \u0911\u0930\u094D\u0921\u0930 \u0932\u093F\u0938\u094D\u091F \u092D\u0947\u091C\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F Order List \u092A\u0947\u091C \u092A\u0930 \u092C\u094B\u0932\u0947\u0902: "50 packet maggi, 10 kilo atta wholesaler ko bhejna hai", \u092B\u093F\u0930 PDF \u0921\u093E\u0909\u0928\u0932\u094B\u0921 \u0915\u0930\u0947\u0902\u0964`,
        `${firstName} ji, to send a Wholesaler Order List: Open Order List or speak "50 packet maggi, 10 kilo atta for wholesaler", then Confirm & Download List PDF.`
      );
    } else if (context.role === "field_worker") {
      answer = `${firstName} ji \u2014 Step 1: Turn off main power supply before inspection. Step 2: Log required materials by site name. Step 3: Speak parts & service charge at the end to generate the English PDF invoice.`;
    } else {
      answer = localizeMsg(
        context.language,
        `${firstName} ji \u2014 Step 1: Mic button dabayein aur item + quantity Hinglish mein bolein (jaise: "3 packet maggi Sharma ji ke liye"). Step 2: Preview check karke "Confirm & Save" dabayein. Step 3: Payment ke liye Cash ya UPI QR select karein \u2014 bill aur stock dono apne aap update ho jayenge.`,
        `${firstName} \u091C\u0940 \u2014 Step 1: \u092E\u093E\u0907\u0915 \u0926\u092C\u093E\u0915\u0930 \u0906\u0907\u091F\u092E \u0914\u0930 \u092E\u093E\u0924\u094D\u0930\u093E \u092C\u094B\u0932\u0947\u0902\u0964 Step 2: \u092A\u094D\u0930\u093F\u0935\u094D\u092F\u0942 \u0926\u0947\u0916\u0915\u0930 "Confirm & Save" \u0926\u092C\u093E\u090F\u0902\u0964 Step 3: Cash \u092F\u093E UPI QR \u091A\u0941\u0928\u0947\u0902\u0964`,
        `${firstName} ji \u2014 Step 1: Tap the mic and speak items + quantities. Step 2: Confirm & Save the preview. Step 3: Choose Cash or UPI QR to complete payment.`
      );
    }
    return {
      intent: "staff_learn",
      engine: "fallback",
      transcript,
      englishSummary: answer,
      confidence: 0.9,
      data: { answer }
    };
  }
  const mathResult = parseMathCommand(transcript, context);
  if (mathResult) return mathResult;
  const isWholesalerOrder = /\b(wholesaler|distributor|supplier|godown\s*order|delivery\s*list|order\s*list)\b/i.test(lower) && /\b(list|order|deliver|delivery|bhejna|bhejo|mangwana|chahiye|deni|dena|items?)\b/i.test(lower) || /\b(wholesaler\s+ko\s+(?:list|bhejna|bhejo|dena|deni)|delivery\s+list)\b/i.test(lower);
  if (isWholesalerOrder) {
    const cleanedOrder = transcript.replace(/^(?:wholesaler\s*(?:ko|order|delivery)?\s*(?:list|ke\s*liye)?[:\-\s]*)/i, "").replace(/\b(?:wholesaler|distributor|supplier)\s*(?:ko|ke\s*liye)?\s*(?:bhejna\s*hai|bhejo|deni\s*hai|dena\s*hai|deliver\s*karna\s*hai|order\s*list)?/gi, "").replace(/\s+(?=\d+(?:\.\d+)?\s*(?:kilo|kg|gram|gm|g|packet|packets|bora|carton|box|pcs|litre|l)\b)/gi, ", ").trim();
    const orderClauses = cleanedOrder.split(/\s*(?:,|\band\b|\baur\b|&)\s*/i).map((c) => c.trim()).filter(Boolean);
    const orderItems = [];
    for (const clause of orderClauses) {
      const m = clause.match(/(\d+(?:\.\d+)?)\s*(kilo|kg|gram|gm|g|packet|packets|bora|carton|box|pcs|litre|l)?\s+([a-zA-Z0-9\s\-&]+)$/i);
      if (m) {
        const qty = Number(m[1]) || 1;
        const rawUnit = (m[2] || "pcs").toLowerCase();
        const unit = rawUnit === "kilo" ? "kg" : rawUnit === "packets" ? "packet" : rawUnit;
        const rawName = m[3].trim();
        const matchedCat = findBestCatalogMatch(rawName);
        const name = matchedCat ? matchedCat.name : translateItemName(rawName);
        orderItems.push({ name, qty, unit, rate: matchedCat?.priceInr ?? 0, amount: 0 });
      }
    }
    if (orderItems.length > 0) {
      return {
        intent: "wholesaler_order",
        engine: "fallback",
        transcript,
        englishSummary: localizeMsg(
          context.language,
          `Wholesaler delivery list ready (${orderItems.length} items) \u2014 confirm & PDF download karein.`,
          `\u0939\u094B\u0932\u0938\u0947\u0932\u0930 \u0921\u093F\u0932\u0940\u0935\u0930\u0940 \u0932\u093F\u0938\u094D\u091F \u0924\u0948\u092F\u093E\u0930 \u0939\u0948 (${orderItems.length} \u0906\u0907\u091F\u092E) \u2014 \u0915\u0928\u094D\u092B\u0930\u094D\u092E \u0915\u0930\u0947\u0902 \u0914\u0930 PDF \u0921\u093E\u0909\u0928\u0932\u094B\u0921 \u0915\u0930\u0947\u0902\u0964`,
          `Wholesaler delivery list ready (${orderItems.length} items) \u2014 confirm to save & download PDF.`
        ),
        confidence: 0.92,
        data: {
          wholesalerName: "Preferred Wholesaler",
          items: orderItems
        }
      };
    }
  }
  const hasExplicitAddPhrase = /\b(stock|inventory|godown)\b/i.test(lower) || /(?:add\s*kar(?:do|o)?|add\s*kr(?:do)?|jod\s*do|daal\s*do)/i.test(lower) && !/\b(udhaar|khate|bill|for|ke liye|ke naam|rupay|rupaye|rs)\b/i.test(lower);
  if (hasExplicitAddPhrase && !/\b(udhaar|bill|site|naam\s+pe|for|ke liye)\b/i.test(lower)) {
    const match = transcript.match(/(\d+)\s*(packet|kg|kilo|pcs|piece|bora|carton|box)?\s+([a-zA-Z0-9&\s]+?)(?:\s+(?:stock|inventory|add|mein|me|at|₹|rs)|$)/i);
    const priceMatch = transcript.match(/(?:price|rate|rs\.?|₹|rupaye?)\s*(\d+)|(\d+)\s*(?:rupaye?|rs|₹)\s*(?:each|per|price|rate)?/i);
    const parsedPrice = priceMatch ? Number(priceMatch[1] || priceMatch[2]) : 0;
    const rawName = match?.[3]?.trim() || "";
    const isGenericPhrase = !rawName || /^(product|item|ek product|ek item|new product|new item|general item)$/i.test(rawName);
    if (isGenericPhrase || !match) {
      const promptQuestion2 = localizeMsg(
        context.language,
        `${firstName} ji, kaunsa product add karna hai? Uska naam, quantity aur sell price bataiye \u2014 ya neeche form mein bhar dijiye.`,
        `${firstName} \u091C\u0940, \u0915\u094C\u0928-\u0938\u093E \u092A\u094D\u0930\u094B\u0921\u0915\u094D\u091F \u091C\u094B\u0921\u093C\u0928\u093E \u0939\u0948? \u0909\u0938\u0915\u093E \u0928\u093E\u092E, \u092E\u093E\u0924\u094D\u0930\u093E \u0914\u0930 \u0915\u0940\u092E\u0924 \u092C\u0924\u093E\u0907\u090F \u2014 \u092F\u093E \u0928\u0940\u091A\u0947 \u092B\u0949\u0930\u094D\u092E \u092E\u0947\u0902 \u092D\u0930 \u0926\u0940\u091C\u093F\u090F\u0964`,
        `${firstName} ji, which product would you like to add? Tell me the name, quantity, and sell price \u2014 or fill them in below.`
      );
      return {
        intent: "inventory_add",
        engine: "fallback",
        transcript,
        englishSummary: promptQuestion2,
        confidence: 0.92,
        data: {
          needsMoreInfo: true,
          missingFields: ["name", "qty", "sellPrice"],
          promptQuestion: promptQuestion2,
          inventoryItem: { name: "", qty: 1, unit: "pcs", sellPrice: 0 }
        }
      };
    }
    const qty = Number(match[1]);
    const unit = match[2] || "pcs";
    const name = translateItemName(rawName);
    const catalogHit = findBestCatalogMatch(rawName);
    const sellPrice = parsedPrice || catalogHit?.priceInr || 0;
    if (sellPrice <= 0) {
      const promptQuestion2 = localizeMsg(
        context.language,
        `${firstName} ji, ${qty} ${unit} ${name} ka sell price (\u20B9) kitna rakhna hai?`,
        `${firstName} \u091C\u0940, ${qty} ${unit} ${name} \u0915\u0940 \u092C\u093F\u0915\u094D\u0930\u0940 \u0915\u0940\u092E\u0924 (\u20B9) \u0915\u093F\u0924\u0928\u0940 \u0930\u0916\u0928\u0940 \u0939\u0948?`,
        `${firstName} ji, what sell price (\u20B9) should I set for ${qty} ${unit} of ${name}?`
      );
      return {
        intent: "inventory_add",
        engine: "fallback",
        transcript,
        englishSummary: promptQuestion2,
        confidence: 0.9,
        data: {
          needsMoreInfo: true,
          missingFields: ["sellPrice"],
          promptQuestion: promptQuestion2,
          inventoryItem: { name, qty, unit, sellPrice: 0 }
        }
      };
    }
    return {
      intent: "inventory_add",
      engine: "fallback",
      transcript,
      englishSummary: localizeMsg(
        context.language,
        `${qty} ${unit} ${name} (\u20B9${sellPrice}/${unit}) inventory mein add kar raha hoon`,
        `${qty} ${unit} ${name} (\u20B9${sellPrice}/${unit}) \u0907\u0928\u094D\u0935\u0947\u0902\u091F\u0930\u0940 \u092E\u0947\u0902 \u091C\u094B\u0921\u093C \u0930\u0939\u093E \u0939\u0942\u0901`,
        `Add ${qty} ${unit} of ${name} (\u20B9${sellPrice}/${unit}) to inventory`
      ),
      confidence: 0.9,
      data: { inventoryItem: { name, qty, unit, sellPrice } }
    };
  }
  if (context.role === "field_worker" && (/site|mangwana|chahiye|order|needed|kal/i.test(lower) && !/invoice|bill|charge|service|mr\.?\s/i.test(lower))) {
    const siteMatch = transcript.match(/([a-zA-Z]+)\s+site/i);
    const siteName = siteMatch ? `${siteMatch[1]} Site` : "Main Site";
    const itemMatches = [...transcript.matchAll(/(\d+)\s+([a-zA-Z\s]+?)(?=,|aur|and|kal|mangwana|chahiye|$)/gi)];
    const items2 = itemMatches.length > 0 ? itemMatches.map((m) => ({
      name: translateItemName(m[2]),
      qty: Number(m[1]),
      unit: "pcs",
      rate: 0,
      amount: 0
    })) : [{ name: "Site Material", qty: 1, unit: "pcs", rate: 0, amount: 0 }];
    return {
      intent: "site_material",
      engine: "fallback",
      transcript,
      englishSummary: `Log ${items2.length} material(s) for ${siteName}`,
      confidence: 0.89,
      data: {
        siteName,
        items: items2,
        materialStatus: /mangwana|order/i.test(lower) ? "to_order" : "needed",
        dueDate: /kal|tomorrow/i.test(lower) ? "Tomorrow" : void 0
      }
    };
  }
  if (context.role === "field_worker" && !/\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(lower)) {
    const custMatch = transcript.match(/(?:mr\.?|mrs\.?|shri)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:ke ghar|site|ka|ki)/i);
    const customerName2 = custMatch ? custMatch[1] : "Walk-in Customer";
    const bodyForItems = transcript.replace(/^.*?\b(?:ke ghar|site)\b\s*/i, "");
    const numberParts = [...bodyForItems.matchAll(/([a-zA-Z0-9\s/-]+?)\s+(\d{2,6})\b/gi)];
    let laborCharge = 0;
    const items2 = [];
    for (const part of numberParts) {
      let label = part[1].replace(/.*?(ke ghar|and|aur|,)/i, "").trim();
      let qty = 1;
      const qtyPrefix = label.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
      if (qtyPrefix) {
        qty = Number(qtyPrefix[1]);
        label = qtyPrefix[2].trim();
      }
      const amt = Number(part[2]);
      if (/service|labour|labor|majdoori|visit/i.test(label)) {
        laborCharge += amt;
      } else if (label.length > 1) {
        const rate = Math.round(amt / qty * 100) / 100;
        items2.push({ name: translateItemName(label), qty, unit: "job", rate, amount: amt });
      }
    }
    const itemsTotal = items2.reduce((sum, i) => sum + i.amount, 0);
    const totalAmount = itemsTotal + laborCharge;
    if (totalAmount > 0) {
      return {
        intent: "field_invoice",
        engine: "fallback",
        transcript,
        englishSummary: `English PDF Invoice for ${customerName2} (Total \u20B9${totalAmount})`,
        confidence: 0.9,
        data: {
          customerName: customerName2,
          siteName: `${customerName2} Residence`,
          items: items2,
          laborCharge,
          totalAmount
        }
      };
    }
  }
  const normalizedTranscript = transcript.replace(/\baue\b/gi, "aur").replace(/₹/g, " rupay ").replace(/\s+/g, " ").trim();
  const normLower = normalizedTranscript.toLowerCase();
  const NON_CUSTOMER_WORDS = /^(maggi|maggie|atta|aata|jeera|chawal|rice|cheeni|sugar|shakkar|dal|daal|namak|salt|haldi|mirch|besan|maida|suji|poha|oil|tel|milk|doodh|bread|butter|biscuit|biscuits|packet|packets|kilo|kg|gram|gm|g|pcs|litre|l|bottle|bora|carton|box|item|items|samaan|bill|udhaar|udhar|khata|khate|rupaye|rupees|rupay|rupee|rs|inr|ka|ki|ke|aur|and|for|to|of|mein|me|par|pe)$/i;
  const custSuffixMatch = normalizedTranscript.match(
    /([A-Za-z]+(?:\s+[A-Za-z]+){0,3})\s+(?:ke\s+liye|ke\s+naam(?:\s+pe)?|ke\s+udhaar|ke\s+udhar|ke\s+khate|ka\s+bill|ke\s+bill|ka\s+udhaar|ka\s+khata|ki\s+parchi)/i
  );
  const custPrefixMatch = normalizedTranscript.match(
    /\b(?:for|to|under|customer)\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,3})\s*$/i
  );
  const cleanCustomerPhrase = (phrase) => {
    if (!phrase) return void 0;
    const words = phrase.trim().split(/\s+/);
    while (words.length > 0 && NON_CUSTOMER_WORDS.test(words[0])) {
      words.shift();
    }
    if (!words.length) return void 0;
    const joined = words.join(" ");
    if (NON_CUSTOMER_WORDS.test(joined.replace(/\s+ji$/i, ""))) return void 0;
    return joined;
  };
  const validSuffixCust = cleanCustomerPhrase(custSuffixMatch?.[1]);
  const validPrefixCust = cleanCustomerPhrase(custPrefixMatch?.[1]);
  const rawCust = validSuffixCust || validPrefixCust;
  const customerName = rawCust ? rawCust.split(/\s+/).map((w) => w.toLowerCase() === "ji" ? "ji" : w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : /\b(udhaar|udhar|khate|credit|baaki|baki)\b/i.test(normLower) ? "Regular Customer" : void 0;
  const isUdhaar = /\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(normLower);
  let itemsSection = normalizedTranscript.replace(/^(?:(?:mr\.?|mrs\.?|shri)\s+)?[A-Za-z]+(?:\s+[A-Za-z]+)?\s+(?:ke\s+ghar|ki\s+dukaan|ke\s+yahan)\s+/i, "");
  if (validSuffixCust) {
    const escapedCust = validSuffixCust.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    itemsSection = itemsSection.replace(
      new RegExp(`,?\\s*${escapedCust}\\s+(?:ke\\s+liye|ke\\s+naam(?:\\s+pe)?|ke\\s+udhaar|ke\\s+udhar|ke\\s+khate|ka\\s+bill|ke\\s+bill|ka\\s+udhaar|ka\\s+khata|ki\\s+parchi).*$`, "i"),
      ""
    );
  }
  if (validPrefixCust) {
    itemsSection = itemsSection.replace(/,?\s*\b(?:for|to|under|customer)\s+[A-Za-z]+(?:\s+ji)?\s*$/i, "");
  }
  itemsSection = itemsSection.replace(/\s+(?:ke|ka|ki)?\s*(?:udhaar|udhar|khate|khata|credit|baaki|baki)\b.*$/i, "").replace(/\s+(?=\d+(?:\.\d+)?\s*(?:kilo|kg|gram|gm|g|packet|packets|bora|pcs|litre|l)\b)/gi, ", ").trim();
  const clauses = itemsSection.split(/\s*(?:,|\band\b|\baur\b|&)\s*/i).map((c) => c.replace(/\s+(?:ki|ka|ke)\s*$/i, "").trim()).filter(Boolean);
  const LOOSE_ITEM_WORDS = /\b(jeera|aata|atta|chawal|rice|cheeni|sugar|dal|daal|namak|salt|haldi|mirch|besan|maida|suji|poha|oil|tel)\b/i;
  const items = [];
  for (const clause of clauses) {
    const priceFirst = clause.match(
      /^(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?\s*(?:ka|ki|ke)\s+([a-zA-Z0-9&\s]{2,35})$/i
    );
    const itemBeforeUnit = clause.match(
      /^(\d+(?:\.\d+)?)\s+([a-zA-Z0-9&\s]{2,30}?)\s+(?:ke|ka|ki)?\s*(packet|packets|pcs|piece|pieces|kilo|kg|bora|box|bottles?)(?:\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?)?$/i
    );
    const qtyFirst = clause.match(
      /^(\d+(?:\.\d+)?)\s*(kilo|kg|gram|gm|g|packet|packets|bora|pcs|litre|l|plate|plates|cup|cups|job|jobs)?\s*([a-zA-Z&\s/-]{2,35}?)(?:\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?)?$/i
    );
    const nameAndPrice = clause.match(
      /^([a-zA-Z][a-zA-Z0-9&\s/-]{1,38}?)\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?$/i
    );
    let qty = 1;
    let unit = "pcs";
    let rawName = "";
    let explicitPrice = null;
    if (priceFirst) {
      explicitPrice = Number(priceFirst[1]);
      rawName = priceFirst[2].trim();
    } else if (itemBeforeUnit) {
      qty = Number(itemBeforeUnit[1]);
      rawName = itemBeforeUnit[2].trim();
      unit = itemBeforeUnit[3] || "pcs";
      if (itemBeforeUnit[4]) explicitPrice = Number(itemBeforeUnit[4]);
    } else if (qtyFirst) {
      qty = Number(qtyFirst[1]);
      unit = qtyFirst[2] || "pcs";
      rawName = qtyFirst[3].trim();
      if (qtyFirst[4]) explicitPrice = Number(qtyFirst[4]);
    } else if (nameAndPrice) {
      qty = 1;
      unit = "pcs";
      rawName = nameAndPrice[1].trim();
      explicitPrice = Number(nameAndPrice[2]);
    } else {
      continue;
    }
    if (!rawName || /^(udhaar|khate|mein|rupaye?|rs|plus|into)$/i.test(rawName)) continue;
    const isLoose = LOOSE_ITEM_WORDS.test(rawName) || /^(kg|kilo|gram|gm|g)$/i.test(unit);
    const invHit = (context.inventory ?? []).find(
      (inv) => inv.name.toLowerCase().includes(rawName.toLowerCase())
    );
    const catalogHit = !isLoose && !invHit ? findBestCatalogMatch(rawName) : null;
    const unitRate = explicitPrice !== null ? Math.round(explicitPrice / qty * 100) / 100 : invHit ? invHit.sellPrice : catalogHit ? catalogHit.priceInr : 0;
    const explicitAmount = explicitPrice !== null ? explicitPrice : Math.round(unitRate * qty * 100) / 100;
    const gstPercent = 0;
    const gstAmount = 0;
    items.push({
      name: invHit ? invHit.name : catalogHit ? catalogHit.name : translateItemName(rawName),
      qty,
      unit,
      rate: unitRate,
      amount: explicitAmount,
      gstPercent,
      gstAmount,
      brand: catalogHit?.brand,
      category: isLoose ? "Loose Kirana Item" : catalogHit?.category
    });
  }
  const fallbackTotal = Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100;
  const unpriced = items.filter((i) => i.amount <= 0);
  const needsPrice = items.length === 0 || unpriced.length > 0 || fallbackTotal <= 0;
  const tradeSample = getVoiceExamplesForTrade(context.role, context.subCategory)[0] || "2 kilo aata 80 rupaye";
  const promptQuestion = needsPrice ? unpriced.length > 0 ? `${unpriced.map((u) => u.name).join(", ")} ka rate/price kitna hai? Neeche price daalkar Confirm karein.` : `Item aur uska rate/price batayein (jaise: "${tradeSample}").` : void 0;
  return {
    intent: isUdhaar ? "udhaar" : "bill",
    engine: "fallback",
    transcript,
    englishSummary: needsPrice ? promptQuestion : `${isUdhaar ? "Udhaar" : "Bill"} of \u20B9${fallbackTotal}${customerName ? ` for ${customerName}` : ""}`,
    confidence: needsPrice ? 0.65 : 0.92,
    data: {
      items,
      customerName,
      isUdhaar,
      totalAmount: fallbackTotal,
      needsMoreInfo: needsPrice,
      promptQuestion
    }
  };
}

// server/index.ts
try {
  process.loadEnvFile?.();
} catch {
}
var execFileAsync = promisify(execFile);
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  const raw = Array.isArray(fwd) ? fwd[0] : typeof fwd === "string" ? fwd.split(",")[0] : req.headers["x-real-ip"] || req.ip || req.socket.remoteAddress || "unknown";
  return raw.trim().replace(/^::ffff:/, "") || "unknown";
}
function getAppUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL;
  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.startsWith("http")) return origin;
  const host = req.headers.host;
  if (typeof host === "string" && host) {
    const proto = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }
  return "https://vaani-flow-theta.vercel.app";
}
function recordIpSession(req, db, user, token) {
  const ipAddress = getClientIp(req);
  if (!ipAddress || ipAddress === "unknown") return;
  db.ipSessions[ipAddress] = {
    ipAddress,
    userId: user.id,
    token,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function findBusinessOwner(db, businessName) {
  const clean = businessName.trim().toLowerCase();
  if (!clean) return void 0;
  return db.users.find(
    (u) => u.staffType === "owner" && u.businessName.trim().toLowerCase() === clean
  );
}
function getEffectiveBusinessOwnerId(db, user) {
  if (user.staffType !== "staff") return user.id;
  if (user.ownerId && db.users.some((u) => u.id === user.ownerId)) {
    return user.ownerId;
  }
  const matched = findBusinessOwner(db, user.businessName);
  if (matched) {
    user.ownerId = matched.id;
    return matched.id;
  }
  return user.id;
}
function buildPersonalizedSops(db, owner) {
  const ownerInv = db.inventory.filter((i) => i.userId === owner.id);
  const lowStock = ownerInv.filter((i) => i.stock <= i.lowStockThreshold);
  const priceGuide = ownerInv.length > 0 ? ownerInv.slice(0, 8).map((i) => `${i.name}: \u20B9${i.sellPrice}/${i.unit} (${i.stock} ${i.unit} in stock)`).join(" \u2022 ") : "Owner has not added inventory items yet.";
  const autoSops = [
    {
      id: `auto-sop-catalog-${owner.id}`,
      userId: owner.id,
      title: `${owner.businessName} \u2014 Live Store Catalog & Selling Prices`,
      category: "AI Personalized Training",
      content: `Trade: ${owner.subCategory} | Preferred Voice Language: ${owner.language}. Current selling rates: ${priceGuide}`,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    },
    {
      id: `auto-sop-stock-${owner.id}`,
      userId: owner.id,
      title: `${owner.businessName} \u2014 Low-Stock & Restock Watch`,
      category: "AI Stock Alert",
      content: lowStock.length > 0 ? `Low stock items to inform ${owner.name}: ${lowStock.map((i) => `${i.name} (${i.stock} ${i.unit} left)`).join(", ")}.` : `All ${ownerInv.length} tracked items at ${owner.businessName} have healthy stock levels.`,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  ];
  const savedSops = db.sops.filter((s) => s.userId === owner.id);
  return [...savedSops, ...autoSops];
}
function createApp() {
  const app2 = express();
  app2.set("trust proxy", true);
  app2.use(express.json({ limit: "10mb" }));
  app2.use("/api", async (_req, _res, next) => {
    await ensureDbHydrated();
    next();
  });
  function getAuthUser(req) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return null;
    const db = loadDb();
    const userId = db.sessions[token];
    if (userId) {
      const found = db.users.find((u) => u.id === userId);
      if (found) return found;
    }
    const tokenUser = verifySessionToken(token);
    if (!tokenUser) return null;
    let existing = db.users.find((u) => u.id === tokenUser.id);
    if (!existing) {
      existing = {
        ...tokenUser,
        passwordHash: hashPassword(crypto3.randomUUID())
      };
      db.users.push(existing);
    }
    db.sessions[token] = existing.id;
    return existing;
  }
  function requireAuth(req, res, next) {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    req.user = user;
    next();
  }
  app2.get("/api/health", async (_req, res) => {
    const ollama = await getOllamaStatus();
    res.json({ ok: true, ollama, supabase: isSupabaseEnabled() });
  });
  app2.get("/api/ollama/status", async (_req, res) => {
    const ollama = await getOllamaStatus();
    res.json(ollama);
  });
  app2.post("/api/auth/register", (req, res) => {
    const { name, phone, email, password, businessName, staffType, upiId, bankAccount, ifscCode } = req.body;
    if (!phone && !email || !password || password.length < 4) {
      res.status(400).json({ error: "Provide phone or email, and a password (min 4 chars)." });
      return;
    }
    const db = loadDb();
    const exists = db.users.find(
      (u) => phone && u.phone === phone || email && u.email?.toLowerCase() === email.toLowerCase()
    );
    if (exists) {
      res.status(409).json({ error: "Account already exists with this phone or email." });
      return;
    }
    const cleanBiz = businessName?.trim() || "My Vaani Business";
    const matchedOwner = staffType === "staff" ? findBusinessOwner(db, cleanBiz) : void 0;
    const newUser = {
      id: `usr-${crypto3.randomUUID().slice(0, 8)}`,
      name: name?.trim() || "Business Owner",
      phone: phone?.trim() || void 0,
      email: email?.trim() || void 0,
      passwordHash: hashPassword(password),
      businessName: matchedOwner?.businessName || cleanBiz,
      role: matchedOwner?.role || "shopkeeper",
      staffType: staffType === "staff" ? "staff" : "owner",
      ownerId: matchedOwner?.id,
      subCategory: matchedOwner?.subCategory || "Kirana / Grocery",
      modules: matchedOwner?.modules || TRADE_PRESETS.shopkeeper.defaultModules,
      language: matchedOwner?.language || "Hinglish",
      upiId: matchedOwner?.upiId || upiId?.trim() || void 0,
      bankAccount: matchedOwner?.bankAccount || bankAccount?.trim() || void 0,
      ifscCode: matchedOwner?.ifscCode || ifscCode?.trim().toUpperCase() || void 0,
      onboarded: Boolean(matchedOwner),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.users.push(newUser);
    const token = signSessionToken(newUser);
    db.sessions[token] = newUser.id;
    recordIpSession(req, db, newUser, token);
    saveDb();
    if (newUser.email) {
      void sendWelcomeEmail({
        to: newUser.email,
        name: newUser.name,
        businessName: newUser.businessName,
        appUrl: getAppUrl(req)
      });
    }
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });
  app2.post("/api/auth/login", (req, res) => {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      res.status(400).json({ error: "Phone/Email and password are required." });
      return;
    }
    const db = loadDb();
    const clean = identifier.trim().toLowerCase();
    const user = db.users.find(
      (u) => u.phone === identifier.trim() || u.email?.toLowerCase() === clean
    );
    if (!user || user.passwordHash !== hashPassword(password)) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.post("/api/auth/otp/send", async (req, res) => {
    const { phone } = req.body || {};
    if (!phone || !phone.trim()) {
      res.status(400).json({ error: "Mobile number is required." });
      return;
    }
    const result = await sendSmsOtp(phone);
    if (!result.ok) {
      res.status(400).json({ error: result.error || "Could not send OTP." });
      return;
    }
    res.json({
      ok: true,
      otpToken: result.otpToken,
      phone: result.phone,
      delivery: result.delivery,
      ...result.devOtp ? { devOtp: result.devOtp } : {}
    });
  });
  app2.post("/api/auth/otp/verify", (req, res) => {
    const { phone, code, otpToken, name, businessName, staffType } = req.body || {};
    if (!phone || !code || !otpToken) {
      res.status(400).json({ error: "Phone, OTP code, and verification token are required." });
      return;
    }
    if (!verifyOtpChallenge(otpToken, phone, code)) {
      res.status(401).json({ error: "Invalid or expired OTP code." });
      return;
    }
    const db = loadDb();
    const tenDigits = extractLocalTenDigits(phone);
    let user = db.users.find((u) => u.phone && extractLocalTenDigits(u.phone) === tenDigits);
    if (!user) {
      const cleanBiz = businessName?.trim() || "My Vaani Business";
      const matchedOwner = staffType === "staff" ? findBusinessOwner(db, cleanBiz) : void 0;
      user = {
        id: `usr-${crypto3.randomUUID().slice(0, 8)}`,
        name: name?.trim() || `User ${tenDigits.slice(-4)}`,
        phone: tenDigits,
        passwordHash: hashPassword(crypto3.randomUUID()),
        businessName: matchedOwner?.businessName || cleanBiz,
        role: matchedOwner?.role || "shopkeeper",
        staffType: staffType === "staff" ? "staff" : "owner",
        ownerId: matchedOwner?.id,
        subCategory: matchedOwner?.subCategory || "Kirana / Grocery",
        modules: matchedOwner?.modules || TRADE_PRESETS.shopkeeper.defaultModules,
        language: matchedOwner?.language || "Hinglish",
        onboarded: Boolean(matchedOwner),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.users.push(user);
    }
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.get("/api/auth/google/config", (_req, res) => {
    res.json({
      clientId: process.env.GOOGLE_CLIENT_ID || "601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com"
    });
  });
  app2.post("/api/auth/google", async (req, res) => {
    const { credential, accessToken } = req.body;
    if (!credential && !accessToken) {
      res.status(400).json({ error: "Google credential or accessToken is required." });
      return;
    }
    try {
      let email;
      let name;
      if (credential) {
        const verifyRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
        );
        if (!verifyRes.ok) {
          res.status(401).json({ error: "Invalid Google token." });
          return;
        }
        const payload2 = await verifyRes.json();
        const allowedClientIds = new Set(
          [
            process.env.GOOGLE_CLIENT_ID,
            process.env.VITE_GOOGLE_CLIENT_ID,
            "601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com",
            "601818746857-dh3skj3lmbnpn6hpmu6dg40r9hnpodh0.apps.googleusercontent.com"
          ].filter((id) => Boolean(id && !id.startsWith("your-google-client-id")))
        );
        if (!payload2.aud || !allowedClientIds.has(payload2.aud) || !payload2.email) {
          res.status(401).json({ error: "Google token audience mismatch." });
          return;
        }
        email = payload2.email;
        name = payload2.name;
      } else if (accessToken) {
        const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (!infoRes.ok) {
          res.status(401).json({ error: "Invalid Google access token." });
          return;
        }
        const info = await infoRes.json();
        if (!info.email) {
          res.status(401).json({ error: "Google account email not found." });
          return;
        }
        email = info.email;
        name = info.name;
      }
      if (!email) {
        res.status(401).json({ error: "Google email missing." });
        return;
      }
      const payload = { email, name };
      const db = loadDb();
      let user = db.users.find((u) => u.email?.toLowerCase() === payload.email.toLowerCase());
      const isNewUser = !user;
      if (!user) {
        user = {
          id: `usr-${crypto3.randomUUID().slice(0, 8)}`,
          name: payload.name || payload.email.split("@")[0],
          email: payload.email,
          passwordHash: hashPassword(crypto3.randomUUID()),
          businessName: `${payload.name || "My"} Business`,
          role: "shopkeeper",
          staffType: "owner",
          subCategory: "Kirana / Grocery",
          modules: TRADE_PRESETS.shopkeeper.defaultModules,
          language: "Hinglish",
          onboarded: false,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        db.users.push(user);
      }
      const token = signSessionToken(user);
      db.sessions[token] = user.id;
      recordIpSession(req, db, user, token);
      saveDb();
      if (isNewUser && user.email) {
        void sendWelcomeEmail({
          to: user.email,
          name: user.name,
          businessName: user.businessName,
          appUrl: getAppUrl(req)
        });
      }
      res.json({ token, user: sanitizeUser(user) });
    } catch {
      res.status(500).json({ error: "Failed to verify Google login." });
    }
  });
  app2.post("/api/auth/demo", (req, res) => {
    const { role } = req.body || {};
    const db = loadDb();
    const targetId = role === "field_worker" ? "demo-field-1" : "demo-shop-1";
    const user = db.users.find((u) => u.id === targetId) ?? db.users[0];
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.get("/api/auth/auto-login", async (req, res) => {
    const ip = getClientIp(req);
    if (!ip || ip === "unknown") {
      res.json({ authenticated: false });
      return;
    }
    const db = loadDb();
    let ipSession = db.ipSessions[ip];
    if (!ipSession) {
      const remote = await getIpSessionFromSupabase(ip);
      if (remote) {
        ipSession = remote;
        db.ipSessions[ip] = remote;
      }
    }
    if (!ipSession) {
      res.json({ authenticated: false });
      return;
    }
    const user = db.users.find((u) => u.id === ipSession.userId);
    if (!user) {
      res.json({ authenticated: false });
      return;
    }
    const freshToken = signSessionToken(user);
    db.sessions[freshToken] = user.id;
    recordIpSession(req, db, user, freshToken);
    saveDb();
    res.json({ authenticated: true, token: freshToken, user: sanitizeUser(user) });
  });
  app2.post("/api/auth/logout", (req, res) => {
    const ip = getClientIp(req);
    const db = loadDb();
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (token) delete db.sessions[token];
    if (ip && db.ipSessions[ip]) {
      delete db.ipSessions[ip];
      void deleteIpSessionInSupabase(ip);
    }
    saveDb();
    res.json({ ok: true });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    const user = req.user;
    if (user.staffType === "staff") {
      const db = loadDb();
      const ownerId = getEffectiveBusinessOwnerId(db, user);
      const owner = db.users.find((u) => u.id === ownerId);
      if (owner) {
        user.upiId = owner.upiId;
        user.bankAccount = owner.bankAccount;
        user.ifscCode = owner.ifscCode;
      }
    }
    res.json({ user: sanitizeUser(user) });
  });
  app2.post("/api/onboarding", requireAuth, (req, res) => {
    const user = req.user;
    const { role, staffType, subCategory, modules, language, businessName, upiId, bankAccount, ifscCode, avatarUrl, discoverable } = req.body;
    if (role) user.role = role;
    if (staffType) user.staffType = staffType;
    if (subCategory) user.subCategory = subCategory;
    if (modules && modules.length > 0) user.modules = modules;
    if (language) user.language = language;
    if (businessName) user.businessName = businessName;
    if (upiId !== void 0) user.upiId = upiId.trim() || void 0;
    if (bankAccount !== void 0) user.bankAccount = bankAccount.trim() || void 0;
    if (ifscCode !== void 0) user.ifscCode = ifscCode.trim().toUpperCase() || void 0;
    if (avatarUrl !== void 0) user.avatarUrl = avatarUrl.trim() || void 0;
    if (typeof discoverable === "boolean") user.discoverable = discoverable;
    const db = loadDb();
    if (user.staffType === "staff") {
      const matchedOwner = findBusinessOwner(db, user.businessName);
      if (matchedOwner) {
        user.ownerId = matchedOwner.id;
        user.businessName = matchedOwner.businessName;
        user.role = matchedOwner.role;
        user.subCategory = matchedOwner.subCategory;
        user.modules = matchedOwner.modules;
      }
    }
    user.onboarded = true;
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.put("/api/settings", requireAuth, (req, res) => {
    const user = req.user;
    const { role, staffType, subCategory, modules, language, businessName, name, phone, email, upiId, bankAccount, ifscCode } = req.body;
    if (role) user.role = role;
    if (staffType) user.staffType = staffType;
    if (subCategory) user.subCategory = subCategory;
    if (modules) user.modules = modules;
    if (language) user.language = language;
    if (businessName) user.businessName = businessName;
    if (name) user.name = name;
    if (phone !== void 0) user.phone = phone.trim() || void 0;
    if (email !== void 0) user.email = email.trim() || void 0;
    if (upiId !== void 0) user.upiId = upiId.trim() || void 0;
    if (bankAccount !== void 0) user.bankAccount = bankAccount.trim() || void 0;
    if (ifscCode !== void 0) user.ifscCode = ifscCode.trim().toUpperCase() || void 0;
    const db = loadDb();
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.post("/api/voice/parse", requireAuth, async (req, res) => {
    const user = req.user;
    const { transcript, mode, language, role, subCategory } = req.body;
    if (!transcript || !transcript.trim()) {
      res.status(400).json({ error: "Transcript is required." });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const owner = db.users.find((u) => u.id === ownerId) || user;
    const isStaff = user.staffType === "staff";
    const userSops = buildPersonalizedSops(db, owner);
    const userInventory = db.inventory.filter((i) => i.userId === ownerId).map((i) => isStaff ? { ...i, costPrice: 0 } : i);
    const userKhata = db.khata.filter((k) => k.userId === ownerId).map((k) => isStaff ? { ...k, profitAmount: 0 } : k);
    const result = await parseVoiceCommand(transcript, {
      role: role || owner.role,
      staffType: user.staffType,
      subCategory: subCategory || owner.subCategory,
      language: language || user.language,
      mode: mode ?? "workspace",
      sops: userSops,
      userName: user.name,
      businessName: owner.businessName,
      inventory: userInventory,
      khata: userKhata
    });
    res.json(result);
  });
  app2.post("/api/voice/execute", requireAuth, (req, res) => {
    const user = req.user;
    const parsed = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const today = todayISO();
    if (parsed.intent === "bill" || parsed.intent === "udhaar") {
      const items = parsed.data.items ?? [];
      const computedTotal = parsed.data.totalAmount ?? items.reduce((s, i) => s + i.amount, 0);
      if (items.length === 0 || computedTotal <= 0) {
        res.status(400).json({ error: "Cannot save a \u20B90 bill. Please provide item name and price." });
        return;
      }
      let totalProfit = 0;
      for (const item of items) {
        const inv = db.inventory.find(
          (i) => i.userId === ownerId && i.name.toLowerCase().includes(item.name.toLowerCase().split(" ")[0])
        );
        if (inv) {
          inv.stock = Math.max(0, Math.round((inv.stock - item.qty) * 100) / 100);
          inv.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          const itemCost = inv.costPrice * item.qty;
          item.costAmount = itemCost;
          totalProfit += item.amount - itemCost;
        } else {
          totalProfit += Math.round(item.amount * 0.15 * 100) / 100;
        }
      }
      const gstTotal = Math.round(
        items.reduce((s, i) => s + (i.gstAmount ?? 0), 0) * 100
      ) / 100;
      const hasExplicitUdhaar = /\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(parsed.transcript || "");
      const isUdhaar = hasExplicitUdhaar && (parsed.intent === "udhaar" || Boolean(parsed.data.isUdhaar));
      const entry = {
        id: `kh-${crypto3.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        type: isUdhaar ? "udhaar" : "sale",
        customerName: parsed.data.customerName || (parsed.intent === "udhaar" ? "Credit Customer" : "Walk-in"),
        description: parsed.englishSummary,
        items,
        totalAmount: parsed.data.totalAmount ?? items.reduce((s, i) => s + i.amount, 0),
        paidAmount: 0,
        paymentMethod: isUdhaar ? "udhaar" : "pending",
        gstTotal,
        profitAmount: Math.round(totalProfit * 100) / 100,
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.khata.unshift(entry);
      saveDb();
      const safeEntry = user.staffType === "staff" ? { ...entry, profitAmount: 0 } : entry;
      res.json({ executed: true, khataEntry: safeEntry });
      return;
    }
    if (parsed.intent === "inventory_add" && parsed.data.inventoryItem) {
      const incoming = parsed.data.inventoryItem;
      const existing = db.inventory.find(
        (i) => i.userId === ownerId && i.name.toLowerCase() === incoming.name.toLowerCase()
      );
      if (existing) {
        existing.stock += incoming.qty;
        existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        saveDb();
        res.json({ executed: true, inventoryItem: existing });
        return;
      }
      const created = {
        id: `inv-${crypto3.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        name: incoming.name,
        stock: incoming.qty,
        unit: incoming.unit || "pcs",
        costPrice: Math.round((incoming.sellPrice ?? 50) * 0.8),
        sellPrice: incoming.sellPrice ?? 50,
        lowStockThreshold: 10,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.inventory.unshift(created);
      saveDb();
      res.json({ executed: true, inventoryItem: created });
      return;
    }
    if (parsed.intent === "site_material") {
      const siteName = parsed.data.siteName || "Main Site";
      const items = parsed.data.items ?? [];
      const created = items.map((item) => ({
        id: `sm-${crypto3.randomUUID().slice(0, 8)}`,
        userId: user.id,
        siteName,
        itemName: item.name,
        qty: item.qty || 1,
        unit: item.unit || "pcs",
        status: parsed.data.materialStatus || "needed",
        dueDate: parsed.data.dueDate,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }));
      db.siteMaterials.unshift(...created);
      saveDb();
      res.json({ executed: true, siteMaterials: created });
      return;
    }
    if (parsed.intent === "field_invoice") {
      const invoice = {
        id: `fv-${crypto3.randomUUID().slice(0, 8)}`,
        userId: user.id,
        invoiceNumber: `VF-${1001 + db.invoices.length}`,
        customerName: parsed.data.customerName || "Customer",
        siteName: parsed.data.siteName || "Job Site",
        summary: parsed.englishSummary,
        items: parsed.data.items ?? [],
        laborCharge: parsed.data.laborCharge ?? 0,
        totalAmount: parsed.data.totalAmount ?? 0,
        originalTranscript: parsed.transcript,
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.invoices.unshift(invoice);
      saveDb();
      res.json({ executed: true, invoice });
      return;
    }
    if (parsed.intent === "wholesaler_order") {
      const order = {
        id: `wo-${crypto3.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        wholesalerName: parsed.data.wholesalerName || "Preferred Wholesaler",
        items: (parsed.data.items ?? []).map((it) => ({
          name: it.name,
          qty: it.qty || 1,
          unit: it.unit || "pcs"
        })),
        status: "confirmed",
        originalTranscript: parsed.transcript,
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.wholesalerOrders.unshift(order);
      saveDb();
      res.json({ executed: true, wholesalerOrder: order });
      return;
    }
    res.json({ executed: false, parsed });
  });
  app2.get("/api/catalog", requireAuth, (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const items = searchCatalog(q, 20);
    res.json({ items });
  });
  app2.post("/api/vision/detect", requireAuth, async (req, res) => {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      res.status(400).json({ error: "imageBase64 is required." });
      return;
    }
    const cleanB64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const tmpImg = path3.join("/tmp", `vaani_scan_${Date.now()}.jpg`);
    fs3.writeFileSync(tmpImg, Buffer.from(cleanB64, "base64"));
    try {
      const weightsBest = path3.resolve(process.cwd(), "runs", "detect", "vaaniflow_grocery", "weights", "best.pt");
      const weightsLast = path3.resolve(process.cwd(), "runs", "detect", "vaaniflow_grocery", "weights", "last.pt");
      if (fs3.existsSync(weightsBest) || fs3.existsSync(weightsLast)) {
        const scriptPath = path3.resolve(process.cwd(), "scripts", "detect_yolo.py");
        const { stdout } = await execFileAsync("python3", [scriptPath, tmpImg], { timeout: 15e3 });
        const rawDetections = JSON.parse(stdout || "[]");
        const items = rawDetections.map((d) => {
          const cleanName = d.label.replace(/_/g, " ").replace(/-s/g, "'s");
          const match = findBestCatalogMatch(cleanName);
          const priceInr = match ? match.priceInr : 40;
          const gstPercent = match?.gstPercent ?? 12;
          return {
            detectedLabel: cleanName,
            confidence: d.confidence,
            name: match ? match.name : cleanName,
            brand: match?.brand || "Indian Brand",
            priceInr,
            gstPercent,
            gstAmount: Math.round(priceInr * gstPercent / 100 * 100) / 100,
            category: match ? match.category : "Kirana & General"
          };
        });
        if (items.length > 0) {
          res.json({ engine: "yolov8", items });
          return;
        }
      }
      const ollamaUrl = process.env.OLLAMA_URL || "http://localhost:11434";
      const visionRes = await fetch(`${ollamaUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "moondream",
          prompt: "List the Indian grocery product names visible in this image as a comma-separated list. Only output product names.",
          images: [cleanB64],
          stream: false
        })
      });
      if (visionRes.ok) {
        const vJson = await visionRes.json();
        const labels = (vJson.response || "").split(/[,\n]/).map((s) => s.trim()).filter((s) => s.length > 2).slice(0, 5);
        const items = labels.map((lbl) => {
          const match = findBestCatalogMatch(lbl);
          const priceInr = match ? match.priceInr : 40;
          const gstPercent = match?.gstPercent ?? 12;
          return {
            detectedLabel: lbl,
            confidence: 0.75,
            name: match ? match.name : lbl,
            brand: match?.brand || "Indian Brand",
            priceInr,
            gstPercent,
            gstAmount: Math.round(priceInr * gstPercent / 100 * 100) / 100,
            category: match ? match.category : "Kirana & General"
          };
        });
        res.json({ engine: "ollama-moondream", items });
        return;
      }
      res.json({ engine: "none", items: [] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    } finally {
      fs3.unlink(tmpImg, () => {
      });
    }
  });
  app2.get("/api/inventory", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const items = db.inventory.filter((i) => i.userId === ownerId).map((i) => user.staffType === "staff" ? { ...i, costPrice: 0 } : i);
    res.json({ items });
  });
  app2.post("/api/inventory", requireAuth, (req, res) => {
    const user = req.user;
    const { name, stock, unit, costPrice, sellPrice, lowStockThreshold } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const item = {
      id: `inv-${crypto3.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      name,
      stock: Number(stock) || 0,
      unit: unit || "pcs",
      costPrice: Number(costPrice) || 0,
      sellPrice: Number(sellPrice) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 10,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.inventory.unshift(item);
    saveDb();
    res.status(201).json({ item });
  });
  app2.patch("/api/inventory/:id", requireAuth, (req, res) => {
    const user = req.user;
    const { id } = req.params;
    const { name, stock, unit, costPrice, sellPrice, lowStockThreshold } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const idx = db.inventory.findIndex((i) => i.id === id && i.userId === ownerId);
    if (idx === -1) return res.status(404).json({ error: "Item not found" });
    db.inventory[idx] = {
      ...db.inventory[idx],
      ...name !== void 0 && { name },
      ...stock !== void 0 && { stock: Number(stock) },
      ...unit !== void 0 && { unit },
      ...costPrice !== void 0 && { costPrice: Number(costPrice) },
      ...sellPrice !== void 0 && { sellPrice: Number(sellPrice) },
      ...lowStockThreshold !== void 0 && { lowStockThreshold: Number(lowStockThreshold) },
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDb();
    res.json({ item: db.inventory[idx] });
  });
  app2.delete("/api/inventory/:id", requireAuth, (req, res) => {
    const user = req.user;
    const { id } = req.params;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const idx = db.inventory.findIndex((i) => i.id === id && i.userId === ownerId);
    if (idx === -1) return res.status(404).json({ error: "Item not found" });
    db.inventory.splice(idx, 1);
    saveDb();
    void deleteInventoryInSupabase(String(id));
    res.json({ success: true });
  });
  app2.get("/api/khata", requireAuth, (req, res) => {
    const user = req.user;
    const dateFilter = typeof req.query.date === "string" ? req.query.date : "";
    const methodFilter = typeof req.query.method === "string" ? req.query.method : "all";
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const isStaff = user.staffType === "staff";
    const allEntries = db.khata.filter((k) => k.userId === ownerId && (!isStaff || k.type === "udhaar"));
    const dateFiltered = dateFilter ? allEntries.filter((k) => k.date === dateFilter) : allEntries;
    const getEntryMethod = (e) => {
      if (e.paymentMethod) return e.paymentMethod;
      if (/\(Paid via Cash/i.test(e.description)) return "cash";
      if (/\(Paid via (Cashfree )?UPI/i.test(e.description)) return "upi";
      if (e.type === "udhaar") return "udhaar";
      return "pending";
    };
    const filtered = methodFilter && methodFilter !== "all" ? dateFiltered.filter((e) => getEntryMethod(e) === methodFilter) : dateFiltered;
    const entries = isStaff ? filtered.map((e) => ({
      ...e,
      profitAmount: 0,
      items: e.items.map((it) => ({ ...it, costAmount: void 0 }))
    })) : filtered;
    const totalSales = isStaff ? 0 : Math.round(dateFiltered.filter((e) => e.type === "sale").reduce((s, e) => s + e.totalAmount, 0) * 100) / 100;
    const cashTotal = Math.round(
      dateFiltered.filter((e) => getEntryMethod(e) === "cash").reduce((s, e) => s + e.totalAmount, 0) * 100
    ) / 100;
    const upiTotal = Math.round(
      dateFiltered.filter((e) => getEntryMethod(e) === "upi").reduce((s, e) => s + e.totalAmount, 0) * 100
    ) / 100;
    const totalUdhaar = dateFiltered.filter((e) => e.type === "udhaar").reduce(
      (s, e) => s + Math.max(0, Math.round((e.totalAmount - (e.paidAmount ?? 0)) * 100) / 100),
      0
    );
    const roundedTotalUdhaar = Math.round(totalUdhaar * 100) / 100;
    const totalExpenses = isStaff ? 0 : Math.round(dateFiltered.filter((e) => e.type === "expense").reduce((s, e) => s + e.totalAmount, 0) * 100) / 100;
    const netProfit = isStaff ? 0 : Math.round((dateFiltered.reduce((s, e) => s + e.profitAmount, 0) - totalExpenses) * 100) / 100;
    res.json({
      entries,
      summary: {
        totalSales,
        cashTotal,
        upiTotal,
        totalUdhaar: roundedTotalUdhaar,
        totalExpenses,
        netProfit,
        confidentialHidden: isStaff
      }
    });
  });
  app2.post("/api/khata", requireAuth, (req, res) => {
    const user = req.user;
    const { type, customerName, description, totalAmount, profitAmount, date, items, gstTotal, paymentMethod } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entryType = type || "sale";
    const entry = {
      id: `kh-${crypto3.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      type: entryType,
      customerName: customerName || "Walk-in",
      description: description || "Manual entry",
      items: Array.isArray(items) ? items : [],
      totalAmount: Number(totalAmount) || 0,
      paidAmount: 0,
      paymentMethod: paymentMethod || (entryType === "udhaar" ? "udhaar" : "pending"),
      gstTotal: gstTotal !== void 0 ? Number(gstTotal) : 0,
      profitAmount: Number(profitAmount) || 0,
      date: date || todayISO(),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.khata.unshift(entry);
    saveDb();
    res.status(201).json({ entry });
  });
  app2.patch("/api/khata/:id/payment", requireAuth, (req, res) => {
    const user = req.user;
    const amount = Number(req.body?.amount);
    const paymentAmount = Math.round(amount * 100) / 100;
    if (!Number.isFinite(amount) || paymentAmount <= 0) {
      res.status(400).json({ error: "Payment amount must be greater than zero." });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: "Udhaar entry not found." });
      return;
    }
    if (entry.type !== "udhaar") {
      res.status(400).json({ error: "Payments can only be recorded for udhaar entries." });
      return;
    }
    const paidAmount = Math.min(entry.totalAmount, Math.max(0, entry.paidAmount ?? 0));
    const remainingAmount = Math.max(0, Math.round((entry.totalAmount - paidAmount) * 100) / 100);
    if (remainingAmount === 0) {
      res.status(400).json({ error: "This udhaar is already fully paid." });
      return;
    }
    if (paymentAmount > remainingAmount) {
      res.status(400).json({ error: `Payment cannot exceed the remaining balance of ${remainingAmount}.` });
      return;
    }
    entry.paidAmount = Math.round((paidAmount + paymentAmount) * 100) / 100;
    saveDb();
    res.json({ entry });
  });
  app2.get("/api/khata/:id/status", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: "Entry not found." });
      return;
    }
    const paidAmount = entry.paidAmount ?? 0;
    const paid = entry.paymentMethod === "cash" || entry.paymentMethod === "upi" || entry.totalAmount > 0 && paidAmount >= entry.totalAmount || /\(Paid via (Cashfree )?(UPI|Cash)/i.test(entry.description);
    res.json({ id: entry.id, totalAmount: entry.totalAmount, paidAmount, paid });
  });
  app2.post("/api/payments/confirm", requireAuth, (req, res) => {
    const user = req.user;
    const { entryId, method, utr } = req.body || {};
    if (!entryId) {
      res.status(400).json({ error: "entryId is required." });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === entryId && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: "Bill / Udhaar entry not found." });
      return;
    }
    entry.paidAmount = entry.totalAmount;
    entry.paymentMethod = method === "cash" ? "cash" : "upi";
    const label = method === "cash" ? "Cash" : "UPI";
    const utrNote = utr && utr.trim() ? ` \xB7 UTR ${utr.trim()}` : "";
    if (!/\(Paid via /i.test(entry.description)) {
      entry.description = `${entry.description} (Paid via ${label}${utrNote})`;
    }
    saveDb();
    res.json({ ok: true, paid: true, entry });
  });
  app2.post("/api/payments/cashfree/create", requireAuth, async (req, res) => {
    const user = req.user;
    const { entryId, amount, customerName } = req.body || {};
    if (!entryId || !amount || amount <= 0) {
      res.status(400).json({ ok: false, error: "entryId and positive amount are required." });
      return;
    }
    if (!getCashfreeConfig()) {
      res.json({ ok: false, configured: false });
      return;
    }
    const result = await createCashfreeUpiOrder({
      entryId,
      amount,
      customerName,
      customerPhone: user.phone
    });
    res.json({ configured: true, ...result });
  });
  app2.get("/api/payments/cashfree/status/:orderId", requireAuth, async (req, res) => {
    const user = req.user;
    const orderId = String(req.params.orderId);
    const entryId = typeof req.query.entryId === "string" ? req.query.entryId : "";
    const cf = await fetchCashfreeOrderStatus(orderId);
    if (cf.paid && entryId) {
      const db = loadDb();
      const ownerId = getEffectiveBusinessOwnerId(db, user);
      const entry = db.khata.find((k) => k.id === entryId && k.userId === ownerId);
      if (entry) {
        entry.paidAmount = entry.totalAmount;
        if (!/\(Paid via /i.test(entry.description)) {
          entry.description = `${entry.description} (Paid via Cashfree UPI \xB7 ${orderId})`;
        }
        saveDb();
      }
    }
    res.json(cf);
  });
  app2.post("/api/payments/cashfree/webhook", (req, res) => {
    const body = req.body || {};
    const status = body.data?.payment?.payment_status;
    const orderId = body.data?.order?.order_id || "";
    const entryId = body.data?.order?.order_tags?.entryId || (orderId.startsWith("VF_") ? orderId.split("_")[1] : "");
    if ((status === "SUCCESS" || body.type === "PAYMENT_SUCCESS_WEBHOOK") && entryId) {
      const db = loadDb();
      const entry = db.khata.find((k) => k.id === entryId);
      if (entry) {
        entry.paidAmount = entry.totalAmount;
        if (!/\(Paid via /i.test(entry.description)) {
          entry.description = `${entry.description} (Paid via Cashfree UPI \xB7 ${orderId})`;
        }
        saveDb();
      }
    }
    res.json({ received: true });
  });
  app2.get("/api/sites/materials", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    res.json({ materials: db.siteMaterials.filter((m) => m.userId === ownerId) });
  });
  app2.patch("/api/sites/materials/:id", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const item = db.siteMaterials.find((m) => m.id === req.params.id && m.userId === ownerId);
    if (!item) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (req.body.status) item.status = req.body.status;
    saveDb();
    res.json({ material: item });
  });
  app2.get("/api/invoices", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    res.json({ invoices: db.invoices.filter((inv) => inv.userId === ownerId) });
  });
  app2.get("/api/sops", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const owner = db.users.find((u) => u.id === ownerId) || user;
    res.json({ sops: buildPersonalizedSops(db, owner) });
  });
  app2.post("/api/sops", requireAuth, (req, res) => {
    const user = req.user;
    if (user.staffType === "staff") {
      res.status(403).json({ error: "Only business owners can add SOPs." });
      return;
    }
    const { title, category, content } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const sop = {
      id: `sop-${crypto3.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      title: title || "New SOP",
      category: category || "General",
      content: content || "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.sops.unshift(sop);
    saveDb();
    res.status(201).json({ sop });
  });
  app2.get("/api/wholesaler-orders", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    res.json({ orders: db.wholesalerOrders.filter((o) => o.userId === ownerId) });
  });
  app2.post("/api/wholesaler-orders", requireAuth, (req, res) => {
    const user = req.user;
    const { wholesalerName, items, status } = req.body;
    if (!items || items.length === 0) {
      res.status(400).json({ error: "At least one item is required for wholesaler order list." });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const order = {
      id: `wo-${crypto3.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      wholesalerName: wholesalerName?.trim() || "Preferred Wholesaler",
      items: items.map((i) => ({
        name: i.name.trim(),
        qty: Number(i.qty) || 1,
        unit: i.unit || "pcs",
        notes: i.notes
      })),
      status: status || "confirmed",
      date: todayISO(),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.wholesalerOrders.unshift(order);
    saveDb();
    res.status(201).json({ order });
  });
  app2.patch("/api/auth/profile", requireAuth, (req, res) => {
    const user = req.user;
    const { name, phone, email, businessName, avatarUrl, discoverable } = req.body;
    const db = loadDb();
    const stored = db.users.find((u) => u.id === user.id);
    if (!stored) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (name !== void 0 && name.trim()) stored.name = name.trim();
    if (phone !== void 0) stored.phone = phone.trim() || void 0;
    if (email !== void 0) stored.email = email.trim() || void 0;
    if (businessName !== void 0 && businessName.trim()) stored.businessName = businessName.trim();
    if (avatarUrl !== void 0) stored.avatarUrl = avatarUrl ? avatarUrl.trim() : void 0;
    if (typeof discoverable === "boolean") stored.discoverable = discoverable;
    saveDb();
    res.json({ user: sanitizeUser(stored) });
  });
  app2.delete("/api/auth/account", requireAuth, async (req, res) => {
    const user = req.user;
    const db = loadDb();
    db.users = db.users.filter((u) => u.id !== user.id);
    db.inventory = db.inventory.filter((i) => i.userId !== user.id);
    db.khata = db.khata.filter((k) => k.userId !== user.id);
    db.siteMaterials = db.siteMaterials.filter((s) => s.userId !== user.id);
    db.invoices = db.invoices.filter((iv) => iv.userId !== user.id);
    db.sops = db.sops.filter((s) => s.userId !== user.id);
    db.wholesalerOrders = db.wholesalerOrders.filter((o) => o.userId !== user.id);
    db.wholesalerRequests = db.wholesalerRequests.filter(
      (r) => r.shopkeeperId !== user.id && r.wholesalerId !== user.id
    );
    db.customerOrders = db.customerOrders.filter(
      (o) => o.customerId !== user.id && o.shopkeeperId !== user.id
    );
    for (const [ip, rec] of Object.entries(db.ipSessions)) {
      if (rec.userId === user.id) delete db.ipSessions[ip];
    }
    saveDb();
    try {
      const { getSupabaseClient: getSupabaseClient2 } = await Promise.resolve().then(() => (init_supabase(), supabase_exports));
      const client = getSupabaseClient2();
      if (client) {
        await client.from("vf_users").delete().eq("id", user.id);
      }
    } catch {
    }
    res.json({ deleted: true });
  });
  app2.get("/api/email/unsubscribe", (req, res) => {
    const email = typeof req.query.email === "string" ? req.query.email : "";
    res.type("html").send(
      `<!doctype html><html><body style="font-family:sans-serif;background:#F5F1EA;color:#292820;padding:40px;text-align:center;">
        <div style="max-width:460px;margin:0 auto;background:#fff;padding:28px;border-radius:16px;border:1px solid #DFD4C7;">
          <h2 style="color:#294B38;margin-top:0;">Unsubscribed</h2>
          <p>${email ? `<strong>${email.replace(/</g, "&lt;")}</strong> has` : "You have"} been unsubscribed from non-essential VaaniFlow emails.</p>
          <a href="/" style="display:inline-block;margin-top:12px;color:#294B38;font-weight:700;">Return to VaaniFlow</a>
        </div>
      </body></html>`
    );
  });
  app2.put("/api/location", requireAuth, async (req, res) => {
    const user = req.user;
    const { latitude, longitude, address, locationShared, discoverable } = req.body;
    const db = loadDb();
    const stored = db.users.find((u) => u.id === user.id);
    if (!stored) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    let resolvedAddress = address?.trim() || stored.address || "";
    const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || "";
    if (!address && typeof latitude === "number" && typeof longitude === "number" && mapsKey) {
      try {
        const geoRes = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${mapsKey}`
        );
        const geoJson = await geoRes.json();
        if (geoJson.results?.[0]?.formatted_address) {
          resolvedAddress = geoJson.results[0].formatted_address;
        }
      } catch {
      }
    }
    if (typeof latitude === "number") stored.latitude = latitude;
    if (typeof longitude === "number") stored.longitude = longitude;
    if (resolvedAddress) stored.address = resolvedAddress;
    if (typeof locationShared === "boolean") stored.locationShared = locationShared;
    if (typeof discoverable === "boolean") stored.discoverable = discoverable;
    saveDb();
    res.json({ user: sanitizeUser(stored) });
  });
  app2.get("/api/wholesalers/nearby", requireAuth, async (req, res) => {
    const user = req.user;
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const filterType = req.query.type === "shopkeepers" ? "shopkeepers" : "wholesalers";
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const db = loadDb();
    await refreshUsersFromSupabase(db);
    const toRad = (deg) => deg * Math.PI / 180;
    const haversineKm = (lat1, lon1, lat2, lon2) => {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };
    const userCat = (user.subCategory || "").toLowerCase();
    const isGroceryLike = /kirana|grocery|fmcg|general|supermarket|provision/i.test(userCat);
    const acceptedPartnerIds = new Set(
      db.wholesalerRequests.filter(
        (r) => r.shopkeeperId === user.id && (r.status === "accepted" || r.status === "completed")
      ).map((r) => r.wholesalerId)
    );
    const list = db.users.filter((u) => {
      if (u.id === user.id) return false;
      if (u.discoverable === false) return false;
      if (filterType === "wholesalers") {
        if (u.role !== "wholesaler") return false;
        if (hasCoords && typeof u.latitude === "number" && typeof u.longitude === "number") {
          return haversineKm(lat, lng, u.latitude, u.longitude) <= 5;
        }
        return true;
      }
      if (u.role !== "shopkeeper") return false;
      if (hasCoords && typeof u.latitude === "number" && typeof u.longitude === "number") {
        return haversineKm(lat, lng, u.latitude, u.longitude) <= 3;
      }
      return true;
    }).map((u) => {
      const safe = sanitizeUser(u);
      const distanceKm = hasCoords && typeof u.latitude === "number" && typeof u.longitude === "number" ? haversineKm(lat, lng, u.latitude, u.longitude) : null;
      const contactApproved = filterType === "wholesalers" || acceptedPartnerIds.has(u.id);
      return {
        ...safe,
        phone: contactApproved ? safe.phone : void 0,
        email: contactApproved ? safe.email : void 0,
        address: contactApproved ? safe.address : void 0,
        latitude: contactApproved ? safe.latitude : void 0,
        longitude: contactApproved ? safe.longitude : void 0,
        contactApproved,
        distanceKm
      };
    }).sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    res.json({ wholesalers: list });
  });
  app2.post("/api/wholesalers/requests", requireAuth, (req, res) => {
    const user = req.user;
    const { wholesalerId, message, shareLocation, latitude, longitude, address } = req.body;
    const db = loadDb();
    const target = db.users.find(
      (u) => u.id === wholesalerId && (u.role === "wholesaler" || u.role === "shopkeeper") && u.discoverable !== false
    );
    if (!target) {
      res.status(404).json({ error: "Registered partner not found or not accepting requests." });
      return;
    }
    if (target.role === "shopkeeper" && (!message || !message.trim())) {
      res.status(400).json({ error: "Please provide a reason/item needed before contacting another shopkeeper." });
      return;
    }
    const reqRecord = {
      id: `wr-${crypto3.randomUUID().slice(0, 8)}`,
      shopkeeperId: user.id,
      shopkeeperName: user.name,
      shopkeeperBusiness: user.businessName,
      shopkeeperPhone: user.phone,
      shopkeeperEmail: user.email,
      shopkeeperCategory: user.subCategory,
      shopkeeperLat: shareLocation ? latitude ?? user.latitude : void 0,
      shopkeeperLng: shareLocation ? longitude ?? user.longitude : void 0,
      shopkeeperAddress: shareLocation ? address ?? user.address : void 0,
      wholesalerId: target.id,
      wholesalerBusiness: target.businessName,
      message: message?.trim() || "Interested in bulk stock pricing & delivery.",
      status: "pending",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.wholesalerRequests.unshift(reqRecord);
    saveDb();
    res.status(201).json({ request: reqRecord });
  });
  app2.get("/api/wholesalers/requests", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const incoming = db.wholesalerRequests.filter((r) => r.wholesalerId === user.id);
    const sent = db.wholesalerRequests.filter((r) => r.shopkeeperId === user.id);
    const requests = user.role === "wholesaler" ? incoming : sent;
    res.json({ requests, incoming, sent });
  });
  app2.patch("/api/wholesalers/requests/:id", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const record = db.wholesalerRequests.find(
      (r) => r.id === req.params.id && r.wholesalerId === user.id
    );
    if (!record) {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    const { status } = req.body;
    if (status) record.status = status;
    saveDb();
    res.json({ request: record });
  });
  app2.patch("/api/khata/:id/status", requireAuth, (req, res) => {
    const user = req.user;
    if (user.staffType === "staff") {
      res.status(403).json({ error: "Only business owners can change entry types." });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }
    const { mode } = req.body;
    if (mode === "udhaar") {
      entry.type = "udhaar";
      entry.paidAmount = 0;
      entry.paymentMethod = "udhaar";
    } else if (mode === "paid_cash") {
      entry.type = "sale";
      entry.paidAmount = entry.totalAmount;
      entry.paymentMethod = "cash";
    } else if (mode === "paid_upi") {
      entry.type = "sale";
      entry.paidAmount = entry.totalAmount;
      entry.paymentMethod = "upi";
    } else if (mode === "sale") {
      entry.type = "sale";
      entry.paidAmount = entry.totalAmount;
      entry.paymentMethod = entry.paymentMethod === "udhaar" ? "pending" : entry.paymentMethod || "pending";
    }
    saveDb();
    res.json({ entry });
  });
  app2.get("/api/customer/shops", requireAuth, (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const db = loadDb();
    const toRad = (deg) => deg * Math.PI / 180;
    const haversineKm = (lat1, lon1, lat2, lon2) => {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };
    const shops = db.users.filter((u) => {
      if (u.role !== "shopkeeper" || u.discoverable === false) return false;
      if (hasCoords && typeof u.latitude === "number" && typeof u.longitude === "number") {
        return haversineKm(lat, lng, u.latitude, u.longitude) <= 5;
      }
      return true;
    }).map((u) => {
      const shopInventory = db.inventory.filter((inv) => inv.userId === u.id);
      const matchingItems = q ? shopInventory.filter((inv) => inv.name.toLowerCase().includes(q)) : shopInventory.slice(0, 8);
      const distanceKm = hasCoords && typeof u.latitude === "number" && typeof u.longitude === "number" ? haversineKm(lat, lng, u.latitude, u.longitude) : null;
      return {
        id: u.id,
        businessName: u.businessName,
        ownerName: u.name,
        subCategory: u.subCategory,
        address: u.address,
        phone: u.phone,
        latitude: u.latitude,
        longitude: u.longitude,
        distanceKm,
        matchingItems: matchingItems.map((it) => ({
          id: it.id,
          name: it.name,
          stock: it.stock,
          unit: it.unit,
          sellPrice: it.sellPrice,
          inStock: it.stock > 0
        }))
      };
    }).sort((a, b) => {
      const aInStock = a.matchingItems.some((m) => m.inStock) ? 0 : 1;
      const bInStock = b.matchingItems.some((m) => m.inStock) ? 0 : 1;
      if (aInStock !== bInStock) return aInStock - bInStock;
      return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
    });
    res.json({ shops });
  });
  app2.post("/api/customer/orders", requireAuth, (req, res) => {
    const user = req.user;
    const { shopkeeperId, items, deliveryType, paymentMethod, notes } = req.body;
    if (!shopkeeperId || !items || items.length === 0) {
      res.status(400).json({ error: "Shop and at least one item are required." });
      return;
    }
    const db = loadDb();
    const shop = db.users.find((u) => u.id === shopkeeperId && u.role === "shopkeeper");
    if (!shop) {
      res.status(404).json({ error: "Shop not found." });
      return;
    }
    const lineItems = items.map((it) => {
      const qty = Math.max(1, Number(it.qty) || 1);
      const rate = Math.max(0, Number(it.rate) || 0);
      return {
        name: it.name,
        qty,
        unit: it.unit || "pcs",
        rate,
        amount: Math.round(qty * rate * 100) / 100
      };
    });
    const totalAmount = Math.round(lineItems.reduce((s, i) => s + i.amount, 0) * 100) / 100;
    const order = {
      id: `co-${crypto3.randomUUID().slice(0, 8)}`,
      customerId: user.id,
      customerName: user.name,
      customerPhone: user.phone,
      shopkeeperId: shop.id,
      shopkeeperBusiness: shop.businessName,
      items: lineItems,
      totalAmount,
      deliveryType: deliveryType || "pickup",
      paymentMethod: paymentMethod || "cash",
      notes: notes?.trim() || void 0,
      status: "pending",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.customerOrders.unshift(order);
    saveDb();
    res.status(201).json({ order });
  });
  app2.get("/api/customer/orders", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const orders = user.role === "customer" ? db.customerOrders.filter((o) => o.customerId === user.id) : db.customerOrders.filter((o) => o.shopkeeperId === ownerId);
    res.json({ orders });
  });
  app2.patch("/api/customer/orders/:id", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const order = db.customerOrders.find(
      (o) => o.id === req.params.id && o.shopkeeperId === ownerId
    );
    if (!order) {
      res.status(404).json({ error: "Customer order not found." });
      return;
    }
    const { status } = req.body;
    const prevStatus = order.status;
    if (status) order.status = status;
    if (status === "completed" && prevStatus !== "completed") {
      let totalCost = 0;
      for (const it of order.items) {
        const inv = db.inventory.find(
          (i) => i.userId === ownerId && i.name.toLowerCase() === it.name.toLowerCase()
        );
        if (inv) {
          inv.stock = Math.max(0, inv.stock - it.qty);
          inv.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          totalCost += inv.costPrice * it.qty;
        }
      }
      db.khata.unshift({
        id: `kh-${crypto3.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        type: "sale",
        customerName: order.customerName,
        description: `Customer Portal Order (${order.deliveryType}, ${order.paymentMethod.toUpperCase()})`,
        items: order.items,
        totalAmount: order.totalAmount,
        paidAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        profitAmount: Math.round((order.totalAmount - totalCost) * 100) / 100,
        date: todayISO(),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    saveDb();
    res.json({ order });
  });
  const distDir = path3.resolve(process.cwd(), "dist");
  if (process.env.NODE_ENV === "production" && fs3.existsSync(distDir)) {
    app2.use(express.static(distDir));
    app2.get("/{*splat}", (_req, res) => {
      res.sendFile(path3.join(distDir, "index.html"));
    });
  }
  return app2;
}
var isMain = Boolean(process.argv[1]) && path3.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 4e3;
  const app2 = createApp();
  app2.listen(port, () => {
    console.log(`Vaani Flow API listening on http://localhost:${port}`);
  });
}

// server/vercelEntry.ts
var app = createApp();
var vercelEntry_default = app;
export {
  vercelEntry_default as default
};
