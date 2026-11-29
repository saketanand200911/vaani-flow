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

export function searchCatalog(query: string, limit = 15): CatalogProduct[] {
  const catalog = getGroceryCatalog();
  const q = query.trim().toLowerCase();
  if (!q) return catalog.slice(0, limit);

  const tokens = q.split(/\s+/).filter((t) => t.length >= 3 || tokensOrSingle(q));
  const scored: { item: CatalogProduct; score: number }[] = [];

  for (const item of catalog) {
    const nameLower = item.name.toLowerCase();
    const haystack = `${item.name} ${item.brand} ${item.category} ${item.subCategory}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (nameLower.includes(tok)) score += 3;
      else if (haystack.includes(tok)) score += 1;
    }
    if (score > 0) {
      if (nameLower.includes(q)) score += 4;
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
  const cleaned = spokenText
    .toLowerCase()
    .replace(/\b(\d+|packet|packets|pcs|kg|kilo|gram|g|aur|and|ke|ka|ki|ji|liye|naam|pe|udhaar|mein|daal|do)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 3) return null;
  const meaningfulTokens = cleaned.split(/\s+/).filter((t) => t.length >= 3);
  if (meaningfulTokens.length === 0) return null;

  const matches = searchCatalog(cleaned, 1);
  if (matches.length === 0) return null;

  const top = matches[0];
  const topNameBrand = `${top.name} ${top.brand}`.toLowerCase();
  const hasRealOverlap = meaningfulTokens.some((tok) => topNameBrand.includes(tok));
  return hasRealOverlap ? top : null;
}
