import fs from 'node:fs';
import path from 'node:path';

export interface CatalogProduct {
  name: string;
  brand: string;
  category: string;
  subCategory: string;
  packSizeG: string;
  priceInr: number;
  gstPercent?: number;
}

let cachedCatalog: CatalogProduct[] | null = null;

export function getGroceryCatalog(): CatalogProduct[] {
  if (cachedCatalog) return cachedCatalog;
  const filePath = path.resolve(process.cwd(), 'server', 'data', 'groceryCatalog.json');
  if (!fs.existsSync(filePath)) {
    cachedCatalog = [];
    return cachedCatalog;
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  cachedCatalog = JSON.parse(raw) as CatalogProduct[];
  return cachedCatalog;
}

const STOP_WORDS = new Set([
  'for', 'the', 'and', 'with', 'from', 'to', 'of', 'in', 'on', 'by',
  'ke', 'ka', 'ki', 'ko', 'se', 'me', 'mein', 'pe', 'par', 'liye', 'naam',
  'packet', 'packets', 'pcs', 'piece', 'pieces', 'kg', 'kilo', 'gram', 'gm',
  'aur', 'udhaar', 'bill', 'ji', 'bhai', 'bhaiya',
]);

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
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

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  return 1 - levenshtein(a, b) / maxLen;
}

const SYNONYMS: Record<string, string> = {
  maggie: 'maggi',
  magi: 'maggi',
  magy: 'maggi',
  maigi: 'maggi',
  biskit: 'biscuit',
  biscut: 'biscuit',
  biskut: 'biscuit',
  kurkurey: 'kurkure',
  laiz: 'lays',
  parley: 'parle',
  chay: 'tea',
  chai: 'tea',
  kafi: 'coffee',
  sabun: 'soap',
  makkhan: 'butter',
  dahi: 'curd',
  shampu: 'shampoo',
  colgate: 'toothpaste',
};

export function searchCatalog(query: string, limit = 15): CatalogProduct[] {
  const catalog = getGroceryCatalog();
  const q = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w) => SYNONYMS[w] || w)
    .join(' ');
  if (!q) return catalog.slice(0, limit);

  const tokens = q
    .split(/\s+/)
    .filter((t) => (t.length >= 3 || tokensOrSingle(q)) && !STOP_WORDS.has(t));
  if (tokens.length === 0) return [];

  const scored: { item: CatalogProduct; score: number }[] = [];

  const SPECIALTY_WORDS = ['cuppa', 'cup', 'korean', 'bbq', 'chilly', 'chicken', 'sauce', 'imli', 'special', 'nutri', 'atta', 'pazzta', 'oats'];
  const qLower = q.toLowerCase();

  for (const item of catalog) {
    const nameLower = item.name.toLowerCase();
    const brandLower = item.brand.toLowerCase();
    const nameWords = `${nameLower} ${brandLower}`.split(/[^a-z0-9]+/).filter(Boolean);
    let score = 0;

    for (const tok of tokens) {
      if (nameWords.includes(tok)) {
        score += 10;
      } else if (nameWords.some((w) => w.startsWith(tok) || (tok.length >= 4 && tokenSimilarity(tok, w) >= 0.78))) {
        score += 6;
      } else if (nameLower.includes(tok) && tok.length >= 4) {
        score += 3;
      }
    }

    if (score > 0) {
      if (nameLower.includes(qLower)) score += 5;
      // Prefer classic/2-minute standard pack unless user explicitly asked for a specialty variant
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

function tokensOrSingle(q: string): boolean {
  return !q.includes(' ') && q.length >= 2;
}

export function findBestCatalogMatch(spokenText: string): CatalogProduct | null {
  const tokens = spokenText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  if (tokens.length === 0) return null;
  const cleaned = tokens.join(' ');
  const matches = searchCatalog(cleaned, 1);
  return matches.length > 0 ? matches[0] : null;
}
