import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  ensureDbHydrated,
  hashPassword,
  loadDb,
  sanitizeUser,
  saveDb,
  signSessionToken,
  todayISO,
  verifySessionToken,
  type DatabaseState,
  type StoredUser,
} from './db.ts';
import {
  deleteInventoryInSupabase,
  deleteIpSessionInSupabase,
  getIpSessionFromSupabase,
  isSupabaseEnabled,
  refreshUsersFromSupabase,
} from './supabase.ts';
import { sendWelcomeEmail } from './mailer.ts';
import { extractLocalTenDigits, sendSmsOtp, verifyOtpChallenge } from './otp.ts';
import {
  createCashfreeUpiOrder,
  fetchCashfreeOrderStatus,
  getCashfreeConfig,
} from './cashfree.ts';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { getOllamaStatus, parseVoiceCommand } from './ollamaAgent.ts';
import { findBestCatalogMatch, searchCatalog } from './catalog.ts';

try {
  process.loadEnvFile?.();
} catch {
  // .env optional
}

const execFileAsync = promisify(execFile);
import type { ModuleId, SupportedLanguage, UserRole, VoiceParseResult } from '../shared/types.ts';
import { TRADE_PRESETS } from '../shared/tradeConfig.ts';

export function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd)
    ? fwd[0]
    : typeof fwd === 'string'
      ? fwd.split(',')[0]
      : (req.headers['x-real-ip'] as string) || req.ip || req.socket.remoteAddress || 'unknown';
  return raw.trim().replace(/^::ffff:/, '') || 'unknown';
}

function getAppUrl(req: express.Request): string {
  if (process.env.APP_URL) return process.env.APP_URL;
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.startsWith('http')) return origin;
  const host = req.headers.host;
  if (typeof host === 'string' && host) {
    const proto = host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https';
    return `${proto}://${host}`;
  }
  return 'https://vaani-flow-theta.vercel.app';
}

function recordIpSession(req: express.Request, db: DatabaseState, user: StoredUser, token: string): void {
  const ipAddress = getClientIp(req);
  if (!ipAddress || ipAddress === 'unknown') return;
  db.ipSessions[ipAddress] = {
    ipAddress,
    userId: user.id,
    token,
    updatedAt: new Date().toISOString(),
  };
}

function findBusinessOwner(db: DatabaseState, businessName: string): StoredUser | undefined {
  const clean = businessName.trim().toLowerCase();
  if (!clean) return undefined;
  return db.users.find(
    (u) => u.staffType === 'owner' && u.businessName.trim().toLowerCase() === clean,
  );
}

function getEffectiveBusinessOwnerId(db: DatabaseState, user: StoredUser): string {
  if (user.staffType !== 'staff') return user.id;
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

function buildPersonalizedSops(db: DatabaseState, owner: StoredUser) {
  const ownerInv = db.inventory.filter((i) => i.userId === owner.id);
  const lowStock = ownerInv.filter((i) => i.stock <= i.lowStockThreshold);
  const priceGuide =
    ownerInv.length > 0
      ? ownerInv
          .slice(0, 8)
          .map((i) => `${i.name}: ₹${i.sellPrice}/${i.unit} (${i.stock} ${i.unit} in stock)`)
          .join(' • ')
      : 'Owner has not added inventory items yet.';

  const autoSops = [
    {
      id: `auto-sop-catalog-${owner.id}`,
      userId: owner.id,
      title: `${owner.businessName} — Live Store Catalog & Selling Prices`,
      category: 'AI Personalized Training',
      content: `Trade: ${owner.subCategory} | Preferred Voice Language: ${owner.language}. Current selling rates: ${priceGuide}`,
      updatedAt: new Date().toISOString(),
    },
    {
      id: `auto-sop-stock-${owner.id}`,
      userId: owner.id,
      title: `${owner.businessName} — Low-Stock & Restock Watch`,
      category: 'AI Stock Alert',
      content:
        lowStock.length > 0
          ? `Low stock items to inform ${owner.name}: ${lowStock.map((i) => `${i.name} (${i.stock} ${i.unit} left)`).join(', ')}.`
          : `All ${ownerInv.length} tracked items at ${owner.businessName} have healthy stock levels.`,
      updatedAt: new Date().toISOString(),
    },
  ];
  const savedSops = db.sops.filter((s) => s.userId === owner.id);
  return [...savedSops, ...autoSops];
}

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '10mb' }));
  app.use('/api', async (_req, _res, next) => {
    await ensureDbHydrated();
    next();
  });

  function getAuthUser(req: express.Request): StoredUser | null {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return null;
    const db = loadDb();

    // 1. Check in-memory/file session map
    const userId = db.sessions[token];
    if (userId) {
      const found = db.users.find((u) => u.id === userId);
      if (found) return found;
    }

    // 2. Stateless HMAC token fallback (survives Vercel serverless cold starts)
    const tokenUser = verifySessionToken(token);
    if (!tokenUser) return null;

    let existing = db.users.find((u) => u.id === tokenUser.id);
    if (!existing) {
      existing = {
        ...tokenUser,
        passwordHash: hashPassword(crypto.randomUUID()),
      };
      db.users.push(existing);
    }
    db.sessions[token] = existing.id;
    return existing;
  }

  function requireAuth(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ): void {
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    (req as express.Request & { user: StoredUser }).user = user;
    next();
  }

  // Health & Ollama status
  app.get('/api/health', async (_req, res) => {
    const ollama = await getOllamaStatus();
    res.json({ ok: true, ollama, supabase: isSupabaseEnabled() });
  });

  app.get('/api/ollama/status', async (_req, res) => {
    const ollama = await getOllamaStatus();
    res.json(ollama);
  });

  // Auth: Register (phone, email, or both + password)
  app.post('/api/auth/register', (req, res) => {
    const { name, phone, email, password, businessName, staffType, upiId, bankAccount, ifscCode } = req.body as {
      name?: string;
      phone?: string;
      email?: string;
      password?: string;
      businessName?: string;
      staffType?: 'owner' | 'staff';
      upiId?: string;
      bankAccount?: string;
      ifscCode?: string;
    };

    if ((!phone && !email) || !password || password.length < 4) {
      res.status(400).json({ error: 'Provide phone or email, and a password (min 4 chars).' });
      return;
    }

    const db = loadDb();
    const exists = db.users.find(
      (u) => (phone && u.phone === phone) || (email && u.email?.toLowerCase() === email.toLowerCase()),
    );
    if (exists) {
      res.status(409).json({ error: 'Account already exists with this phone or email.' });
      return;
    }

    const cleanBiz = businessName?.trim() || 'My Vaani Business';
    const matchedOwner = staffType === 'staff' ? findBusinessOwner(db, cleanBiz) : undefined;

    const newUser: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name: name?.trim() || 'Business Owner',
      phone: phone?.trim() || undefined,
      email: email?.trim() || undefined,
      passwordHash: hashPassword(password),
      businessName: matchedOwner?.businessName || cleanBiz,
      role: matchedOwner?.role || 'shopkeeper',
      staffType: staffType === 'staff' ? 'staff' : 'owner',
      ownerId: matchedOwner?.id,
      subCategory: matchedOwner?.subCategory || 'Kirana / Grocery',
      modules: matchedOwner?.modules || TRADE_PRESETS.shopkeeper.defaultModules,
      language: matchedOwner?.language || 'Hinglish',
      upiId: matchedOwner?.upiId || upiId?.trim() || undefined,
      bankAccount: matchedOwner?.bankAccount || bankAccount?.trim() || undefined,
      ifscCode: matchedOwner?.ifscCode || ifscCode?.trim().toUpperCase() || undefined,
      onboarded: Boolean(matchedOwner),
      createdAt: new Date().toISOString(),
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
        appUrl: getAppUrl(req),
      });
    }

    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier || !password) {
      res.status(400).json({ error: 'Phone/Email and password are required.' });
      return;
    }

    const db = loadDb();
    const clean = identifier.trim().toLowerCase();
    const user = db.users.find(
      (u) => u.phone === identifier.trim() || u.email?.toLowerCase() === clean,
    );

    if (!user || user.passwordHash !== hashPassword(password)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Send Mobile SMS OTP
  app.post('/api/auth/otp/send', async (req, res) => {
    const { phone } = (req.body || {}) as { phone?: string };
    if (!phone || !phone.trim()) {
      res.status(400).json({ error: 'Mobile number is required.' });
      return;
    }
    const result = await sendSmsOtp(phone);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Could not send OTP.' });
      return;
    }
    res.json({
      ok: true,
      otpToken: result.otpToken,
      phone: result.phone,
      delivery: result.delivery,
      ...(result.devOtp ? { devOtp: result.devOtp } : {}),
    });
  });

  // Auth: Verify Mobile SMS OTP & Login/Register
  app.post('/api/auth/otp/verify', (req, res) => {
    const { phone, code, otpToken, name, businessName, staffType } = (req.body || {}) as {
      phone?: string;
      code?: string;
      otpToken?: string;
      name?: string;
      businessName?: string;
      staffType?: 'owner' | 'staff';
    };

    if (!phone || !code || !otpToken) {
      res.status(400).json({ error: 'Phone, OTP code, and verification token are required.' });
      return;
    }

    if (!verifyOtpChallenge(otpToken, phone, code)) {
      res.status(401).json({ error: 'Invalid or expired OTP code.' });
      return;
    }

    const db = loadDb();
    const tenDigits = extractLocalTenDigits(phone);
    let user = db.users.find((u) => u.phone && extractLocalTenDigits(u.phone) === tenDigits);

    if (!user) {
      const cleanBiz = businessName?.trim() || 'My Vaani Business';
      const matchedOwner = staffType === 'staff' ? findBusinessOwner(db, cleanBiz) : undefined;
      user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        name: name?.trim() || `User ${tenDigits.slice(-4)}`,
        phone: tenDigits,
        passwordHash: hashPassword(crypto.randomUUID()),
        businessName: matchedOwner?.businessName || cleanBiz,
        role: matchedOwner?.role || 'shopkeeper',
        staffType: staffType === 'staff' ? 'staff' : 'owner',
        ownerId: matchedOwner?.id,
        subCategory: matchedOwner?.subCategory || 'Kirana / Grocery',
        modules: matchedOwner?.modules || TRADE_PRESETS.shopkeeper.defaultModules,
        language: matchedOwner?.language || 'Hinglish',
        onboarded: Boolean(matchedOwner),
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Google One-Tap / Sign-In verification
  app.get('/api/auth/google/config', (_req, res) => {
    res.json({
      clientId:
        process.env.GOOGLE_CLIENT_ID ||
        '601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com',
    });
  });

  app.post('/api/auth/google', async (req, res) => {
    const { credential, accessToken } = req.body as { credential?: string; accessToken?: string };
    if (!credential && !accessToken) {
      res.status(400).json({ error: 'Google credential or accessToken is required.' });
      return;
    }

    try {
      let email: string | undefined;
      let name: string | undefined;

      if (credential) {
        const verifyRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
        );
        if (!verifyRes.ok) {
          res.status(401).json({ error: 'Invalid Google token.' });
          return;
        }

        const payload = (await verifyRes.json()) as {
          aud?: string;
          email?: string;
          name?: string;
          sub?: string;
        };

        const allowedClientIds = new Set(
          [
            process.env.GOOGLE_CLIENT_ID,
            process.env.VITE_GOOGLE_CLIENT_ID,
            '601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com',
            '601818746857-dh3skj3lmbnpn6hpmu6dg40r9hnpodh0.apps.googleusercontent.com',
          ].filter((id): id is string => Boolean(id && !id.startsWith('your-google-client-id'))),
        );

        if (!payload.aud || !allowedClientIds.has(payload.aud) || !payload.email) {
          res.status(401).json({ error: 'Google token audience mismatch.' });
          return;
        }
        email = payload.email;
        name = payload.name;
      } else if (accessToken) {
        const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!infoRes.ok) {
          res.status(401).json({ error: 'Invalid Google access token.' });
          return;
        }
        const info = (await infoRes.json()) as { email?: string; name?: string };
        if (!info.email) {
          res.status(401).json({ error: 'Google account email not found.' });
          return;
        }
        email = info.email;
        name = info.name;
      }

      if (!email) {
        res.status(401).json({ error: 'Google email missing.' });
        return;
      }

      const payload = { email, name };

      const db = loadDb();
      let user = db.users.find((u) => u.email?.toLowerCase() === payload.email!.toLowerCase());
      const isNewUser = !user;

      if (!user) {
        user = {
          id: `usr-${crypto.randomUUID().slice(0, 8)}`,
          name: payload.name || payload.email.split('@')[0],
          email: payload.email,
          passwordHash: hashPassword(crypto.randomUUID()),
          businessName: `${payload.name || 'My'} Business`,
          role: 'shopkeeper',
          staffType: 'owner',
          subCategory: 'Kirana / Grocery',
          modules: TRADE_PRESETS.shopkeeper.defaultModules,
          language: 'Hinglish',
          onboarded: false,
          createdAt: new Date().toISOString(),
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
          appUrl: getAppUrl(req),
        });
      }

      res.json({ token, user: sanitizeUser(user) });
    } catch {
      res.status(500).json({ error: 'Failed to verify Google login.' });
    }
  });

  // Auth: Quick Demo Access
  app.post('/api/auth/demo', (req, res) => {
    const { role } = (req.body || {}) as { role?: UserRole };
    const db = loadDb();
    const targetId = role === 'field_worker' ? 'demo-field-1' : 'demo-shop-1';
    const user = db.users.find((u) => u.id === targetId) ?? db.users[0];
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Auto-login by client IP address
  app.get('/api/auth/auto-login', async (req, res) => {
    const ip = getClientIp(req);
    if (!ip || ip === 'unknown') {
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

  // Auth: Logout (clears IP-based persistent session as well)
  app.post('/api/auth/logout', (req, res) => {
    const ip = getClientIp(req);
    const db = loadDb();
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (token) delete db.sessions[token];
    if (ip && db.ipSessions[ip]) {
      delete db.ipSessions[ip];
      void deleteIpSessionInSupabase(ip);
    }
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    if (user.staffType === 'staff') {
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

  // Onboarding & Workspace Customization
  app.post('/api/onboarding', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { role, staffType, subCategory, modules, language, businessName, upiId, bankAccount, ifscCode, avatarUrl, discoverable } = req.body as {
      role?: UserRole;
      staffType?: 'owner' | 'staff';
      subCategory?: string;
      modules?: ModuleId[];
      language?: SupportedLanguage;
      businessName?: string;
      upiId?: string;
      bankAccount?: string;
      ifscCode?: string;
      avatarUrl?: string;
      discoverable?: boolean;
    };

    if (role) user.role = role;
    if (staffType) user.staffType = staffType;
    if (subCategory) user.subCategory = subCategory;
    if (modules && modules.length > 0) user.modules = modules;
    if (language) user.language = language;
    if (businessName) user.businessName = businessName;
    if (upiId !== undefined) user.upiId = upiId.trim() || undefined;
    if (bankAccount !== undefined) user.bankAccount = bankAccount.trim() || undefined;
    if (ifscCode !== undefined) user.ifscCode = ifscCode.trim().toUpperCase() || undefined;
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl.trim() || undefined;
    if (typeof discoverable === 'boolean') user.discoverable = discoverable;
    const db = loadDb();
    if (user.staffType === 'staff') {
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

  app.put('/api/settings', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { role, staffType, subCategory, modules, language, businessName, name, phone, email, upiId, bankAccount, ifscCode } = req.body as Partial<StoredUser>;

    if (role) user.role = role;
    if (staffType) user.staffType = staffType;
    if (subCategory) user.subCategory = subCategory;
    if (modules) user.modules = modules;
    if (language) user.language = language;
    if (businessName) user.businessName = businessName;
    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone.trim() || undefined;
    if (email !== undefined) user.email = email.trim() || undefined;
    if (upiId !== undefined) user.upiId = upiId.trim() || undefined;
    if (bankAccount !== undefined) user.bankAccount = bankAccount.trim() || undefined;
    if (ifscCode !== undefined) user.ifscCode = ifscCode.trim().toUpperCase() || undefined;
    const db = loadDb();
    const token = signSessionToken(user);
    db.sessions[token] = user.id;
    recordIpSession(req, db, user, token);
    saveDb();

    res.json({ token, user: sanitizeUser(user) });
  });

  // Core Multilingual Voice Engine (Gemini + Ollama + Fallback)
  app.post('/api/voice/parse', requireAuth, async (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { transcript, mode, language, role, subCategory } = req.body as {
      transcript?: string;
      mode?: 'workspace' | 'onboarding' | 'staff_learn';
      language?: SupportedLanguage;
      role?: StoredUser['role'];
      subCategory?: string;
    };

    if (!transcript || !transcript.trim()) {
      res.status(400).json({ error: 'Transcript is required.' });
      return;
    }

    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const owner = db.users.find((u) => u.id === ownerId) || user;
    const isStaff = user.staffType === 'staff';
    const userSops = buildPersonalizedSops(db, owner);
    const userInventory = db.inventory
      .filter((i) => i.userId === ownerId)
      .map((i) => (isStaff ? { ...i, costPrice: 0 } : i));
    const userKhata = db.khata
      .filter((k) => k.userId === ownerId)
      .map((k) => (isStaff ? { ...k, profitAmount: 0 } : k));

    const result = await parseVoiceCommand(transcript, {
      role: role || owner.role,
      staffType: user.staffType,
      subCategory: subCategory || owner.subCategory,
      language: language || user.language,
      mode: mode ?? 'workspace',
      sops: userSops,
      userName: user.name,
      businessName: owner.businessName,
      inventory: userInventory,
      khata: userKhata,
    });

    res.json(result);
  });

  // Execute confirmed voice action
  app.post('/api/voice/execute', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const parsed = req.body as VoiceParseResult;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const today = todayISO();

    if (parsed.intent === 'bill' || parsed.intent === 'udhaar') {
      const items = parsed.data.items ?? [];
      const computedTotal =
        parsed.data.totalAmount ?? items.reduce((s, i) => s + i.amount, 0);
      if (items.length === 0 || computedTotal <= 0) {
        res.status(400).json({ error: 'Cannot save a ₹0 bill. Please provide item name and price.' });
        return;
      }
      let totalProfit = 0;

      for (const item of items) {
        const inv = db.inventory.find(
          (i) => i.userId === ownerId && i.name.toLowerCase().includes(item.name.toLowerCase().split(' ')[0]),
        );
        if (inv) {
          inv.stock = Math.max(0, Math.round((inv.stock - item.qty) * 100) / 100);
          inv.updatedAt = new Date().toISOString();
          const itemCost = inv.costPrice * item.qty;
          item.costAmount = itemCost;
          totalProfit += item.amount - itemCost;
        } else {
          totalProfit += Math.round(item.amount * 0.15 * 100) / 100;
        }
      }

      const gstTotal =
        Math.round(
          items.reduce((s, i) => s + (i.gstAmount ?? 0), 0) * 100,
        ) / 100;

      const hasExplicitUdhaar = /\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(parsed.transcript || '');
      const isUdhaar = hasExplicitUdhaar && (parsed.intent === 'udhaar' || Boolean(parsed.data.isUdhaar));
      const entry = {
        id: `kh-${crypto.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        type: (isUdhaar ? 'udhaar' : 'sale') as 'sale' | 'udhaar',
        customerName: parsed.data.customerName || (parsed.intent === 'udhaar' ? 'Credit Customer' : 'Walk-in'),
        description: parsed.englishSummary,
        items,
        totalAmount: parsed.data.totalAmount ?? items.reduce((s, i) => s + i.amount, 0),
        paidAmount: 0,
        paymentMethod: (isUdhaar ? 'udhaar' : 'pending') as 'udhaar' | 'pending',
        gstTotal,
        profitAmount: Math.round(totalProfit * 100) / 100,
        date: today,
        createdAt: new Date().toISOString(),
      };
      db.khata.unshift(entry);
      saveDb();
      const safeEntry = user.staffType === 'staff' ? { ...entry, profitAmount: 0 } : entry;
      res.json({ executed: true, khataEntry: safeEntry });
      return;
    }

    if (parsed.intent === 'inventory_add' && parsed.data.inventoryItem) {
      const incoming = parsed.data.inventoryItem;
      const existing = db.inventory.find(
        (i) => i.userId === ownerId && i.name.toLowerCase() === incoming.name.toLowerCase(),
      );
      if (existing) {
        existing.stock += incoming.qty;
        existing.updatedAt = new Date().toISOString();
        saveDb();
        res.json({ executed: true, inventoryItem: existing });
        return;
      }
      const created = {
        id: `inv-${crypto.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        name: incoming.name,
        stock: incoming.qty,
        unit: incoming.unit || 'pcs',
        costPrice: Math.round((incoming.sellPrice ?? 50) * 0.8),
        sellPrice: incoming.sellPrice ?? 50,
        lowStockThreshold: 10,
        updatedAt: new Date().toISOString(),
      };
      db.inventory.unshift(created);
      saveDb();
      res.json({ executed: true, inventoryItem: created });
      return;
    }

    if (parsed.intent === 'site_material') {
      const siteName = parsed.data.siteName || 'Main Site';
      const items = parsed.data.items ?? [];
      const created = items.map((item) => ({
        id: `sm-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        siteName,
        itemName: item.name,
        qty: item.qty || 1,
        unit: item.unit || 'pcs',
        status: parsed.data.materialStatus || ('needed' as const),
        dueDate: parsed.data.dueDate,
        createdAt: new Date().toISOString(),
      }));
      db.siteMaterials.unshift(...created);
      saveDb();
      res.json({ executed: true, siteMaterials: created });
      return;
    }

    if (parsed.intent === 'field_invoice') {
      const invoice = {
        id: `fv-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        invoiceNumber: `VF-${1001 + db.invoices.length}`,
        customerName: parsed.data.customerName || 'Customer',
        siteName: parsed.data.siteName || 'Job Site',
        summary: parsed.englishSummary,
        items: parsed.data.items ?? [],
        laborCharge: parsed.data.laborCharge ?? 0,
        totalAmount: parsed.data.totalAmount ?? 0,
        originalTranscript: parsed.transcript,
        date: today,
        createdAt: new Date().toISOString(),
      };
      db.invoices.unshift(invoice);
      saveDb();
      res.json({ executed: true, invoice });
      return;
    }

    if (parsed.intent === 'wholesaler_order') {
      const order = {
        id: `wo-${crypto.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        wholesalerName: parsed.data.wholesalerName || 'Preferred Wholesaler',
        items: (parsed.data.items ?? []).map((it) => ({
          name: it.name,
          qty: it.qty || 1,
          unit: it.unit || 'pcs',
        })),
        status: 'confirmed' as const,
        originalTranscript: parsed.transcript,
        date: today,
        createdAt: new Date().toISOString(),
      };
      db.wholesalerOrders.unshift(order);
      saveDb();
      res.json({ executed: true, wholesalerOrder: order });
      return;
    }

    res.json({ executed: false, parsed });
  });

  // Indian Grocery Catalog Search (4,512 products with Price_INR)
  app.get('/api/catalog', requireAuth, (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const items = searchCatalog(q, 20);
    res.json({ items });
  });

  // Visual Product Detection (Trained YOLOv8 -> Ollama moondream fallback)
  app.post('/api/vision/detect', requireAuth, async (req, res) => {
    const { imageBase64 } = req.body as { imageBase64?: string };
    if (!imageBase64) {
      res.status(400).json({ error: 'imageBase64 is required.' });
      return;
    }

    const cleanB64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const tmpImg = path.join('/tmp', `vaani_scan_${Date.now()}.jpg`);
    fs.writeFileSync(tmpImg, Buffer.from(cleanB64, 'base64'));

    try {
      const weightsBest = path.resolve(process.cwd(), 'runs', 'detect', 'vaaniflow_grocery', 'weights', 'best.pt');
      const weightsLast = path.resolve(process.cwd(), 'runs', 'detect', 'vaaniflow_grocery', 'weights', 'last.pt');

      if (fs.existsSync(weightsBest) || fs.existsSync(weightsLast)) {
        const scriptPath = path.resolve(process.cwd(), 'scripts', 'detect_yolo.py');
        const { stdout } = await execFileAsync('python3', [scriptPath, tmpImg], { timeout: 15000 });
        const rawDetections = JSON.parse(stdout || '[]') as { label: string; confidence: number }[];
        const items = rawDetections.map((d) => {
          const cleanName = d.label.replace(/_/g, ' ').replace(/-s/g, "'s");
          const match = findBestCatalogMatch(cleanName);
          const priceInr = match ? match.priceInr : 40;
          const gstPercent = match?.gstPercent ?? 12;
          return {
            detectedLabel: cleanName,
            confidence: d.confidence,
            name: match ? match.name : cleanName,
            brand: match?.brand || 'Indian Brand',
            priceInr,
            gstPercent,
            gstAmount: Math.round(((priceInr * gstPercent) / 100) * 100) / 100,
            category: match ? match.category : 'Kirana & General',
          };
        });
        if (items.length > 0) {
          res.json({ engine: 'yolov8', items });
          return;
        }
      }

      // Fallback to Ollama moondream vision model
      const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
      const visionRes = await fetch(`${ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'moondream',
          prompt: 'List the Indian grocery product names visible in this image as a comma-separated list. Only output product names.',
          images: [cleanB64],
          stream: false,
        }),
      });

      if (visionRes.ok) {
        const vJson = (await visionRes.json()) as { response?: string };
        const labels = (vJson.response || '')
          .split(/[,\n]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 2)
          .slice(0, 5);
        const items = labels.map((lbl) => {
          const match = findBestCatalogMatch(lbl);
          const priceInr = match ? match.priceInr : 40;
          const gstPercent = match?.gstPercent ?? 12;
          return {
            detectedLabel: lbl,
            confidence: 0.75,
            name: match ? match.name : lbl,
            brand: match?.brand || 'Indian Brand',
            priceInr,
            gstPercent,
            gstAmount: Math.round(((priceInr * gstPercent) / 100) * 100) / 100,
            category: match ? match.category : 'Kirana & General',
          };
        });
        res.json({ engine: 'ollama-moondream', items });
        return;
      }

      res.json({ engine: 'none', items: [] });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    } finally {
      fs.unlink(tmpImg, () => {});
    }
  });

  // Inventory CRUD
  app.get('/api/inventory', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const items = db.inventory
      .filter((i) => i.userId === ownerId)
      .map((i) => (user.staffType === 'staff' ? { ...i, costPrice: 0 } : i));
    res.json({ items });
  });

  app.post('/api/inventory', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { name, stock, unit, costPrice, sellPrice, lowStockThreshold } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const item = {
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      name,
      stock: Number(stock) || 0,
      unit: unit || 'pcs',
      costPrice: Number(costPrice) || 0,
      sellPrice: Number(sellPrice) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 10,
      updatedAt: new Date().toISOString(),
    };
    db.inventory.unshift(item);
    saveDb();
    res.status(201).json({ item });
  });

  // Edit inventory item
  app.patch('/api/inventory/:id', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { id } = req.params;
    const { name, stock, unit, costPrice, sellPrice, lowStockThreshold } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const idx = db.inventory.findIndex((i) => i.id === id && i.userId === ownerId);
    if (idx === -1) return res.status(404).json({ error: 'Item not found' });
    db.inventory[idx] = {
      ...db.inventory[idx],
      ...(name !== undefined && { name }),
      ...(stock !== undefined && { stock: Number(stock) }),
      ...(unit !== undefined && { unit }),
      ...(costPrice !== undefined && { costPrice: Number(costPrice) }),
      ...(sellPrice !== undefined && { sellPrice: Number(sellPrice) }),
      ...(lowStockThreshold !== undefined && { lowStockThreshold: Number(lowStockThreshold) }),
      updatedAt: new Date().toISOString(),
    };
    saveDb();
    res.json({ item: db.inventory[idx] });
  });

  // Delete inventory item
  app.delete('/api/inventory/:id', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { id } = req.params;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const idx = db.inventory.findIndex((i) => i.id === id && i.userId === ownerId);
    if (idx === -1) return res.status(404).json({ error: 'Item not found' });
    db.inventory.splice(idx, 1);
    saveDb();
    void deleteInventoryInSupabase(String(id));
    res.json({ success: true });
  });

  // Khatabook + Date/Method Filter + Cash/UPI Breakdown + Profit/Loss (confidential hidden for staff)
  app.get('/api/khata', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const dateFilter = typeof req.query.date === 'string' ? req.query.date : '';
    const methodFilter = typeof req.query.method === 'string' ? req.query.method : 'all';
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const isStaff = user.staffType === 'staff';
    const allEntries = db.khata.filter((k) => k.userId === ownerId && (!isStaff || k.type === 'udhaar'));
    const dateFiltered = dateFilter ? allEntries.filter((k) => k.date === dateFilter) : allEntries;

    const getEntryMethod = (e: typeof allEntries[number]) => {
      if (e.paymentMethod) return e.paymentMethod;
      if (/\(Paid via Cash/i.test(e.description)) return 'cash';
      if (/\(Paid via (Cashfree )?UPI/i.test(e.description)) return 'upi';
      if (e.type === 'udhaar') return 'udhaar';
      return 'pending';
    };

    const filtered =
      methodFilter && methodFilter !== 'all'
        ? dateFiltered.filter((e) => getEntryMethod(e) === methodFilter)
        : dateFiltered;

    const entries = isStaff
      ? filtered.map((e) => ({
          ...e,
          profitAmount: 0,
          items: e.items.map((it) => ({ ...it, costAmount: undefined })),
        }))
      : filtered;

    const totalSales = isStaff
      ? 0
      : Math.round(dateFiltered.filter((e) => e.type === 'sale').reduce((s, e) => s + e.totalAmount, 0) * 100) / 100;
    const cashTotal =
      Math.round(
        dateFiltered
          .filter((e) => getEntryMethod(e) === 'cash')
          .reduce((s, e) => s + e.totalAmount, 0) * 100,
      ) / 100;
    const upiTotal =
      Math.round(
        dateFiltered
          .filter((e) => getEntryMethod(e) === 'upi')
          .reduce((s, e) => s + e.totalAmount, 0) * 100,
      ) / 100;
    const totalUdhaar = dateFiltered
      .filter((e) => e.type === 'udhaar')
      .reduce(
        (s, e) => s + Math.max(0, Math.round((e.totalAmount - (e.paidAmount ?? 0)) * 100) / 100),
        0,
      );
    const roundedTotalUdhaar = Math.round(totalUdhaar * 100) / 100;
    const totalExpenses = isStaff
      ? 0
      : Math.round(dateFiltered.filter((e) => e.type === 'expense').reduce((s, e) => s + e.totalAmount, 0) * 100) / 100;
    const netProfit = isStaff
      ? 0
      : Math.round((dateFiltered.reduce((s, e) => s + e.profitAmount, 0) - totalExpenses) * 100) / 100;

    res.json({
      entries,
      summary: {
        totalSales,
        cashTotal,
        upiTotal,
        totalUdhaar: roundedTotalUdhaar,
        totalExpenses,
        netProfit,
        confidentialHidden: isStaff,
      },
    });
  });

  app.post('/api/khata', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { type, customerName, description, totalAmount, profitAmount, date, items, gstTotal, paymentMethod } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entryType = type || 'sale';
    const entry = {
      id: `kh-${crypto.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      type: entryType,
      customerName: customerName || 'Walk-in',
      description: description || 'Manual entry',
      items: Array.isArray(items) ? items : [],
      totalAmount: Number(totalAmount) || 0,
      paidAmount: 0,
      paymentMethod: paymentMethod || (entryType === 'udhaar' ? 'udhaar' : 'pending'),
      gstTotal: gstTotal !== undefined ? Number(gstTotal) : 0,
      profitAmount: Number(profitAmount) || 0,
      date: date || todayISO(),
      createdAt: new Date().toISOString(),
    };
    db.khata.unshift(entry);
    saveDb();
    res.status(201).json({ entry });
  });

  app.patch('/api/khata/:id/payment', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const amount = Number(req.body?.amount);
    const paymentAmount = Math.round(amount * 100) / 100;
    if (!Number.isFinite(amount) || paymentAmount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      return;
    }

    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: 'Udhaar entry not found.' });
      return;
    }
    if (entry.type !== 'udhaar') {
      res.status(400).json({ error: 'Payments can only be recorded for udhaar entries.' });
      return;
    }

    const paidAmount = Math.min(entry.totalAmount, Math.max(0, entry.paidAmount ?? 0));
    const remainingAmount = Math.max(0, Math.round((entry.totalAmount - paidAmount) * 100) / 100);
    if (remainingAmount === 0) {
      res.status(400).json({ error: 'This udhaar is already fully paid.' });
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

  // Live payment status polling for 5-min UPI QR (never auto-marks Paid before confirmation)
  app.get('/api/khata/:id/status', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: 'Entry not found.' });
      return;
    }
    const paidAmount = entry.paidAmount ?? 0;
    const paid =
      entry.paymentMethod === 'cash' ||
      entry.paymentMethod === 'upi' ||
      (entry.totalAmount > 0 && paidAmount >= entry.totalAmount) ||
      /\(Paid via (Cashfree )?(UPI|Cash)/i.test(entry.description);
    res.json({ id: entry.id, totalAmount: entry.totalAmount, paidAmount, paid });
  });

  // Confirm Cash or UPI payment & auto-mark entry as Paid
  app.post('/api/payments/confirm', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { entryId, method, utr } = (req.body || {}) as {
      entryId?: string;
      method?: 'cash' | 'upi';
      utr?: string;
    };
    if (!entryId) {
      res.status(400).json({ error: 'entryId is required.' });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === entryId && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: 'Bill / Udhaar entry not found.' });
      return;
    }
    entry.paidAmount = entry.totalAmount;
    entry.paymentMethod = method === 'cash' ? 'cash' : 'upi';
    const label = method === 'cash' ? 'Cash' : 'UPI';
    const utrNote = utr && utr.trim() ? ` · UTR ${utr.trim()}` : '';
    if (!/\(Paid via /i.test(entry.description)) {
      entry.description = `${entry.description} (Paid via ${label}${utrNote})`;
    }
    saveDb();
    res.json({ ok: true, paid: true, entry });
  });

  // Cashfree: Create UPI QR Order
  app.post('/api/payments/cashfree/create', requireAuth, async (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { entryId, amount, customerName } = (req.body || {}) as {
      entryId?: string;
      amount?: number;
      customerName?: string;
    };
    if (!entryId || !amount || amount <= 0) {
      res.status(400).json({ ok: false, error: 'entryId and positive amount are required.' });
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
      customerPhone: user.phone,
    });
    res.json({ configured: true, ...result });
  });

  // Cashfree: Poll Order Status & Auto-Mark Entry Paid
  app.get('/api/payments/cashfree/status/:orderId', requireAuth, async (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const orderId = String(req.params.orderId);
    const entryId = typeof req.query.entryId === 'string' ? req.query.entryId : '';
    const cf = await fetchCashfreeOrderStatus(orderId);

    if (cf.paid && entryId) {
      const db = loadDb();
      const ownerId = getEffectiveBusinessOwnerId(db, user);
      const entry = db.khata.find((k) => k.id === entryId && k.userId === ownerId);
      if (entry) {
        entry.paidAmount = entry.totalAmount;
        if (!/\(Paid via /i.test(entry.description)) {
          entry.description = `${entry.description} (Paid via Cashfree UPI · ${orderId})`;
        }
        saveDb();
      }
    }

    res.json(cf);
  });

  // Cashfree: Payment Success Webhook
  app.post('/api/payments/cashfree/webhook', (req, res) => {
    const body = (req.body || {}) as {
      type?: string;
      data?: {
        order?: {
          order_id?: string;
          order_tags?: { entryId?: string };
        };
        payment?: { payment_status?: string };
      };
    };
    const status = body.data?.payment?.payment_status;
    const orderId = body.data?.order?.order_id || '';
    const entryId =
      body.data?.order?.order_tags?.entryId ||
      (orderId.startsWith('VF_') ? orderId.split('_')[1] : '');

    if ((status === 'SUCCESS' || body.type === 'PAYMENT_SUCCESS_WEBHOOK') && entryId) {
      const db = loadDb();
      const entry = db.khata.find((k) => k.id === entryId);
      if (entry) {
        entry.paidAmount = entry.totalAmount;
        if (!/\(Paid via /i.test(entry.description)) {
          entry.description = `${entry.description} (Paid via Cashfree UPI · ${orderId})`;
        }
        saveDb();
      }
    }
    res.json({ received: true });
  });

  // Site Materials
  app.get('/api/sites/materials', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    res.json({ materials: db.siteMaterials.filter((m) => m.userId === ownerId) });
  });

  app.patch('/api/sites/materials/:id', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const item = db.siteMaterials.find((m) => m.id === req.params.id && m.userId === ownerId);
    if (!item) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (req.body.status) item.status = req.body.status;
    saveDb();
    res.json({ material: item });
  });

  // Field Invoices
  app.get('/api/invoices', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    res.json({ invoices: db.invoices.filter((inv) => inv.userId === ownerId) });
  });

  // Staff SOPs & AI-Personalized Store Learning
  app.get('/api/sops', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const owner = db.users.find((u) => u.id === ownerId) || user;
    res.json({ sops: buildPersonalizedSops(db, owner) });
  });

  app.post('/api/sops', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    if (user.staffType === 'staff') {
      res.status(403).json({ error: 'Only business owners can add SOPs.' });
      return;
    }
    const { title, category, content } = req.body;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const sop = {
      id: `sop-${crypto.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      title: title || 'New SOP',
      category: category || 'General',
      content: content || '',
      updatedAt: new Date().toISOString(),
    };
    db.sops.unshift(sop);
    saveDb();
    res.status(201).json({ sop });
  });

  // Wholesaler Delivery Order Lists (separate log from inventory & khatabook)
  app.get('/api/wholesaler-orders', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    res.json({ orders: db.wholesalerOrders.filter((o) => o.userId === ownerId) });
  });

  app.post('/api/wholesaler-orders', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { wholesalerName, items, status } = req.body as {
      wholesalerName?: string;
      items?: Array<{ name: string; qty: number; unit: string; notes?: string }>;
      status?: 'draft' | 'confirmed' | 'sent';
    };
    if (!items || items.length === 0) {
      res.status(400).json({ error: 'At least one item is required for wholesaler order list.' });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const order = {
      id: `wo-${crypto.randomUUID().slice(0, 8)}`,
      userId: ownerId,
      wholesalerName: wholesalerName?.trim() || 'Preferred Wholesaler',
      items: items.map((i) => ({
        name: i.name.trim(),
        qty: Number(i.qty) || 1,
        unit: i.unit || 'pcs',
        notes: i.notes,
      })),
      status: status || ('confirmed' as const),
      date: todayISO(),
      createdAt: new Date().toISOString(),
    };
    db.wholesalerOrders.unshift(order);
    saveDb();
    res.status(201).json({ order });
  });

  // Profile Update (including Profile Picture & Discoverability)
  app.patch('/api/auth/profile', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { name, phone, email, businessName, avatarUrl, discoverable } = req.body as {
      name?: string;
      phone?: string;
      email?: string;
      businessName?: string;
      avatarUrl?: string | null;
      discoverable?: boolean;
    };
    const db = loadDb();
    const stored = db.users.find((u) => u.id === user.id);
    if (!stored) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (name !== undefined && name.trim()) stored.name = name.trim();
    if (phone !== undefined) stored.phone = phone.trim() || undefined;
    if (email !== undefined) stored.email = email.trim() || undefined;
    if (businessName !== undefined && businessName.trim()) stored.businessName = businessName.trim();
    if (avatarUrl !== undefined) stored.avatarUrl = avatarUrl ? avatarUrl.trim() : undefined;
    if (typeof discoverable === 'boolean') stored.discoverable = discoverable;
    saveDb();
    res.json({ user: sanitizeUser(stored) });
  });

  // Account & Data Deletion (GDPR / DPDP Compliance)
  app.delete('/api/auth/account', requireAuth, async (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    db.users = db.users.filter((u) => u.id !== user.id);
    db.inventory = db.inventory.filter((i) => i.userId !== user.id);
    db.khata = db.khata.filter((k) => k.userId !== user.id);
    db.siteMaterials = db.siteMaterials.filter((s) => s.userId !== user.id);
    db.invoices = db.invoices.filter((iv) => iv.userId !== user.id);
    db.sops = db.sops.filter((s) => s.userId !== user.id);
    db.wholesalerOrders = db.wholesalerOrders.filter((o) => o.userId !== user.id);
    db.wholesalerRequests = db.wholesalerRequests.filter(
      (r) => r.shopkeeperId !== user.id && r.wholesalerId !== user.id,
    );
    db.customerOrders = db.customerOrders.filter(
      (o) => o.customerId !== user.id && o.shopkeeperId !== user.id,
    );
    for (const [ip, rec] of Object.entries(db.ipSessions)) {
      if (rec.userId === user.id) delete db.ipSessions[ip];
    }
    saveDb();

    try {
      const { getSupabaseClient } = await import('./supabase.ts');
      const client = getSupabaseClient();
      if (client) {
        await client.from('vf_users').delete().eq('id', user.id);
      }
    } catch {
      // Ignore if Supabase not configured
    }

    res.json({ deleted: true });
  });

  // One-Click Email Unsubscribe
  app.get('/api/email/unsubscribe', (req, res) => {
    const email = typeof req.query.email === 'string' ? req.query.email : '';
    res.type('html').send(
      `<!doctype html><html><body style="font-family:sans-serif;background:#F5F1EA;color:#292820;padding:40px;text-align:center;">
        <div style="max-width:460px;margin:0 auto;background:#fff;padding:28px;border-radius:16px;border:1px solid #DFD4C7;">
          <h2 style="color:#294B38;margin-top:0;">Unsubscribed</h2>
          <p>${email ? `<strong>${email.replace(/</g, '&lt;')}</strong> has` : 'You have'} been unsubscribed from non-essential VaaniFlow emails.</p>
          <a href="/" style="display:inline-block;margin-top:12px;color:#294B38;font-weight:700;">Return to VaaniFlow</a>
        </div>
      </body></html>`,
    );
  });

  // Location Sharing (Shopkeeper & Wholesaler) + Google Maps Reverse Geocoding
  app.put('/api/location', requireAuth, async (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { latitude, longitude, address, locationShared, discoverable } = req.body as {
      latitude?: number;
      longitude?: number;
      address?: string;
      locationShared?: boolean;
      discoverable?: boolean;
    };
    const db = loadDb();
    const stored = db.users.find((u) => u.id === user.id);
    if (!stored) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    let resolvedAddress = address?.trim() || stored.address || '';
    const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
    if (!address && typeof latitude === 'number' && typeof longitude === 'number' && mapsKey) {
      try {
        const geoRes = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${mapsKey}`,
        );
        const geoJson = (await geoRes.json()) as {
          results?: Array<{ formatted_address?: string }>;
        };
        if (geoJson.results?.[0]?.formatted_address) {
          resolvedAddress = geoJson.results[0].formatted_address;
        }
      } catch {
        // Fallback silently to coordinates
      }
    }

    if (typeof latitude === 'number') stored.latitude = latitude;
    if (typeof longitude === 'number') stored.longitude = longitude;
    if (resolvedAddress) stored.address = resolvedAddress;
    if (typeof locationShared === 'boolean') stored.locationShared = locationShared;
    if (typeof discoverable === 'boolean') stored.discoverable = discoverable;
    saveDb();
    res.json({ user: sanitizeUser(stored) });
  });

  // Nearby Registered Wholesalers & 3km Shopkeepers (with opt-in visibility & approval gate)
  app.get('/api/wholesalers/nearby', requireAuth, async (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const filterType = req.query.type === 'shopkeepers' ? 'shopkeepers' : 'wholesalers';
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const db = loadDb();
    await refreshUsersFromSupabase(db);

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };

    const userCat = (user.subCategory || '').toLowerCase();
    const isGroceryLike = /kirana|grocery|fmcg|general|supermarket|provision/i.test(userCat);
    const acceptedPartnerIds = new Set(
      db.wholesalerRequests
        .filter(
          (r) =>
            r.shopkeeperId === user.id &&
            (r.status === 'accepted' || r.status === 'completed'),
        )
        .map((r) => r.wholesalerId),
    );

    const list = db.users
      .filter((u) => {
        if (u.id === user.id) return false;
        if (u.discoverable === false) return false;
        if (filterType === 'wholesalers') {
          if (u.role !== 'wholesaler') return false;
          if (hasCoords && typeof u.latitude === 'number' && typeof u.longitude === 'number') {
            return haversineKm(lat, lng, u.latitude, u.longitude) <= 5;
          }
          // Show discoverable wholesalers within 5km (or if location not pinned yet)
          return true;
        }
        // Nearby Shopkeepers within 3 km radius
        if (u.role !== 'shopkeeper') return false;
        if (hasCoords && typeof u.latitude === 'number' && typeof u.longitude === 'number') {
          return haversineKm(lat, lng, u.latitude, u.longitude) <= 3;
        }
        return true;
      })
      .map((u) => {
        const safe = sanitizeUser(u);
        const distanceKm =
          hasCoords && typeof u.latitude === 'number' && typeof u.longitude === 'number'
            ? haversineKm(lat, lng, u.latitude, u.longitude)
            : null;
        const contactApproved = filterType === 'wholesalers' || acceptedPartnerIds.has(u.id);
        return {
          ...safe,
          phone: contactApproved ? safe.phone : undefined,
          email: contactApproved ? safe.email : undefined,
          address: contactApproved ? safe.address : undefined,
          latitude: contactApproved ? safe.latitude : undefined,
          longitude: contactApproved ? safe.longitude : undefined,
          contactApproved,
          distanceKm,
        };
      })
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    res.json({ wholesalers: list });
  });

  // Shopkeeper <-> Wholesaler / Shopkeeper Contact & Location Reveal Requests
  app.post('/api/wholesalers/requests', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { wholesalerId, message, shareLocation, latitude, longitude, address } = req.body as {
      wholesalerId?: string;
      message?: string;
      shareLocation?: boolean;
      latitude?: number;
      longitude?: number;
      address?: string;
    };
    const db = loadDb();
    const target = db.users.find(
      (u) => u.id === wholesalerId && (u.role === 'wholesaler' || u.role === 'shopkeeper') && u.discoverable !== false,
    );
    if (!target) {
      res.status(404).json({ error: 'Registered partner not found or not accepting requests.' });
      return;
    }
    if (target.role === 'shopkeeper' && (!message || !message.trim())) {
      res.status(400).json({ error: 'Please provide a reason/item needed before contacting another shopkeeper.' });
      return;
    }

    const reqRecord = {
      id: `wr-${crypto.randomUUID().slice(0, 8)}`,
      shopkeeperId: user.id,
      shopkeeperName: user.name,
      shopkeeperBusiness: user.businessName,
      shopkeeperPhone: user.phone,
      shopkeeperEmail: user.email,
      shopkeeperCategory: user.subCategory,
      shopkeeperLat: shareLocation ? (latitude ?? user.latitude) : undefined,
      shopkeeperLng: shareLocation ? (longitude ?? user.longitude) : undefined,
      shopkeeperAddress: shareLocation ? (address ?? user.address) : undefined,
      wholesalerId: target.id,
      wholesalerBusiness: target.businessName,
      message: message?.trim() || 'Interested in bulk stock pricing & delivery.',
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.wholesalerRequests.unshift(reqRecord);
    saveDb();
    res.status(201).json({ request: reqRecord });
  });

  app.get('/api/wholesalers/requests', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const incoming = db.wholesalerRequests.filter((r) => r.wholesalerId === user.id);
    const sent = db.wholesalerRequests.filter((r) => r.shopkeeperId === user.id);
    const requests = user.role === 'wholesaler' ? incoming : sent;
    res.json({ requests, incoming, sent });
  });

  app.patch('/api/wholesalers/requests/:id', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const record = db.wholesalerRequests.find(
      (r) => r.id === req.params.id && r.wholesalerId === user.id,
    );
    if (!record) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }
    const { status } = req.body as { status?: 'pending' | 'accepted' | 'completed' };
    if (status) record.status = status;
    saveDb();
    res.json({ request: record });
  });

  // Switch Khatabook entry type/status (Udhaar / Paid Cash / Paid UPI / Sale)
  app.patch('/api/khata/:id/status', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    if (user.staffType === 'staff') {
      res.status(403).json({ error: 'Only business owners can change entry types.' });
      return;
    }
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const entry = db.khata.find((k) => k.id === req.params.id && k.userId === ownerId);
    if (!entry) {
      res.status(404).json({ error: 'Entry not found' });
      return;
    }
    const { mode } = req.body as { mode?: 'udhaar' | 'paid_cash' | 'paid_upi' | 'sale' };
    if (mode === 'udhaar') {
      entry.type = 'udhaar';
      entry.paidAmount = 0;
      entry.paymentMethod = 'udhaar';
    } else if (mode === 'paid_cash') {
      entry.type = 'sale';
      entry.paidAmount = entry.totalAmount;
      entry.paymentMethod = 'cash';
    } else if (mode === 'paid_upi') {
      entry.type = 'sale';
      entry.paidAmount = entry.totalAmount;
      entry.paymentMethod = 'upi';
    } else if (mode === 'sale') {
      entry.type = 'sale';
      entry.paidAmount = entry.totalAmount;
      entry.paymentMethod = entry.paymentMethod === 'udhaar' ? 'pending' : entry.paymentMethod || 'pending';
    }
    saveDb();
    res.json({ entry });
  });

  // Customer Hyperlocal Portal: Nearby Shops + Live Stock Check + Customer Orders
  app.get('/api/customer/shops', requireAuth, (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const db = loadDb();

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };

    const shops = db.users
      .filter((u) => {
        if (u.role !== 'shopkeeper' || u.discoverable === false) return false;
        if (hasCoords && typeof u.latitude === 'number' && typeof u.longitude === 'number') {
          return haversineKm(lat, lng, u.latitude, u.longitude) <= 5;
        }
        return true;
      })
      .map((u) => {
        const shopInventory = db.inventory.filter((inv) => inv.userId === u.id);
        const matchingItems = q
          ? shopInventory.filter((inv) => inv.name.toLowerCase().includes(q))
          : shopInventory.slice(0, 8);
        const distanceKm =
          hasCoords && typeof u.latitude === 'number' && typeof u.longitude === 'number'
            ? haversineKm(lat, lng, u.latitude, u.longitude)
            : null;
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
            inStock: it.stock > 0,
          })),
        };
      })
      .sort((a, b) => {
        const aInStock = a.matchingItems.some((m) => m.inStock) ? 0 : 1;
        const bInStock = b.matchingItems.some((m) => m.inStock) ? 0 : 1;
        if (aInStock !== bInStock) return aInStock - bInStock;
        return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
      });

    res.json({ shops });
  });

  app.post('/api/customer/orders', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const { shopkeeperId, items, deliveryType, paymentMethod, notes } = req.body as {
      shopkeeperId?: string;
      items?: Array<{ name: string; qty: number; unit: string; rate: number }>;
      deliveryType?: 'pickup' | 'delivery';
      paymentMethod?: 'cash' | 'upi';
      notes?: string;
    };
    if (!shopkeeperId || !items || items.length === 0) {
      res.status(400).json({ error: 'Shop and at least one item are required.' });
      return;
    }
    const db = loadDb();
    const shop = db.users.find((u) => u.id === shopkeeperId && u.role === 'shopkeeper');
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    const lineItems = items.map((it) => {
      const qty = Math.max(1, Number(it.qty) || 1);
      const rate = Math.max(0, Number(it.rate) || 0);
      return {
        name: it.name,
        qty,
        unit: it.unit || 'pcs',
        rate,
        amount: Math.round(qty * rate * 100) / 100,
      };
    });
    const totalAmount = Math.round(lineItems.reduce((s, i) => s + i.amount, 0) * 100) / 100;
    const order = {
      id: `co-${crypto.randomUUID().slice(0, 8)}`,
      customerId: user.id,
      customerName: user.name,
      customerPhone: user.phone,
      shopkeeperId: shop.id,
      shopkeeperBusiness: shop.businessName,
      items: lineItems,
      totalAmount,
      deliveryType: deliveryType || 'pickup',
      paymentMethod: paymentMethod || 'cash',
      notes: notes?.trim() || undefined,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.customerOrders.unshift(order);
    saveDb();
    res.status(201).json({ order });
  });

  app.get('/api/customer/orders', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const orders =
      user.role === 'customer'
        ? db.customerOrders.filter((o) => o.customerId === user.id)
        : db.customerOrders.filter((o) => o.shopkeeperId === ownerId);
    res.json({ orders });
  });

  app.patch('/api/customer/orders/:id', requireAuth, (req, res) => {
    const user = (req as express.Request & { user: StoredUser }).user;
    const db = loadDb();
    const ownerId = getEffectiveBusinessOwnerId(db, user);
    const order = db.customerOrders.find(
      (o) => o.id === req.params.id && o.shopkeeperId === ownerId,
    );
    if (!order) {
      res.status(404).json({ error: 'Customer order not found.' });
      return;
    }
    const { status } = req.body as { status?: 'pending' | 'accepted' | 'ready' | 'completed' };
    const prevStatus = order.status;
    if (status) order.status = status;

    if (status === 'completed' && prevStatus !== 'completed') {
      let totalCost = 0;
      for (const it of order.items) {
        const inv = db.inventory.find(
          (i) => i.userId === ownerId && i.name.toLowerCase() === it.name.toLowerCase(),
        );
        if (inv) {
          inv.stock = Math.max(0, inv.stock - it.qty);
          inv.updatedAt = new Date().toISOString();
          totalCost += inv.costPrice * it.qty;
        }
      }
      db.khata.unshift({
        id: `kh-${crypto.randomUUID().slice(0, 8)}`,
        userId: ownerId,
        type: 'sale',
        customerName: order.customerName,
        description: `Customer Portal Order (${order.deliveryType}, ${order.paymentMethod.toUpperCase()})`,
        items: order.items,
        totalAmount: order.totalAmount,
        paidAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        profitAmount: Math.round((order.totalAmount - totalCost) * 100) / 100,
        date: todayISO(),
        createdAt: new Date().toISOString(),
      });
    }

    saveDb();
    res.json({ order });
  });

  // Serve built frontend in production
  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const port = Number(process.env.PORT) || 4000;
  const app = createApp();
  app.listen(port, () => {
    console.log(`Vaani Flow API listening on http://localhost:${port}`);
  });
}
