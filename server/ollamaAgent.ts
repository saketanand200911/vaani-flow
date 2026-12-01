import type {
  InventoryItem,
  KhataEntry,
  ModuleId,
  StaffSop,
  StaffType,
  SupportedLanguage,
  UserRole,
  VoiceIntentType,
  VoiceParseResult,
} from '../shared/types.ts';
import { findBestCatalogMatch, searchCatalog } from './catalog.ts';
import { getVoiceExamplesForTrade } from '../shared/tradeConfig.ts';

const OLLAMA_BASE_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const PREFERRED_MODEL = process.env.OLLAMA_MODEL || '';

export interface OllamaStatus {
  available: boolean;
  activeModel: string | null;
  models: string[];
  url: string;
}

export async function getOllamaStatus(): Promise<OllamaStatus> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return { available: false, activeModel: null, models: [], url: OLLAMA_BASE_URL };
    }
    const json = (await res.json()) as { models?: { name: string }[] };
    const models = (json.models ?? []).map((m) => m.name);
    let activeModel: string | null = null;

    if (PREFERRED_MODEL && models.includes(PREFERRED_MODEL)) {
      activeModel = PREFERRED_MODEL;
    } else if (models.find((m) => m.startsWith('vaaniflow'))) {
      activeModel = models.find((m) => m.startsWith('vaaniflow')) ?? null;
    } else if (models.find((m) => m.startsWith('qwen'))) {
      activeModel = models.find((m) => m.startsWith('qwen')) ?? null;
    } else if (models.find((m) => m.startsWith('mistral'))) {
      activeModel = models.find((m) => m.startsWith('mistral')) ?? null;
    } else if (models.find((m) => m.startsWith('llama3'))) {
      activeModel = models.find((m) => m.startsWith('llama3')) ?? null;
    } else if (models.length > 0) {
      activeModel = models[0];
    }

    return { available: true, activeModel, models, url: OLLAMA_BASE_URL };
  } catch {
    return { available: false, activeModel: null, models: [], url: OLLAMA_BASE_URL };
  }
}

export interface VoiceParseContext {
  role: UserRole;
  staffType?: StaffType;
  subCategory: string;
  language: SupportedLanguage;
  mode?: 'workspace' | 'onboarding' | 'staff_learn';
  sops?: StaffSop[];
  userName?: string;
  businessName?: string;
  inventory?: InventoryItem[];
  khata?: KhataEntry[];
}

function localizeMsg(
  lang: SupportedLanguage,
  hinglish: string,
  hindi: string,
  english: string,
): string {
  if (lang === 'Hindi') return hindi;
  if (lang === 'English') return english;
  return hinglish;
}

function parseControlCommand(
  transcript: string,
  context: VoiceParseContext,
): VoiceParseResult | null {
  const lower = transcript.toLowerCase().trim();

  if (/download.*(pdf|bill|invoice|rashid|parchi)|(pdf|bill|invoice|rashid|parchi).*download/i.test(lower)) {
    return {
      intent: 'download_pdf',
      engine: 'fallback',
      transcript,
      englishSummary: localizeMsg(
        context.language,
        'Latest bill PDF download kar raha hoon',
        'नवीनतम बिल PDF डाउनलोड कर रहा हूँ',
        'Downloading latest detailed bill PDF',
      ),
      confidence: 0.96,
      data: {},
    };
  }

  if (/(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada).*(?:mein|me|karo|kar|language|switch|change|set)|(?:language|bhasha).*(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|kannada)/i.test(lower)) {
    let uiLangCode: 'en' | 'hi' | 'mr' | 'ta' | 'te' | 'bn' | 'gu' | 'pa' | 'kn' = 'hi';
    if (/english/i.test(lower)) uiLangCode = 'en';
    else if (/marathi/i.test(lower)) uiLangCode = 'mr';
    else if (/tamil/i.test(lower)) uiLangCode = 'ta';
    else if (/telugu/i.test(lower)) uiLangCode = 'te';
    else if (/bengali/i.test(lower)) uiLangCode = 'bn';
    else if (/gujarati/i.test(lower)) uiLangCode = 'gu';
    else if (/punjabi/i.test(lower)) uiLangCode = 'pa';
    else if (/kannada/i.test(lower)) uiLangCode = 'kn';
    return {
      intent: 'set_language',
      engine: 'fallback',
      transcript,
      englishSummary: localizeMsg(
        context.language,
        'Website language badal raha hoon',
        'वेबसाइट की भाषा बदल रहा हूँ',
        'Switching website language',
      ),
      confidence: 0.96,
      data: { uiLangCode },
    };
  }

  const hasNavVerb = /\b(open|khol|kholo|kholna|kholne|khole|jao|ja|le chalo|chalo|dikhao|dikha|dikhaye|show|go to|launch|view)\b/i.test(lower);
  const hasBillingAmounts = /\d+\s*(?:rupay|rupya|rupaye|rs|kilo|kg|gm|g|packet)/i.test(lower);

  if (hasNavVerb && !hasBillingAmounts) {
    let route = '';
    if (/khatabook|khata\s*book|khata|udhaar|udhar|ledger|credit\s*book/i.test(lower)) route = '/khatabook';
    else if (/wholesaler\s*(?:order|list|delivery)|delivery\s*list|order\s*list/i.test(lower)) route = '/wholesaler-orders';
    else if (/(?:shopkeeper|incoming)\s*requests?|requests?\s*(?:page|portal|list)/i.test(lower)) route = '/wholesaler-requests';
    else if (/wholesalers?|aas\s*paas|nearby\s*wholesaler|distributors?/i.test(lower)) route = '/wholesalers';
    else if (/billing|bill\s*page|calculator|calc|hisab/i.test(lower)) route = '/billing';
    else if (/inventory|stock|samaan|maal|godown|products?/i.test(lower)) route = '/inventory';
    else if (/sites?|field/i.test(lower)) route = '/sites';
    else if (/invoices?|rashid|parchi|receipts?/i.test(lower)) route = '/invoices';
    else if (/learning|training|staff|sop|sikhao|guide/i.test(lower)) route = '/learning';
    else if (/settings?|customize|profile/i.test(lower)) route = '/settings';
    else if (/home|dashboard|main/i.test(lower)) route = '/dashboard';

    if (route) {
      const pageName = route.replace('/', '') || 'dashboard';
      return {
        intent: 'navigate',
        engine: 'fallback',
        transcript,
        englishSummary: localizeMsg(
          context.language,
          `${pageName} khol raha hoon`,
          `${pageName} खोल रहा हूँ`,
          `Opening ${pageName}`,
        ),
        confidence: 0.97,
        data: { route },
      };
    }
  }

  const firstName = context.userName ? context.userName.split(' ')[0] : 'Partner';
  if (
    context.staffType === 'staff' &&
    /\b(profit|munafa|fayda|loss|nuksan|nuksaan|margin|cost price|khareed|kamai|revenue|total sale)\b/i.test(
      lower,
    )
  ) {
    const answer = localizeMsg(
      context.language,
      `${firstName} ji, profit, loss aur cost price ki jaankari confidential hai aur sirf business owner ke liye hai. Aap stock, selling price, udhaar ya store SOPs ke baare mein pooch sakte hain.`,
      `${firstName} जी, लाभ, हानि और लागत मूल्य की जानकारी गोपनीय है और केवल व्यवसाय के मालिक के लिए है। आप स्टॉक, बिक्री मूल्य, उधार या स्टोर नियमों के बारे में पूछ सकते हैं।`,
      `${firstName} ji, profit, loss, and cost price details are confidential to the business owner. You can ask me about stock, selling prices, udhaar, or store SOPs.`,
    );
    return {
      intent: 'staff_learn',
      engine: 'fallback',
      transcript,
      englishSummary: answer,
      confidence: 0.98,
      data: { answer },
    };
  }

  return null;
}

const HINDI_NUM_MAP: Record<string, string> = {
  ek: '1',
  do: '2',
  teen: '3',
  char: '4',
  paanch: '5',
  panch: '5',
  che: '6',
  chhe: '6',
  saat: '7',
  aath: '8',
  nau: '9',
  das: '10',
  aadha: '0.5',
  adha: '0.5',
  dedh: '1.5',
  dhai: '2.5',
};

function normalizeHindiNumbers(text: string): string {
  // Convert Devanagari digits (०-९) to ASCII 0-9 and common Devanagari billing words to Hinglish
  const devanagariDigits = '०१२३४५६७८९';
  let out = text.replace(/[०-९]/g, (d) => String(devanagariDigits.indexOf(d)));
  out = out
    .replace(/रुपये|रुपए|रुपय/g, 'rupaye')
    .replace(/उधार/g, 'udhaar')
    .replace(/खाते|खाता/g, 'khate')
    .replace(/बिल/g, 'bill')
    .replace(/किलो/g, 'kilo')
    .replace(/पैकेट/g, 'packet')
    .replace(/बोरा/g, 'bora')
    .replace(/लिखो/g, 'likho')
    .replace(/करो/g, 'karo')
    .replace(/बताओ/g, 'batao')
    .replace(/कितने/g, 'kitne')
    .replace(/के\s+नाम\s+पे/g, 'ke naam pe');

  return out.replace(
    /(?<!\b(?:kar|kr|daal|dal|bhej|likh|de|le|jod)\s+)\b(ek|do|teen|char|paanch|panch|che|chhe|saat|aath|nau|das|aadha|adha|dedh|dhai)\b(?=\s+(?:kilo|kg|gram|gm|g|packet|packets|bora|carton|box|pcs|piece|litre|l|bottle|bottles|maggi|maggie|atta|aata|jeera|sugar|shakkar|cheeni|rice|chawal|oil|tel|milk|doodh|bread|egg|eggs|anda|ande)\b)/gi,
    (m) => HINDI_NUM_MAP[m.toLowerCase()] || m,
  );
}

export async function parseVoiceCommand(
  transcript: string,
  context: VoiceParseContext,
): Promise<VoiceParseResult> {
  const cleanTranscript = normalizeHindiNumbers(transcript.trim());
  const controlResult = parseControlCommand(cleanTranscript, context);
  if (controlResult) return controlResult;

  const mathResult = parseMathCommand(cleanTranscript, context);
  if (mathResult) return mathResult;

  // Deterministic billing/udhaar when all spoken items & amounts are cleanly parsed
  const deterministic = fallbackParse(cleanTranscript, context);
  if (
    (deterministic.intent === 'bill' || deterministic.intent === 'udhaar') &&
    deterministic.data.items &&
    deterministic.data.items.length > 0 &&
    deterministic.data.items.every((i) => i.amount > 0)
  ) {
    return deterministic;
  }
  if (context.mode === 'staff_learn' && deterministic.intent === 'staff_learn') {
    return deterministic;
  }
  if (deterministic.intent === 'inventory_add' && deterministic.data.needsMoreInfo) {
    return deterministic;
  }
  if (deterministic.intent === 'wholesaler_order' && deterministic.data.items && deterministic.data.items.length > 0) {
    return deterministic;
  }
  if (deterministic.intent === 'field_invoice' && (deterministic.data.totalAmount ?? 0) > 0) {
    return deterministic;
  }

  const applyPostGuards = (aiResult: VoiceParseResult): VoiceParseResult => {
    if (
      aiResult.intent === 'staff_learn' &&
      (!aiResult.data?.answer || aiResult.data.answer.trim().length < 30)
    ) {
      return deterministic;
    }
    const hasExplicitUdhaar = /\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(cleanTranscript);
    if ((aiResult.intent === 'udhaar' || aiResult.data?.isUdhaar) && !hasExplicitUdhaar) {
      aiResult.intent = 'bill';
      if (aiResult.data) aiResult.data.isUdhaar = false;
    }
    if (
      (aiResult.intent === 'bill' || aiResult.intent === 'udhaar') &&
      ((aiResult.data?.totalAmount ?? 0) <= 0 ||
        !aiResult.data?.items ||
        aiResult.data.items.length === 0 ||
        aiResult.data.items.some((i) => i.amount <= 0))
    ) {
      aiResult.data = {
        ...aiResult.data,
        needsMoreInfo: true,
        promptQuestion:
          'Is item ka rate/price kitna hai? Neeche price daalkar Confirm karein.',
      };
    }
    return aiResult;
  };

  // 1. Primary Smart Cloud AI: Gemini 2.5 Flash (replaces hallucinating Ollama when GEMINI_API_KEY is set)
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const geminiResult = await queryGemini(cleanTranscript, context, geminiKey);
      if (geminiResult) {
        return applyPostGuards(geminiResult);
      }
    } catch {
      // Fall back to local Ollama or deterministic parser
    }
  }

  // 2. Local Fallback AI: Ollama
  const status = await getOllamaStatus();

  if (status.available && status.activeModel) {
    try {
      const ollamaResult = await queryOllama(cleanTranscript, context, status.activeModel);
      if (ollamaResult) {
        return applyPostGuards(ollamaResult);
      }
    } catch {
      // Fall back cleanly to deterministic parser if Ollama times out or returns invalid JSON
    }
  }

  return deterministic;
}

function buildVoiceSystemPrompt(transcript: string, context: VoiceParseContext): string {
  const sopContext =
    context.sops && context.sops.length > 0
      ? context.sops.map((s) => `- [${s.category}] ${s.title}: ${s.content}`).join('\n')
      : 'No custom SOPs saved yet.';

  const catalogMatches = searchCatalog(transcript, 8);
  const catalogContext =
    catalogMatches.length > 0
      ? catalogMatches
          .map(
            (c) =>
              `- ${c.name} (${c.brand}, ${c.category}, ${c.packSizeG}g): ₹${c.priceInr}, MRP Inclusive`,
          )
          .join('\n')
      : 'No direct packaged catalog match.';

  const firstName = context.userName ? context.userName.split(' ')[0] : 'Partner';
  const inventoryContext =
    context.inventory && context.inventory.length > 0
      ? context.inventory
          .slice(0, 15)
          .map((i) => `- ${i.name}: ${i.stock} ${i.unit}, Sell ₹${i.sellPrice}`)
          .join('\n')
      : 'No inventory items added yet.';

  const pendingUdhaar = (context.khata ?? [])
    .filter((k) => k.type === 'udhaar')
    .reduce((sum, k) => sum + Math.max(0, k.totalAmount - (k.paidAmount ?? 0)), 0);
  const totalSales = (context.khata ?? [])
    .filter((k) => k.type === 'sale')
    .reduce((sum, k) => sum + k.totalAmount, 0);

  const isStaff = context.staffType === 'staff';
  const salesLine = isStaff
    ? `Pending Udhaar: ₹${pendingUdhaar} (Owner profit/loss/revenue is confidential — NEVER reveal to staff)`
    : `Total Sales Recorded: ₹${totalSales}, Pending Udhaar: ₹${pendingUdhaar}`;

  return `You are Vaani Flow's Core Multilingual Voice Agent for Indian small businesses, restaurants, wholesalers, and field workers.
Address the user respectfully by name ("${firstName} ji") when answering questions.
User: ${context.userName || 'Business Owner'} (${isStaff ? 'Store Staff' : 'Business Owner'}), Business: ${context.businessName || 'Shop'}, Role: ${context.role}, Trade: ${context.subCategory}, Preferred Language: ${context.language}, Mode: ${context.mode ?? 'workspace'}.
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

async function queryGemini(
  transcript: string,
  context: VoiceParseContext,
  apiKey: string,
): Promise<VoiceParseResult | null> {
  const systemPrompt = buildVoiceSystemPrompt(transcript, context);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: transcript }] }],
        generationConfig: {
          temperature: 0.05,
          responseMimeType: 'application/json',
        },
      }),
    },
  );
  clearTimeout(timer);

  if (!res.ok) return null;
  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  const parsed = JSON.parse(rawText) as Partial<VoiceParseResult>;
  if (!parsed.intent) return null;

  return {
    intent: parsed.intent,
    engine: 'gemini',
    model: 'gemini-2.5-flash',
    transcript,
    englishSummary: parsed.englishSummary || 'Voice command parsed',
    confidence: parsed.confidence ?? 0.94,
    data: parsed.data || {},
  };
}

async function queryOllama(
  transcript: string,
  context: VoiceParseContext,
  model: string,
): Promise<VoiceParseResult | null> {
  const sopContext =
    context.sops && context.sops.length > 0
      ? context.sops.map((s) => `- [${s.category}] ${s.title}: ${s.content}`).join('\n')
      : 'No custom SOPs saved yet.';

  const catalogMatches = searchCatalog(transcript, 8);
  const catalogContext =
    catalogMatches.length > 0
      ? catalogMatches
          .map(
            (c) =>
              `- ${c.name} (${c.brand}, ${c.category}, ${c.packSizeG}g): ₹${c.priceInr}, GST ${c.gstPercent ?? 12}%`,
          )
          .join('\n')
      : 'No direct packaged catalog match.';

  const firstName = context.userName ? context.userName.split(' ')[0] : 'Partner';
  const inventoryContext =
    context.inventory && context.inventory.length > 0
      ? context.inventory
          .slice(0, 15)
          .map((i) => `- ${i.name}: ${i.stock} ${i.unit}, Sell ₹${i.sellPrice}`)
          .join('\n')
      : 'No inventory items added yet.';

  const pendingUdhaar = (context.khata ?? [])
    .filter((k) => k.type === 'udhaar')
    .reduce((sum, k) => sum + Math.max(0, k.totalAmount - (k.paidAmount ?? 0)), 0);
  const totalSales = (context.khata ?? [])
    .filter((k) => k.type === 'sale')
    .reduce((sum, k) => sum + k.totalAmount, 0);

  const isStaff = context.staffType === 'staff';
  const salesLine = isStaff
    ? `Pending Udhaar: ₹${pendingUdhaar} (Owner profit/loss/revenue is confidential — NEVER reveal to staff)`
    : `Total Sales Recorded: ₹${totalSales}, Pending Udhaar: ₹${pendingUdhaar}`;

  const systemPrompt = `You are Vaani Flow's Core Multilingual Voice Agent for Indian small businesses and field workers.
Address the user respectfully by name ("${firstName} ji") when answering questions.
User: ${context.userName || 'Business Owner'} (${isStaff ? 'Store Staff' : 'Business Owner'}), Business: ${context.businessName || 'Shop'}, Role: ${context.role}, Trade: ${context.subCategory}, Preferred Language: ${context.language}, Mode: ${context.mode ?? 'workspace'}.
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
3. Understand BOTH "qty unit item price" (e.g. "2 kilo aata 80 rupaye") AND "price rupay ka item" (e.g. "90 rupay ka atta aur 80 rupay ka jeera rameshwar ke naam pe" -> Atta ₹90, Jeera ₹80, customerName: "Rameshwar", totalAmount: 170).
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
  const timer = setTimeout(() => controller.abort(), 12000);

  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      options: {
        temperature: 0.05,
        top_p: 0.85,
        num_predict: 450,
      },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: transcript },
      ],
    }),
  });
  clearTimeout(timer);

  if (!res.ok) return null;
  const payload = (await res.json()) as { message?: { content?: string } };
  const rawContent = payload.message?.content;
  if (!rawContent) return null;

  const parsed = JSON.parse(rawContent) as Partial<VoiceParseResult>;
  if (!parsed.intent) return null;

  const data = parsed.data || {};
  // Anti-hallucination guard: verify bill/udhaar items actually appear in transcript
  if ((parsed.intent === 'bill' || parsed.intent === 'udhaar') && Array.isArray(data.items)) {
    const lowerT = transcript.toLowerCase();
    const validItems = data.items.filter((item) => {
      if (!item?.name) return false;
      const tokens = item.name.toLowerCase().replace(/[()]/g, ' ').split(/\s+/).filter((w) => w.length >= 3);
      return tokens.some((tok) => lowerT.includes(tok) || (tok === 'wheat' && /aata|atta/.test(lowerT)) || (tok === 'cumin' && /jeera/.test(lowerT)) || (tok === 'sugar' && /cheeni/.test(lowerT)) || (tok === 'rice' && /chawal/.test(lowerT)));
    });
    if (data.items.length > 0 && validItems.length === 0) {
      return null; // Reject hallucinated items and fall back to deterministic parser
    }
    if (validItems.length > 0) {
      data.items = validItems;
      const sum = Math.round(validItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0) * 100) / 100;
      if (sum > 0) data.totalAmount = sum;
    }
  }

  let summary = parsed.englishSummary || transcript;
  if ((parsed.intent === 'bill' || parsed.intent === 'udhaar') && typeof data.totalAmount === 'number') {
    const label = parsed.intent === 'udhaar' || data.isUdhaar ? 'Udhaar' : 'Bill';
    summary = `${label} of ₹${data.totalAmount}${data.customerName ? ` for ${data.customerName}` : ''}`;
  }

  return {
    intent: parsed.intent as VoiceIntentType,
    engine: 'ollama',
    model,
    transcript,
    englishSummary: summary,
    confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.9,
    data,
  };
}

export function evaluateSpokenMath(input: string): { expression: string; result: number } | null {
  const normalized = input
    .toLowerCase()
    .replace(/kitna hua|kitna|total|calculate|hisab|batao|equals|=/g, '')
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/(\d)\s*x\s*(?=\d)/g, '$1*')
    .replace(/\b(into|guna|times|x|multiply by)\b/g, '*')
    .replace(/\b(plus|jod|add)\b/g, '+')
    .replace(/\b(minus|ghata|less)\b/g, '-')
    .replace(/\b(divide by|divided by|divide|bhag)\b/g, '/')
    .replace(/\b(rupees?|rs)\b\.?/g, ' ')
    .replace(/,/g, '')
    .replace(/[^0-9a-z+\-*/().\s]/g, ' ')
    .trim();

  if (
    !normalized ||
    /[a-z]/.test(normalized) ||
    /\d\s+\d/.test(normalized) ||
    !/\d/.test(normalized) ||
    !/[+\-*/]/.test(normalized)
  ) {
    return null;
  }

  try {
    // Safe arithmetic-only evaluation
    const sanitized = normalized.replace(/\s+/g, '');
    if (!/^[0-9+\-*/().]+$/.test(sanitized)) return null;
    const result = Function(`"use strict"; return (${sanitized})`)();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return { expression: sanitized, result: Math.round(result * 100) / 100 };
    }
  } catch {
    return null;
  }
  return null;
}

function parseMathCommand(
  transcript: string,
  context: VoiceParseContext,
): VoiceParseResult | null {
  if (context.mode === 'onboarding' || context.mode === 'staff_learn') return null;

  const math = evaluateSpokenMath(transcript);
  if (!math || /kilo|kg|gram|g\b|packet|bora|pipe|udhaar|site/i.test(transcript)) return null;

  return {
    intent: 'calculate',
    engine: 'fallback',
    transcript,
    englishSummary: `${math.expression} = ${math.result}`,
    confidence: 0.94,
    data: { expression: math.expression, calcResult: math.result },
  };
}

const HINDI_ENGLISH_DICT: Record<string, string> = {
  aata: 'Wheat Flour (Atta)',
  atta: 'Wheat Flour (Atta)',
  gehu: 'Wheat Flour (Atta)',
  chawal: 'Rice',
  cheeni: 'Sugar',
  sakkar: 'Sugar',
  shakar: 'Sugar',
  shakkar: 'Sugar',
  gud: 'Jaggery (Gud)',
  jeera: 'Cumin Seeds (Jeera)',
  tel: 'Cooking Oil',
  sarso: 'Mustard Oil',
  ghee: 'Desi Ghee',
  makkhan: 'Butter',
  paneer: 'Paneer',
  dahi: 'Curd (Dahi)',
  daal: 'Lentils (Dal)',
  dal: 'Lentils (Dal)',
  namak: 'Salt',
  haldi: 'Turmeric (Haldi)',
  mirch: 'Chilli Powder',
  mirchi: 'Chilli Powder',
  dhania: 'Coriander (Dhania)',
  masala: 'Spices (Masala)',
  besan: 'Gram Flour (Besan)',
  maida: 'Refined Flour (Maida)',
  suji: 'Semolina (Suji)',
  poha: 'Flattened Rice (Poha)',
  chai: 'Tea Powder',
  chaipatti: 'Tea Powder',
  'chai patti': 'Tea Powder',
  doodh: 'Milk',
  dudh: 'Milk',
  paani: 'Water Bottle',
  anda: 'Eggs',
  biskut: 'Biscuits',
  sabun: 'Bath Soap',
  surf: 'Detergent Powder',
  adrak: 'Ginger (Adrak)',
  lahsun: 'Garlic (Lahsun)',
  pyaaz: 'Onion (Pyaaz)',
  aloo: 'Potato (Aloo)',
  tamatar: 'Tomato (Tamatar)',
  gas: 'AC Gas Refill',
  'copper pipe': 'Copper Pipe',
  capacitor: 'Capacitor',
  switch: 'Electrical Switch',
  socket: 'Electrical Socket',
  mcb: 'MCB Breaker',
  wire: 'Electrical Wire',
  taar: 'Electrical Wire',
  bulb: 'LED Bulb',
  pankha: 'Ceiling Fan',
  motor: 'Motor',
  compressor: 'AC Compressor',
  pipe: 'PVC Pipe',
  tap: 'Water Tap',
  nal: 'Water Tap',
  valve: 'Valve',
};

function translateItemName(raw: string): string {
  const lower = raw.trim().toLowerCase();
  for (const [key, eng] of Object.entries(HINDI_ENGLISH_DICT)) {
    if (lower.includes(key)) return eng;
  }
  return raw
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fallbackParse(transcript: string, context: VoiceParseContext): VoiceParseResult {
  transcript = normalizeHindiNumbers(transcript);
  const lower = transcript.toLowerCase();

  // 0. Global Voice Navigation, Language Switch & PDF Download (Hands-Free Control)
  const controlResult = parseControlCommand(transcript, context);
  if (controlResult) return controlResult;

  // 1. Onboarding mode
  if (context.mode === 'onboarding') {
    let role: UserRole = context.role;
    if (/wholesal|distributor|thok/i.test(lower)) role = 'wholesaler';
    else if (/electric|plumb|ac|mechanic|field|site|carpenter|contractor|painter/i.test(lower)) role = 'field_worker';
    else if (/shop|kirana|dukaan|hardware|chemist|medical|store/i.test(lower)) role = 'shopkeeper';

    const staffType = /staff|helper|worker|apprentice|naya|junior/i.test(lower) ? 'staff' : 'owner';
    let subCategory = 'Kirana / Grocery';
    if (role === 'field_worker') {
      if (/ac/i.test(lower)) subCategory = 'AC / Appliance Mechanic';
      else if (/plumb/i.test(lower)) subCategory = 'Plumber';
      else if (/electric/i.test(lower)) subCategory = 'Electrician';
      else subCategory = 'Site Contractor';
    } else if (role === 'wholesaler') {
      subCategory = 'FMCG Distributor';
    } else if (/hardware/i.test(lower)) {
      subCategory = 'Hardware';
    } else if (/chemist|medical/i.test(lower)) {
      subCategory = 'Medical / Chemist';
    }

    const modules: ModuleId[] =
      role === 'field_worker'
        ? ['site_materials', 'field_invoice', 'calculator', 'staff_learning']
        : ['billing', 'calculator', 'inventory', 'khatabook', 'staff_learning'];

    return {
      intent: 'onboarding_profile',
      engine: 'fallback',
      transcript,
      englishSummary: `Configured workspace for ${role.replace('_', ' ')} (${subCategory})`,
      confidence: 0.88,
      data: {
        onboarding: { role, staffType, subCategory, language: context.language, modules },
      },
    };
  }

  // 2. Staff learning / Personalized Business Query / SOP question
  const firstName = context.userName ? context.userName.split(' ')[0] : 'Partner';
  const isGreeting = /^(hey|hi|hello|namaste|namaskar)\b/i.test(lower.trim()) && lower.trim().split(/\s+/).length <= 5;
  const isBusinessQuery =
    (/\b(udhaar|sale|sales|profit|stock|inventory|baaki|kitna|kitne|batao|how much|price|rate|daam|bhav)\b/i.test(lower) &&
      !/\b(naam|daal do|add kar|bill bana|rupay|rupaye|kaise|how to|log karna|likhna|steps|sikhao|naya staff)\b/i.test(lower) &&
      /\?|kitna|kitne|kitni|kya|batao|check|how|price|rate|daam|bhav/i.test(lower)) ||
    /\b(kitne\s+ki\s+hai|kitne\s+ka\s+hai|kya\s+rate\s+hai|price\s+kya\s+hai)\b/i.test(lower);

  if (isGreeting) {
    return {
      intent: 'staff_learn',
      engine: 'fallback',
      transcript,
      englishSummary: `Namaste ${firstName} ji!`,
      confidence: 0.95,
      data: {
        answer: `Namaste ${firstName} ji! Main ${context.businessName || 'aapke business'} ke liye ready hoon. Aap bill banane, udhaar likhne, stock check karne ya hisab ke liye bol sakte hain.`,
      },
    };
  }

  if (isBusinessQuery) {
    const khata = context.khata ?? [];
    const inv = context.inventory ?? [];
    const pendingUdhaar = khata
      .filter((k) => k.type === 'udhaar')
      .reduce((s, k) => s + Math.max(0, k.totalAmount - (k.paidAmount ?? 0)), 0);
    const totalSales = khata.filter((k) => k.type === 'sale').reduce((s, k) => s + k.totalAmount, 0);

    let answer = `${firstName} ji, ${context.businessName || 'aapki dukaan'} mein abhi total sales ₹${totalSales} aur pending udhaar ₹${pendingUdhaar} hai.`;
    const matchedInv = inv.find((item) =>
      lower.split(/\s+/).some((w) => w.length > 2 && item.name.toLowerCase().includes(w)),
    );
    const isExplicitPriceAsk = /\b(price|rate|daam|bhav|kitne\s+ki|kitne\s+ka)\b/i.test(lower) && !/\b(udhaar|baaki|sales|profit)\b/i.test(lower);
    const matchedCat = !matchedInv && isExplicitPriceAsk ? findBestCatalogMatch(lower) : null;
    if (matchedInv) {
      answer = `${firstName} ji, ${matchedInv.name} ka sell price ₹${matchedInv.sellPrice}/${matchedInv.unit} hai (Current stock: ${matchedInv.stock} ${matchedInv.unit}).`;
    } else if (matchedCat) {
      answer = `${firstName} ji, ${matchedCat.name} (${matchedCat.packSizeG}g) ka MRP ₹${matchedCat.priceInr} hai.`;
    } else if (/udhaar|baaki/i.test(lower)) {
      const topDebtors = khata
        .filter((k) => k.type === 'udhaar' && k.totalAmount - (k.paidAmount ?? 0) > 0)
        .slice(0, 3)
        .map((k) => `${k.customerName}: ₹${k.totalAmount - (k.paidAmount ?? 0)}`)
        .join(', ');
      answer = `${firstName} ji, total pending udhaar ₹${pendingUdhaar} hai.${topDebtors ? ` Top baaki: ${topDebtors}.` : ''}`;
    }

    return {
      intent: 'staff_learn',
      engine: 'fallback',
      transcript,
      englishSummary: answer,
      confidence: 0.92,
      data: { answer },
    };
  }

  if (
    context.mode === 'staff_learn' ||
    /kaise|how to|safety|steps|sikhao|naya staff|rule|standard rate/i.test(lower)
  ) {
    const matchingSop = context.sops?.find(
      (s) =>
        !/Live Store Catalog|Low-Stock/i.test(s.title) &&
        lower.split(/\s+/).some((w) => w.length > 3 && (s.title.toLowerCase().includes(w) || s.content.toLowerCase().includes(w))),
    );

    let answer: string;
    if (matchingSop) {
      answer = `${firstName} ji, ${matchingSop.title}: ${matchingSop.content}`;
    } else if (/udhaar|udhar|baaki|khata|credit/i.test(lower)) {
      answer = localizeMsg(
        context.language,
        `${firstName} ji, Udhaar likhne ke liye: Step 1: Mic button dabayein aur saaman + customer ka naam + "udhaar" bolein (jaise: "2 kilo aata Rameshwar ke udhaar mein daal do"). Step 2: Preview check karke "Confirm & Save" dabayein. Step 3: Jab customer paise wapas karein, toh Khatabook page par "Record" ya "Mark Paid" button se entry clear kar dein.`,
        `${firstName} जी, उधार लिखने के लिए: Step 1: माइक दबाकर सामान + ग्राहक का नाम + "उधार" बोलें (जैसे: "2 किलो आटा रामेश्वर के उधार में डाल दो")। Step 2: प्रिव्यू देखकर "Confirm & Save" दबाएं। Step 3: पैसे मिलने पर Khatabook पेज से "Record" या "Mark Paid" कर दें।`,
        `${firstName} ji, to log Udhaar (credit): Step 1: Tap the mic and speak the items, customer name, and "udhaar" (e.g., "2 kg atta for Rameshwar udhaar"). Step 2: Review the preview and tap "Confirm & Save". Step 3: When they pay later, open Khatabook and click "Record" or "Mark Paid".`,
      );
    } else if (/stock|inventory|samaan|add|godown/i.test(lower)) {
      answer = localizeMsg(
        context.language,
        `${firstName} ji, Stock / Inventory mein naya saaman jodne ke liye: Step 1: Mic dabayein aur "stock mein add kar do" bolein (jaise: "50 packet Maggi stock mein add kar do"). Step 2: Agar rate poocha jaye toh selling price batayein aur Confirm karein. Step 3: Stock apne aap Inventory page par update ho jayega.`,
        `${firstName} जी, स्टॉक जोड़ने के लिए: माइक दबाकर बोलें "50 packet Maggi stock mein add kar do", फिर Confirm करें।`,
        `${firstName} ji, to add stock: Tap the mic and say e.g. "Add 50 packets Maggi to stock", fill sell price if asked, and Confirm.`,
      );
    } else if (/wholesaler|order|delivery/i.test(lower)) {
      answer = localizeMsg(
        context.language,
        `${firstName} ji, Wholesaler ko order list bhejne ke liye Order List page par jayein ya mic se bolein: "50 packet maggi, 10 kilo atta wholesaler ko bhejna hai". Confirm karte hi alag log mein list save hogi aur PDF download ho jayega.`,
        `${firstName} जी, होलसेलर को ऑर्डर लिस्ट भेजने के लिए Order List पेज पर बोलें: "50 packet maggi, 10 kilo atta wholesaler ko bhejna hai", फिर PDF डाउनलोड करें।`,
        `${firstName} ji, to send a Wholesaler Order List: Open Order List or speak "50 packet maggi, 10 kilo atta for wholesaler", then Confirm & Download List PDF.`,
      );
    } else if (context.role === 'field_worker') {
      answer = `${firstName} ji — Step 1: Turn off main power supply before inspection. Step 2: Log required materials by site name. Step 3: Speak parts & service charge at the end to generate the English PDF invoice.`;
    } else {
      answer = localizeMsg(
        context.language,
        `${firstName} ji — Step 1: Mic button dabayein aur item + quantity Hinglish mein bolein (jaise: "3 packet maggi Sharma ji ke liye"). Step 2: Preview check karke "Confirm & Save" dabayein. Step 3: Payment ke liye Cash ya UPI QR select karein — bill aur stock dono apne aap update ho jayenge.`,
        `${firstName} जी — Step 1: माइक दबाकर आइटम और मात्रा बोलें। Step 2: प्रिव्यू देखकर "Confirm & Save" दबाएं। Step 3: Cash या UPI QR चुनें।`,
        `${firstName} ji — Step 1: Tap the mic and speak items + quantities. Step 2: Confirm & Save the preview. Step 3: Choose Cash or UPI QR to complete payment.`,
      );
    }

    return {
      intent: 'staff_learn',
      engine: 'fallback',
      transcript,
      englishSummary: answer,
      confidence: 0.9,
      data: { answer },
    };
  }

  // 3. Voice Calculator
  const mathResult = parseMathCommand(transcript, context);
  if (mathResult) return mathResult;

  // 3.5. Wholesaler Delivery Order List (separate from inventory & khatabook)
  const isWholesalerOrder =
    (/\b(wholesaler|distributor|supplier|godown\s*order|delivery\s*list|order\s*list)\b/i.test(lower) &&
      /\b(list|order|deliver|delivery|bhejna|bhejo|mangwana|chahiye|deni|dena|items?)\b/i.test(lower)) ||
    /\b(wholesaler\s+ko\s+(?:list|bhejna|bhejo|dena|deni)|delivery\s+list)\b/i.test(lower);
  if (isWholesalerOrder) {
    const cleanedOrder = transcript
      .replace(/^(?:wholesaler\s*(?:ko|order|delivery)?\s*(?:list|ke\s*liye)?[:\-\s]*)/i, '')
      .replace(/\b(?:wholesaler|distributor|supplier)\s*(?:ko|ke\s*liye)?\s*(?:bhejna\s*hai|bhejo|deni\s*hai|dena\s*hai|deliver\s*karna\s*hai|order\s*list)?/gi, '')
      .replace(/\s+(?=\d+(?:\.\d+)?\s*(?:kilo|kg|gram|gm|g|packet|packets|bora|carton|box|pcs|litre|l)\b)/gi, ', ')
      .trim();
    const orderClauses = cleanedOrder
      .split(/\s*(?:,|\band\b|\baur\b|&)\s*/i)
      .map((c) => c.trim())
      .filter(Boolean);
    const orderItems: Array<{ name: string; qty: number; unit: string; rate: number; amount: number }> = [];
    for (const clause of orderClauses) {
      const m = clause.match(/(\d+(?:\.\d+)?)\s*(kilo|kg|gram|gm|g|packet|packets|bora|carton|box|pcs|litre|l)?\s+([a-zA-Z0-9\s\-&]+)$/i);
      if (m) {
        const qty = Number(m[1]) || 1;
        const rawUnit = (m[2] || 'pcs').toLowerCase();
        const unit = rawUnit === 'kilo' ? 'kg' : rawUnit === 'packets' ? 'packet' : rawUnit;
        const rawName = m[3].trim();
        const matchedCat = findBestCatalogMatch(rawName);
        const name = matchedCat ? matchedCat.name : translateItemName(rawName);
        orderItems.push({ name, qty, unit, rate: matchedCat?.priceInr ?? 0, amount: 0 });
      }
    }
    if (orderItems.length > 0) {
      return {
        intent: 'wholesaler_order',
        engine: 'fallback',
        transcript,
        englishSummary: localizeMsg(
          context.language,
          `Wholesaler delivery list ready (${orderItems.length} items) — confirm & PDF download karein.`,
          `होलसेलर डिलीवरी लिस्ट तैयार है (${orderItems.length} आइटम) — कन्फर्म करें और PDF डाउनलोड करें।`,
          `Wholesaler delivery list ready (${orderItems.length} items) — confirm to save & download PDF.`,
        ),
        confidence: 0.92,
        data: {
          wholesalerName: 'Preferred Wholesaler',
          items: orderItems,
        },
      };
    }
  }

  // 4. Inventory Add (ONLY when explicit stock/inventory/add-product intent, never for normal bills)
  const hasExplicitAddPhrase =
    /\b(stock|inventory|godown)\b/i.test(lower) ||
    (/(?:add\s*kar(?:do|o)?|add\s*kr(?:do)?|jod\s*do|daal\s*do)/i.test(lower) &&
      !/\b(udhaar|khate|bill|for|ke liye|ke naam|rupay|rupaye|rs)\b/i.test(lower));
  if (hasExplicitAddPhrase && !/\b(udhaar|bill|site|naam\s+pe|for|ke liye)\b/i.test(lower)) {
    const match = transcript.match(/(\d+)\s*(packet|kg|kilo|pcs|piece|bora|carton|box)?\s+([a-zA-Z0-9&\s]+?)(?:\s+(?:stock|inventory|add|mein|me|at|₹|rs)|$)/i);
    const priceMatch = transcript.match(/(?:price|rate|rs\.?|₹|rupaye?)\s*(\d+)|(\d+)\s*(?:rupaye?|rs|₹)\s*(?:each|per|price|rate)?/i);
    const parsedPrice = priceMatch ? Number(priceMatch[1] || priceMatch[2]) : 0;
    const rawName = match?.[3]?.trim() || '';
    const isGenericPhrase = !rawName || /^(product|item|ek product|ek item|new product|new item|general item)$/i.test(rawName);

    if (isGenericPhrase || !match) {
      const promptQuestion = localizeMsg(
        context.language,
        `${firstName} ji, kaunsa product add karna hai? Uska naam, quantity aur sell price bataiye — ya neeche form mein bhar dijiye.`,
        `${firstName} जी, कौन-सा प्रोडक्ट जोड़ना है? उसका नाम, मात्रा और कीमत बताइए — या नीचे फॉर्म में भर दीजिए।`,
        `${firstName} ji, which product would you like to add? Tell me the name, quantity, and sell price — or fill them in below.`,
      );
      return {
        intent: 'inventory_add',
        engine: 'fallback',
        transcript,
        englishSummary: promptQuestion,
        confidence: 0.92,
        data: {
          needsMoreInfo: true,
          missingFields: ['name', 'qty', 'sellPrice'],
          promptQuestion,
          inventoryItem: { name: '', qty: 1, unit: 'pcs', sellPrice: 0 },
        },
      };
    }

    const qty = Number(match[1]);
    const unit = match[2] || 'pcs';
    const name = translateItemName(rawName);
    const catalogHit = findBestCatalogMatch(rawName);
    const sellPrice = parsedPrice || catalogHit?.priceInr || 0;

    if (sellPrice <= 0) {
      const promptQuestion = localizeMsg(
        context.language,
        `${firstName} ji, ${qty} ${unit} ${name} ka sell price (₹) kitna rakhna hai?`,
        `${firstName} जी, ${qty} ${unit} ${name} की बिक्री कीमत (₹) कितनी रखनी है?`,
        `${firstName} ji, what sell price (₹) should I set for ${qty} ${unit} of ${name}?`,
      );
      return {
        intent: 'inventory_add',
        engine: 'fallback',
        transcript,
        englishSummary: promptQuestion,
        confidence: 0.9,
        data: {
          needsMoreInfo: true,
          missingFields: ['sellPrice'],
          promptQuestion,
          inventoryItem: { name, qty, unit, sellPrice: 0 },
        },
      };
    }

    return {
      intent: 'inventory_add',
      engine: 'fallback',
      transcript,
      englishSummary: localizeMsg(
        context.language,
        `${qty} ${unit} ${name} (₹${sellPrice}/${unit}) inventory mein add kar raha hoon`,
        `${qty} ${unit} ${name} (₹${sellPrice}/${unit}) इन्वेंटरी में जोड़ रहा हूँ`,
        `Add ${qty} ${unit} of ${name} (₹${sellPrice}/${unit}) to inventory`,
      ),
      confidence: 0.9,
      data: { inventoryItem: { name, qty, unit, sellPrice } },
    };
  }

  // 5. Field Worker Site Material
  if (
    context.role === 'field_worker' &&
    (/site|mangwana|chahiye|order|needed|kal/i.test(lower) && !/invoice|bill|charge|service|mr\.?\s/i.test(lower))
  ) {
    const siteMatch = transcript.match(/([a-zA-Z]+)\s+site/i);
    const siteName = siteMatch ? `${siteMatch[1]} Site` : 'Main Site';
    const itemMatches = [...transcript.matchAll(/(\d+)\s+([a-zA-Z\s]+?)(?=,|aur|and|kal|mangwana|chahiye|$)/gi)];
    const items =
      itemMatches.length > 0
        ? itemMatches.map((m) => ({
            name: translateItemName(m[2]),
            qty: Number(m[1]),
            unit: 'pcs',
            rate: 0,
            amount: 0,
          }))
        : [{ name: 'Site Material', qty: 1, unit: 'pcs', rate: 0, amount: 0 }];

    return {
      intent: 'site_material',
      engine: 'fallback',
      transcript,
      englishSummary: `Log ${items.length} material(s) for ${siteName}`,
      confidence: 0.89,
      data: {
        siteName,
        items,
        materialStatus: /mangwana|order/i.test(lower) ? 'to_order' : 'needed',
        dueDate: /kal|tomorrow/i.test(lower) ? 'Tomorrow' : undefined,
      },
    };
  }

  // 6. Field Worker End-of-Job Invoice (skip to universal udhaar/billing if udhaar/khata is explicitly requested)
  if (context.role === 'field_worker' && !/\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(lower)) {
    const custMatch = transcript.match(/(?:mr\.?|mrs\.?|shri)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:ke ghar|site|ka|ki)/i);
    const customerName = custMatch ? custMatch[1] : 'Walk-in Customer';
    const bodyForItems = transcript.replace(/^.*?\b(?:ke ghar|site)\b\s*/i, '');
    const numberParts = [...bodyForItems.matchAll(/([a-zA-Z0-9\s/-]+?)\s+(\d{2,6})\b/gi)];

    let laborCharge = 0;
    const items = [];
    for (const part of numberParts) {
      let label = part[1].replace(/.*?(ke ghar|and|aur|,)/i, '').trim();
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
        const rate = Math.round((amt / qty) * 100) / 100;
        items.push({ name: translateItemName(label), qty, unit: 'job', rate, amount: amt });
      }
    }
    const itemsTotal = items.reduce((sum, i) => sum + i.amount, 0);
    const totalAmount = itemsTotal + laborCharge;

    if (totalAmount > 0) {
      return {
        intent: 'field_invoice',
        engine: 'fallback',
        transcript,
        englishSummary: `English PDF Invoice for ${customerName} (Total ₹${totalAmount})`,
        confidence: 0.9,
        data: {
          customerName,
          siteName: `${customerName} Residence`,
          items,
          laborCharge,
          totalAmount,
        },
      };
    }
  }

  // 7. Shopkeeper / Wholesaler Rush-Hour Billing & Udhaar
  const normalizedTranscript = transcript
    .replace(/\baue\b/gi, 'aur')
    .replace(/₹/g, ' rupay ')
    .replace(/\s+/g, ' ')
    .trim();
  const normLower = normalizedTranscript.toLowerCase();

  const NON_CUSTOMER_WORDS = /^(maggi|maggie|atta|aata|jeera|chawal|rice|cheeni|sugar|shakkar|dal|daal|namak|salt|haldi|mirch|besan|maida|suji|poha|oil|tel|milk|doodh|bread|butter|biscuit|biscuits|packet|packets|kilo|kg|gram|gm|g|pcs|litre|l|bottle|bora|carton|box|item|items|samaan|bill|udhaar|udhar|khata|khate|rupaye|rupees|rupay|rupee|rs|inr|ka|ki|ke|aur|and|for|to|of|mein|me|par|pe)$/i;
  const custSuffixMatch = normalizedTranscript.match(
    /([A-Za-z]+(?:\s+[A-Za-z]+){0,3})\s+(?:ke\s+liye|ke\s+naam(?:\s+pe)?|ke\s+udhaar|ke\s+udhar|ke\s+khate|ka\s+bill|ke\s+bill|ka\s+udhaar|ka\s+khata|ki\s+parchi)/i,
  );
  const custPrefixMatch = normalizedTranscript.match(
    /\b(?:for|to|under|customer)\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,3})\s*$/i,
  );
  const cleanCustomerPhrase = (phrase?: string): string | undefined => {
    if (!phrase) return undefined;
    const words = phrase.trim().split(/\s+/);
    while (words.length > 0 && NON_CUSTOMER_WORDS.test(words[0])) {
      words.shift();
    }
    if (!words.length) return undefined;
    const joined = words.join(' ');
    if (NON_CUSTOMER_WORDS.test(joined.replace(/\s+ji$/i, ''))) return undefined;
    return joined;
  };
  const validSuffixCust = cleanCustomerPhrase(custSuffixMatch?.[1]);
  const validPrefixCust = cleanCustomerPhrase(custPrefixMatch?.[1]);
  const rawCust = validSuffixCust || validPrefixCust;
  const customerName = rawCust
    ? rawCust
        .split(/\s+/)
        .map((w) => (w.toLowerCase() === 'ji' ? 'ji' : w.charAt(0).toUpperCase() + w.slice(1)))
        .join(' ')
    : /\b(udhaar|udhar|khate|credit|baaki|baki)\b/i.test(normLower)
      ? 'Regular Customer'
      : undefined;

  const isUdhaar = /\b(udhaar|udhar|khate|khata\s+mein|credit|baaki|baki)\b/i.test(normLower);

  // Strip leading "Mr Sharma ke ghar " prefix and trailing customer/udhaar phrase
  let itemsSection = normalizedTranscript.replace(/^(?:(?:mr\.?|mrs\.?|shri)\s+)?[A-Za-z]+(?:\s+[A-Za-z]+)?\s+(?:ke\s+ghar|ki\s+dukaan|ke\s+yahan)\s+/i, '');
  if (validSuffixCust) {
    const escapedCust = validSuffixCust.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    itemsSection = itemsSection.replace(
      new RegExp(`,?\\s*${escapedCust}\\s+(?:ke\\s+liye|ke\\s+naam(?:\\s+pe)?|ke\\s+udhaar|ke\\s+udhar|ke\\s+khate|ka\\s+bill|ke\\s+bill|ka\\s+udhaar|ka\\s+khata|ki\\s+parchi).*$`, 'i'),
      '',
    );
  }
  if (validPrefixCust) {
    itemsSection = itemsSection.replace(/,?\s*\b(?:for|to|under|customer)\s+[A-Za-z]+(?:\s+ji)?\s*$/i, '');
  }
  itemsSection = itemsSection
    .replace(/\s+(?:ke|ka|ki)?\s*(?:udhaar|udhar|khate|khata|credit|baaki|baki)\b.*$/i, '')
    .replace(/\s+(?=\d+(?:\.\d+)?\s*(?:kilo|kg|gram|gm|g|packet|packets|bora|pcs|litre|l)\b)/gi, ', ')
    .trim();

  const clauses = itemsSection
    .split(/\s*(?:,|\band\b|\baur\b|&)\s*/i)
    .map((c) => c.replace(/\s+(?:ki|ka|ke)\s*$/i, '').trim())
    .filter(Boolean);

  const LOOSE_ITEM_WORDS = /\b(jeera|aata|atta|chawal|rice|cheeni|sugar|dal|daal|namak|salt|haldi|mirch|besan|maida|suji|poha|oil|tel)\b/i;
  const items: Array<{
    name: string;
    qty: number;
    unit: string;
    rate: number;
    amount: number;
    gstPercent: number;
    gstAmount: number;
    brand?: string;
    category?: string;
  }> = [];

  for (const clause of clauses) {
    // Pattern A (price-first): "90 rupay ka atta", "80 rs ki jeera", "90 ka atta"
    const priceFirst = clause.match(
      /^(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?\s*(?:ka|ki|ke)\s+([a-zA-Z0-9&\s]{2,35})$/i,
    );
    // Pattern B1 (qty + item + ke/ka + unit): "3 maggi ke packet", "2 atta ka packet 80"
    const itemBeforeUnit = clause.match(
      /^(\d+(?:\.\d+)?)\s+([a-zA-Z0-9&\s]{2,30}?)\s+(?:ke|ka|ki)?\s*(packet|packets|pcs|piece|pieces|kilo|kg|bora|box|bottles?)(?:\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?)?$/i,
    );
    // Pattern B2 (qty + unit + item): "2 kilo aata 80 rupaye", "250g jeera 90", "3 packet maggi", "1 clutch plate 450"
    const qtyFirst = clause.match(
      /^(\d+(?:\.\d+)?)\s*(kilo|kg|gram|gm|g|packet|packets|bora|pcs|litre|l|plate|plates|cup|cups|job|jobs)?\s*([a-zA-Z&\s/-]{2,35}?)(?:\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?)?$/i,
    );
    // Pattern C (item/service + price without leading qty): "AC gas refill 1500", "service charge 400", "haircut 150", "oil change 350"
    const nameAndPrice = clause.match(
      /^([a-zA-Z][a-zA-Z0-9&\s/-]{1,38}?)\s+(\d+(?:\.\d+)?)\s*(?:rupaye?|rupya|rupees?|rs\.?)?$/i,
    );

    let qty = 1;
    let unit = 'pcs';
    let rawName = '';
    let explicitPrice: number | null = null;

    if (priceFirst) {
      explicitPrice = Number(priceFirst[1]);
      rawName = priceFirst[2].trim();
    } else if (itemBeforeUnit) {
      qty = Number(itemBeforeUnit[1]);
      rawName = itemBeforeUnit[2].trim();
      unit = itemBeforeUnit[3] || 'pcs';
      if (itemBeforeUnit[4]) explicitPrice = Number(itemBeforeUnit[4]);
    } else if (qtyFirst) {
      qty = Number(qtyFirst[1]);
      unit = qtyFirst[2] || 'pcs';
      rawName = qtyFirst[3].trim();
      if (qtyFirst[4]) explicitPrice = Number(qtyFirst[4]);
    } else if (nameAndPrice) {
      qty = 1;
      unit = 'pcs';
      rawName = nameAndPrice[1].trim();
      explicitPrice = Number(nameAndPrice[2]);
    } else {
      continue;
    }

    if (!rawName || /^(udhaar|khate|mein|rupaye?|rs|plus|into)$/i.test(rawName)) continue;

    const isLoose = LOOSE_ITEM_WORDS.test(rawName) || /^(kg|kilo|gram|gm|g)$/i.test(unit);
    const invHit = (context.inventory ?? []).find((inv) =>
      inv.name.toLowerCase().includes(rawName.toLowerCase()),
    );
    const catalogHit = !isLoose && !invHit ? findBestCatalogMatch(rawName) : null;
    const unitRate =
      explicitPrice !== null
        ? Math.round((explicitPrice / qty) * 100) / 100
        : invHit
          ? invHit.sellPrice
          : catalogHit
            ? catalogHit.priceInr
            : 0;
    const explicitAmount =
      explicitPrice !== null ? explicitPrice : Math.round(unitRate * qty * 100) / 100;
    // Packaged retail MRP items already include GST (do not add extra GST on top of ₹15 MRP)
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
      category: isLoose ? 'Loose Kirana Item' : catalogHit?.category,
    });
  }

  const fallbackTotal = Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100;
  const unpriced = items.filter((i) => i.amount <= 0);
  const needsPrice = items.length === 0 || unpriced.length > 0 || fallbackTotal <= 0;
  const tradeSample = getVoiceExamplesForTrade(context.role, context.subCategory)[0] || '2 kilo aata 80 rupaye';
  const promptQuestion = needsPrice
    ? unpriced.length > 0
      ? `${unpriced.map((u) => u.name).join(', ')} ka rate/price kitna hai? Neeche price daalkar Confirm karein.`
      : `Item aur uska rate/price batayein (jaise: "${tradeSample}").`
    : undefined;

  return {
    intent: isUdhaar ? 'udhaar' : 'bill',
    engine: 'fallback',
    transcript,
    englishSummary: needsPrice
      ? promptQuestion!
      : `${isUdhaar ? 'Udhaar' : 'Bill'} of ₹${fallbackTotal}${customerName ? ` for ${customerName}` : ''}`,
    confidence: needsPrice ? 0.65 : 0.92,
    data: {
      items,
      customerName,
      isUdhaar,
      totalAmount: fallbackTotal,
      needsMoreInfo: needsPrice,
      promptQuestion,
    },
  };
}
