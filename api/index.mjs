// server/index.ts
import express from "express";
import crypto2 from "node:crypto";
import path3 from "node:path";
import fs3 from "node:fs";
import { fileURLToPath } from "node:url";

// server/db.ts
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// server/supabase.ts
import { createClient } from "@supabase/supabase-js";
var cachedClient = null;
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
    sub_category: u.subCategory,
    modules: u.modules,
    language: u.language,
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
    subCategory: String(row.sub_category),
    modules: row.modules || [],
    language: row.language,
    onboarded: Boolean(row.onboarded),
    createdAt: String(row.created_at)
  };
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
async function syncStateToSupabase(db) {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    if (db.users.length > 0) {
      await client.from("vf_users").upsert(db.users.map(mapUserToRow), { onConflict: "id" });
    }
    if (db.inventory.length > 0) {
      await client.from("vf_inventory").upsert(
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
        })),
        { onConflict: "id" }
      );
    }
    if (db.khata.length > 0) {
      await client.from("vf_khata").upsert(
        db.khata.map((k) => ({
          id: k.id,
          user_id: k.userId,
          type: k.type,
          customer_name: k.customerName,
          description: k.description,
          items: k.items,
          total_amount: k.totalAmount,
          paid_amount: k.paidAmount ?? null,
          gst_total: k.gstTotal ?? null,
          profit_amount: k.profitAmount,
          date: k.date,
          created_at: k.createdAt
        })),
        { onConflict: "id" }
      );
    }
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

// server/db.ts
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
    ]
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

// server/mailer.ts
import nodemailer from "nodemailer";
function buildWelcomeHtml({ name, businessName, appUrl }) {
  const baseUrl = appUrl.replace(/\/+$/, "");
  const customizeUrl = `${baseUrl}/onboarding`;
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
    <p style="font-size: 11px; color: #8A928A; margin: 0;">
      VaaniFlow \u2014 Voice-First Business OS \u2022 <a href="${baseUrl}" style="color: #294B38;">${baseUrl}</a>
    </p>
  </div>`;
  const text = `Namaste ${name}, welcome to VaaniFlow!

Your workspace for ${businessName} is ready.

Open VaaniFlow & customize your workspace:
${customizeUrl}

Visit website: ${baseUrl}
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
function searchCatalog(query, limit = 15) {
  const catalog = getGroceryCatalog();
  const q = query.trim().toLowerCase();
  if (!q) return catalog.slice(0, limit);
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const item of catalog) {
    const haystack = `${item.name} ${item.brand} ${item.category} ${item.subCategory}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 1;
    }
    if (score > 0) {
      if (item.name.toLowerCase().includes(q)) score += 2;
      scored.push({ item, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}
function findBestCatalogMatch(spokenText) {
  const cleaned = spokenText.toLowerCase().replace(/\b(\d+|packet|packets|pcs|kg|kilo|gram|g|aur|and|ke|ka|ki|udhaar|mein|daal|do)\b/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length < 2) return null;
  const matches = searchCatalog(cleaned, 1);
  return matches.length > 0 ? matches[0] : null;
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
async function parseVoiceCommand(transcript, context) {
  const cleanTranscript = transcript.trim();
  const mathResult = parseMathCommand(cleanTranscript, context);
  if (mathResult) return mathResult;
  const status = await getOllamaStatus();
  if (status.available && status.activeModel) {
    try {
      const ollamaResult = await queryOllama(cleanTranscript, context, status.activeModel);
      if (ollamaResult) {
        return ollamaResult;
      }
    } catch {
    }
  }
  return fallbackParse(cleanTranscript, context);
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
  const systemPrompt = `You are Vaani Flow's Core Multilingual Voice Agent for Indian small businesses and field workers.
Address the owner respectfully by name ("${firstName} ji") when answering questions.
Owner: ${context.userName || "Business Owner"}, Business: ${context.businessName || "Shop"}, Role: ${context.role}, Trade: ${context.subCategory}, Language: ${context.language}, Mode: ${context.mode ?? "workspace"}.
Live Business Snapshot:
- Total Sales Recorded: \u20B9${totalSales}, Pending Udhaar: \u20B9${pendingUdhaar}
- Current Inventory:
${inventoryContext}
Matched Indian Grocery Catalog Items (use Price_INR ONLY if user did not state a price):
${catalogContext}
Saved SOPs:
${sopContext}

STRICT RULES (NEVER VIOLATE):
1. NEVER invent, guess, or hallucinate item names, quantities, prices, or customer names that were NOT spoken by the user.
2. Understand BOTH "qty unit item price" (e.g. "2 kilo aata 80 rupaye") AND "price rupay ka item" (e.g. "90 rupay ka atta aur 80 rupay ka jeera rameshwar ke naam pe" -> Atta \u20B990, Jeera \u20B980, customerName: "Rameshwar", totalAmount: 170).
3. Always calculate totalAmount as the exact sum of all item amounts.
4. If user says "X ke naam pe" / "X ke udhaar" / "X ke khate", set customerName = "X". Use intent "udhaar" if udhaar/khate/credit/baaki/naam pe is mentioned, else "bill".
5. If user asks a question about stock, udhaar, sales, or how-to, set intent "staff_learn" and answer directly using the Live Business Snapshot and SOPs, addressing ${firstName} ji.
6. Return ONLY valid JSON with this exact shape:
{
  "intent": "bill" | "udhaar" | "calculate" | "inventory_add" | "inventory_update" | "site_material" | "field_invoice" | "staff_learn" | "onboarding_profile" | "navigate" | "set_language" | "download_pdf",
  "englishSummary": "concise summary",
  "confidence": 0.95,
  "data": {
    "items": [{"name": "Item name", "qty": 1, "unit": "kg|pcs|unit", "rate": 0, "amount": 0}],
    "customerName": "optional string",
    "isUdhaar": false,
    "totalAmount": 0,
    "expression": "math expression if calculate",
    "calcResult": 0,
    "inventoryItem": {"name": "string", "qty": 1, "unit": "pcs", "sellPrice": 0},
    "siteName": "optional site name",
    "materialStatus": "needed" | "to_order" | "done",
    "dueDate": "optional YYYY-MM-DD or Tomorrow",
    "laborCharge": 0,
    "answer": "direct personalized answer if staff_learn",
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
      const sum = validItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
      if (sum > 0) data.totalAmount = Math.round(sum * 100) / 100;
    }
  }
  return {
    intent: parsed.intent,
    engine: "ollama",
    model,
    transcript,
    englishSummary: parsed.englishSummary || transcript,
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
  chawal: "Rice",
  cheeni: "Sugar",
  jeera: "Cumin Seeds (Jeera)",
  tel: "Cooking Oil",
  daal: "Lentils (Dal)",
  dal: "Lentils (Dal)",
  namak: "Salt",
  haldi: "Turmeric (Haldi)",
  mirch: "Chilli Powder",
  besan: "Gram Flour (Besan)",
  maida: "Refined Flour (Maida)",
  suji: "Semolina (Suji)",
  poha: "Flattened Rice (Poha)",
  chai: "Tea Powder",
  doodh: "Milk",
  gas: "AC Gas Refill",
  "copper pipe": "Copper Pipe",
  capacitor: "Capacitor",
  switch: "Electrical Switch",
  wire: "Electrical Wire",
  pipe: "PVC Pipe",
  tap: "Water Tap"
};
function translateItemName(raw) {
  const lower = raw.trim().toLowerCase();
  for (const [key, eng] of Object.entries(HINDI_ENGLISH_DICT)) {
    if (lower.includes(key)) return eng;
  }
  return raw.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}
function fallbackParse(transcript, context) {
  const lower = transcript.toLowerCase();
  if (/download.*(pdf|bill|invoice)|(pdf|bill|invoice).*download/i.test(lower)) {
    return {
      intent: "download_pdf",
      engine: "fallback",
      transcript,
      englishSummary: "Downloading latest detailed bill PDF",
      confidence: 0.95,
      data: {}
    };
  }
  if (/(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada).*(?:mein|karo|language|switch|change|set)|(?:language|bhasha).*(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada)/i.test(lower)) {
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
      englishSummary: `Switching website language`,
      confidence: 0.95,
      data: { uiLangCode }
    };
  }
  if (/\b(open|kholo|jao|dikhao|show|go to)\b/i.test(lower) && !/\d+\s*(?:rupay|rupya|rupaye|rs|kilo|kg|gm|g|packet)/i.test(lower)) {
    let route = "";
    if (/khatabook|khata/i.test(lower)) route = "/khatabook";
    else if (/billing|bill page|calculator/i.test(lower)) route = "/billing";
    else if (/inventory|stock/i.test(lower)) route = "/inventory";
    else if (/site/i.test(lower)) route = "/sites";
    else if (/invoice/i.test(lower)) route = "/invoices";
    else if (/learning|training|staff|sop/i.test(lower)) route = "/learning";
    else if (/setting|customize/i.test(lower)) route = "/settings";
    else if (/home|dashboard/i.test(lower)) route = "/dashboard";
    if (route) {
      return {
        intent: "navigate",
        engine: "fallback",
        transcript,
        englishSummary: `Opening ${route.replace("/", "")}`,
        confidence: 0.95,
        data: { route }
      };
    }
  }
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
  const isBusinessQuery = /\b(udhaar|sale|sales|profit|stock|inventory|baaki|kitna|batao|how much)\b/i.test(lower) && !/\b(naam|daal do|add kar|bill bana|rupay|rupaye)\b/i.test(lower) && /\?|kitna|kitni|kya|batao|check|how/i.test(lower);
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
    if (matchedInv) {
      answer = `${firstName} ji, ${matchedInv.name} ka current stock ${matchedInv.stock} ${matchedInv.unit} hai (Sell price \u20B9${matchedInv.sellPrice}/${matchedInv.unit}).`;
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
      (s) => lower.split(/\s+/).some((w) => w.length > 3 && (s.title.toLowerCase().includes(w) || s.content.toLowerCase().includes(w)))
    );
    const answer = matchingSop ? `${firstName} ji, ${matchingSop.title}: ${matchingSop.content}` : context.role === "field_worker" ? `${firstName} ji \u2014 Step 1: Turn off main power supply before inspection. Step 2: Log required materials by site name. Step 3: Speak parts & service charge at the end to generate the English PDF invoice.` : `${firstName} ji \u2014 Step 1: Tap the mic and speak items + prices/quantities in Hinglish. Step 2: Mention customer name (e.g. "Rameshwar ke naam pe"). Step 3: Confirm to auto-update stock and Khatabook.`;
    return {
      intent: "staff_learn",
      engine: "fallback",
      transcript,
      englishSummary: "Step-by-step staff guidance ready",
      confidence: 0.86,
      data: { answer }
    };
  }
  const mathResult = parseMathCommand(transcript, context);
  if (mathResult) return mathResult;
  if (/stock|inventory|add kar|jod do|godown/i.test(lower) && !/udhaar|bill|site/i.test(lower)) {
    const match = transcript.match(/(\d+)\s*(packet|kg|kilo|pcs|piece|bora|carton|box)?\s+([a-zA-Z\s]+?)(?:\s+stock|\s+inventory|$)/i);
    const qty = match ? Number(match[1]) : 10;
    const unit = match?.[2] || "pcs";
    const name = translateItemName(match?.[3] || "General Item");
    return {
      intent: "inventory_add",
      engine: "fallback",
      transcript,
      englishSummary: `Add ${qty} ${unit} of ${name} to inventory`,
      confidence: 0.87,
      data: { inventoryItem: { name, qty, unit, sellPrice: 50 } }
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
  if (context.role === "field_worker") {
    const custMatch2 = transcript.match(/(?:mr\.?|mrs\.?|shri)?\s*([A-Z][a-z]+)\s+(?:ke ghar|site|ka|ki)/i);
    const customerName2 = custMatch2 ? custMatch2[1] : "Walk-in Customer";
    const numberParts = [...transcript.matchAll(/([a-zA-Z\s]+?)\s+(\d{2,6})\b/gi)];
    let laborCharge = 0;
    const items2 = [];
    for (const part of numberParts) {
      const label = part[1].replace(/.*?(ke ghar|and|aur|,)/i, "").trim();
      const amt = Number(part[2]);
      if (/service|labour|labor|majdoori|visit/i.test(label)) {
        laborCharge += amt;
      } else if (label.length > 1) {
        items2.push({ name: translateItemName(label), qty: 1, unit: "job", rate: amt, amount: amt });
      }
    }
    const itemsTotal = items2.reduce((sum, i) => sum + i.amount, 0);
    const totalAmount = itemsTotal + laborCharge;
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
  const normalizedTranscript = transcript.replace(/\baue\b/gi, "aur").replace(/₹/g, " rupay ").replace(/\s+/g, " ").trim();
  const normLower = normalizedTranscript.toLowerCase();
  const custMatch = normalizedTranscript.match(
    /([A-Za-z]+)\s+(?:ke|ka|ki)\s+(?:naam(?:\s+pe)?|udhaar|khate|bill)/i
  );
  const rawCust = custMatch?.[1]?.trim();
  const customerName = rawCust ? rawCust.charAt(0).toUpperCase() + rawCust.slice(1) : /udhaar|khate|credit|baaki/i.test(normLower) ? "Regular Customer" : void 0;
  const isUdhaar = /udhaar|khate|credit|baaki|naam\s+pe/i.test(normLower);
  const itemsSection = normalizedTranscript.replace(/,?\s*[A-Za-z]+\s+(?:ke|ka|ki)\s+(?:naam(?:\s+pe)?|udhaar|khate|bill).*$/i, "").trim();
  const clauses = itemsSection.split(/\s*(?:,|\band\b|\baur\b|&)\s*/i).map((c) => c.trim()).filter(Boolean);
  const LOOSE_ITEM_WORDS = /\b(jeera|aata|atta|chawal|rice|cheeni|sugar|dal|daal|namak|salt|haldi|mirch|besan|maida|suji|poha|oil|tel)\b/i;
  const items = [];
  for (const clause of clauses) {
    const priceFirst = clause.match(
      /^(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?\s*(?:ka|ki|ke)\s+([a-zA-Z0-9&\s]{2,35})$/i
    );
    const qtyFirst = clause.match(
      /^(\d+(?:\.\d+)?)\s*(kilo|kg|gram|gm|g|packet|packets|bora|pcs|litre|l)?\s*([a-zA-Z&\s]{2,30}?)(?:\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?)?$/i
    );
    let qty = 1;
    let unit = "pcs";
    let rawName = "";
    let explicitPrice = null;
    if (priceFirst) {
      explicitPrice = Number(priceFirst[1]);
      rawName = priceFirst[2].trim();
    } else if (qtyFirst) {
      qty = Number(qtyFirst[1]);
      unit = qtyFirst[2] || "pcs";
      rawName = qtyFirst[3].trim();
      if (qtyFirst[4]) explicitPrice = Number(qtyFirst[4]);
    } else {
      continue;
    }
    if (!rawName || /^(udhaar|khate|mein|rupaye?|rs|plus|into)$/i.test(rawName)) continue;
    const isLoose = LOOSE_ITEM_WORDS.test(rawName) || /^(kg|kilo|gram|gm|g)$/i.test(unit);
    const catalogHit = !isLoose ? findBestCatalogMatch(rawName) : null;
    const unitRate = explicitPrice !== null ? Math.round(explicitPrice / qty * 100) / 100 : catalogHit ? catalogHit.priceInr : 0;
    const explicitAmount = explicitPrice !== null ? explicitPrice : Math.round(unitRate * qty * 100) / 100;
    const gstPercent = isLoose ? 0 : catalogHit?.gstPercent ?? 12;
    const gstAmount = Math.round(explicitAmount * gstPercent / 100 * 100) / 100;
    items.push({
      name: catalogHit ? catalogHit.name : translateItemName(rawName),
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
  return {
    intent: isUdhaar ? "udhaar" : "bill",
    engine: "fallback",
    transcript,
    englishSummary: `${isUdhaar ? "Udhaar" : "Bill"} of \u20B9${fallbackTotal}${customerName ? ` for ${customerName}` : ""}`,
    confidence: items.length > 0 ? 0.92 : 0.6,
    data: {
      items,
      customerName,
      isUdhaar,
      totalAmount: fallbackTotal
    }
  };
}

// shared/tradeConfig.ts
var TRADE_PRESETS = {
  shopkeeper: {
    role: "shopkeeper",
    label: "Shopkeeper",
    subCategories: ["Kirana / Grocery", "Hardware", "Medical / Chemist", "Electronics", "Garments", "General Store"],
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
    label: "Wholesaler",
    subCategories: ["FMCG Distributor", "Grain & Pulses", "Hardware & Plumbing", "Pharma Wholesale", "Textiles"],
    defaultModules: ["billing", "calculator", "inventory", "khatabook", "staff_learning"],
    voiceExamples: [
      "20 bora chawal 24000, Gupta Traders ke khate mein likho",
      "120 into 85 plus 1500 kitna hua?",
      "100 carton tel inventory mein add karo"
    ]
  },
  field_worker: {
    role: "field_worker",
    label: "Field Worker",
    subCategories: ["AC / Appliance Mechanic", "Electrician", "Plumber", "Carpenter", "Painter", "Site Contractor"],
    defaultModules: ["site_materials", "field_invoice", "calculator", "staff_learning"],
    voiceExamples: [
      "Andheri site pe 2 copper pipe aur 1 capacitor kal mangwana hai",
      "Mr Sharma ke ghar AC gas refill 1500, capacitor 600, service charge 400",
      "AC gas refill ke safety steps kya hain?"
    ]
  }
};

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
        passwordHash: hashPassword(crypto2.randomUUID())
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
    const { name, phone, email, password, businessName } = req.body;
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
    const newUser = {
      id: `usr-${crypto2.randomUUID().slice(0, 8)}`,
      name: name?.trim() || "Business Owner",
      phone: phone?.trim() || void 0,
      email: email?.trim() || void 0,
      passwordHash: hashPassword(password),
      businessName: businessName?.trim() || "My Vaani Business",
      role: "shopkeeper",
      staffType: "owner",
      subCategory: "Kirana / Grocery",
      modules: TRADE_PRESETS.shopkeeper.defaultModules,
      language: "Hinglish",
      onboarded: false,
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
  app2.get("/api/auth/google/config", (_req, res) => {
    res.json({
      clientId: process.env.GOOGLE_CLIENT_ID || "601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com"
    });
  });
  app2.post("/api/auth/google", async (req, res) => {
    const { credential } = req.body;
    if (!credential) {
      res.status(400).json({ error: "Google credential is required." });
      return;
    }
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyRes.ok) {
        res.status(401).json({ error: "Invalid Google token." });
        return;
      }
      const payload = await verifyRes.json();
      const allowedClientIds = new Set(
        [
          process.env.GOOGLE_CLIENT_ID,
          process.env.VITE_GOOGLE_CLIENT_ID,
          "601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com",
          "601818746857-dh3skj3lmbnpn6hpmu6dg40r9hnpodh0.apps.googleusercontent.com"
        ].filter((id) => Boolean(id && !id.startsWith("your-google-client-id")))
      );
      if (!payload.aud || !allowedClientIds.has(payload.aud) || !payload.email) {
        res.status(401).json({ error: "Google token audience mismatch." });
        return;
      }
      const db = loadDb();
      let user = db.users.find((u) => u.email?.toLowerCase() === payload.email.toLowerCase());
      const isNewUser = !user;
      if (!user) {
        user = {
          id: `usr-${crypto2.randomUUID().slice(0, 8)}`,
          name: payload.name || payload.email.split("@")[0],
          email: payload.email,
          passwordHash: hashPassword(crypto2.randomUUID()),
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
    res.json({ user: sanitizeUser(user) });
  });
  app2.post("/api/onboarding", requireAuth, (req, res) => {
    const user = req.user;
    const { role, staffType, subCategory, modules, language, businessName } = req.body;
    if (role) user.role = role;
    if (staffType) user.staffType = staffType;
    if (subCategory) user.subCategory = subCategory;
    if (modules && modules.length > 0) user.modules = modules;
    if (language) user.language = language;
    if (businessName) user.businessName = businessName;
    user.onboarded = true;
    const db = loadDb();
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.put("/api/settings", requireAuth, (req, res) => {
    const user = req.user;
    const { role, staffType, subCategory, modules, language, businessName, name } = req.body;
    if (role) user.role = role;
    if (staffType) user.staffType = staffType;
    if (subCategory) user.subCategory = subCategory;
    if (modules) user.modules = modules;
    if (language) user.language = language;
    if (businessName) user.businessName = businessName;
    if (name) user.name = name;
    const db = loadDb();
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });
  app2.post("/api/voice/parse", requireAuth, async (req, res) => {
    const user = req.user;
    const { transcript, mode } = req.body;
    if (!transcript || !transcript.trim()) {
      res.status(400).json({ error: "Transcript is required." });
      return;
    }
    const db = loadDb();
    const userSops = db.sops.filter((s) => s.userId === user.id);
    const userInventory = db.inventory.filter((i) => i.userId === user.id);
    const userKhata = db.khata.filter((k) => k.userId === user.id);
    const result = await parseVoiceCommand(transcript, {
      role: user.role,
      subCategory: user.subCategory,
      language: user.language,
      mode: mode ?? "workspace",
      sops: userSops,
      userName: user.name,
      businessName: user.businessName,
      inventory: userInventory,
      khata: userKhata
    });
    res.json(result);
  });
  app2.post("/api/voice/execute", requireAuth, (req, res) => {
    const user = req.user;
    const parsed = req.body;
    const db = loadDb();
    const today = todayISO();
    if (parsed.intent === "bill" || parsed.intent === "udhaar") {
      const items = parsed.data.items ?? [];
      let totalProfit = 0;
      for (const item of items) {
        const inv = db.inventory.find(
          (i) => i.userId === user.id && i.name.toLowerCase().includes(item.name.toLowerCase().split(" ")[0])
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
        items.reduce((s, i) => s + (i.gstAmount ?? Math.round(i.amount * (i.gstPercent ?? 12) / 100 * 100) / 100), 0) * 100
      ) / 100;
      const entry = {
        id: `kh-${crypto2.randomUUID().slice(0, 8)}`,
        userId: user.id,
        type: parsed.intent === "udhaar" || parsed.data.isUdhaar ? "udhaar" : "sale",
        customerName: parsed.data.customerName || (parsed.intent === "udhaar" ? "Credit Customer" : "Walk-in"),
        description: parsed.englishSummary,
        items,
        totalAmount: parsed.data.totalAmount ?? items.reduce((s, i) => s + i.amount, 0),
        gstTotal,
        profitAmount: Math.round(totalProfit * 100) / 100,
        date: today,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.khata.unshift(entry);
      saveDb();
      res.json({ executed: true, khataEntry: entry });
      return;
    }
    if (parsed.intent === "inventory_add" && parsed.data.inventoryItem) {
      const incoming = parsed.data.inventoryItem;
      const existing = db.inventory.find(
        (i) => i.userId === user.id && i.name.toLowerCase() === incoming.name.toLowerCase()
      );
      if (existing) {
        existing.stock += incoming.qty;
        existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        saveDb();
        res.json({ executed: true, inventoryItem: existing });
        return;
      }
      const created = {
        id: `inv-${crypto2.randomUUID().slice(0, 8)}`,
        userId: user.id,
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
        id: `sm-${crypto2.randomUUID().slice(0, 8)}`,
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
        id: `fv-${crypto2.randomUUID().slice(0, 8)}`,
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
    res.json({ items: db.inventory.filter((i) => i.userId === user.id) });
  });
  app2.post("/api/inventory", requireAuth, (req, res) => {
    const user = req.user;
    const { name, stock, unit, costPrice, sellPrice, lowStockThreshold } = req.body;
    const db = loadDb();
    const item = {
      id: `inv-${crypto2.randomUUID().slice(0, 8)}`,
      userId: user.id,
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
    const idx = db.inventory.findIndex((i) => i.id === id && i.userId === user.id);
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
    const idx = db.inventory.findIndex((i) => i.id === id && i.userId === user.id);
    if (idx === -1) return res.status(404).json({ error: "Item not found" });
    db.inventory.splice(idx, 1);
    saveDb();
    void deleteInventoryInSupabase(String(id));
    res.json({ success: true });
  });
  app2.get("/api/khata", requireAuth, (req, res) => {
    const user = req.user;
    const dateFilter = typeof req.query.date === "string" ? req.query.date : "";
    const db = loadDb();
    const allEntries = db.khata.filter((k) => k.userId === user.id);
    const entries = dateFilter ? allEntries.filter((k) => k.date === dateFilter) : allEntries;
    const totalSales = entries.filter((e) => e.type === "sale").reduce((s, e) => s + e.totalAmount, 0);
    const totalUdhaar = entries.filter((e) => e.type === "udhaar").reduce(
      (s, e) => s + Math.max(0, Math.round((e.totalAmount - (e.paidAmount ?? 0)) * 100) / 100),
      0
    );
    const roundedTotalUdhaar = Math.round(totalUdhaar * 100) / 100;
    const totalExpenses = entries.filter((e) => e.type === "expense").reduce((s, e) => s + e.totalAmount, 0);
    const netProfit = entries.reduce((s, e) => s + e.profitAmount, 0) - totalExpenses;
    res.json({
      entries,
      summary: { totalSales, totalUdhaar: roundedTotalUdhaar, totalExpenses, netProfit }
    });
  });
  app2.post("/api/khata", requireAuth, (req, res) => {
    const user = req.user;
    const { type, customerName, description, totalAmount, profitAmount, date, items, gstTotal } = req.body;
    const db = loadDb();
    const entry = {
      id: `kh-${crypto2.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: type || "sale",
      customerName: customerName || "Walk-in",
      description: description || "Manual entry",
      items: Array.isArray(items) ? items : [],
      totalAmount: Number(totalAmount) || 0,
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
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === user.id);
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
  app2.get("/api/sites/materials", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    res.json({ materials: db.siteMaterials.filter((m) => m.userId === user.id) });
  });
  app2.patch("/api/sites/materials/:id", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    const item = db.siteMaterials.find((m) => m.id === req.params.id && m.userId === user.id);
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
    res.json({ invoices: db.invoices.filter((inv) => inv.userId === user.id) });
  });
  app2.get("/api/sops", requireAuth, (req, res) => {
    const user = req.user;
    const db = loadDb();
    res.json({ sops: db.sops.filter((s) => s.userId === user.id) });
  });
  app2.post("/api/sops", requireAuth, (req, res) => {
    const user = req.user;
    const { title, category, content } = req.body;
    const db = loadDb();
    const sop = {
      id: `sop-${crypto2.randomUUID().slice(0, 8)}`,
      userId: user.id,
      title: title || "New SOP",
      category: category || "General",
      content: content || "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.sops.unshift(sop);
    saveDb();
    res.status(201).json({ sop });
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
