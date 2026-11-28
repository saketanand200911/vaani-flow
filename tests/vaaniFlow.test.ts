import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/index.ts';
import { resetDbForTests } from '../server/db.ts';
import { evaluateSpokenMath, fallbackParse } from '../server/ollamaAgent.ts';

process.env.VAANI_IN_MEMORY_DB = '1';

test('Voice calculator evaluates spoken Hinglish math accurately', () => {
  const res = evaluateSpokenMath('450 into 12 plus 300 kitna hua?');
  assert.ok(res);
  assert.equal(res.result, 5700);
});

test('Fallback parser handles Shopkeeper billing, Field Worker site materials, and Staff Learning', () => {
  const bill = fallbackParse('2 kilo aata 80, Rameshwar ke udhaar mein daal do', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(bill.intent, 'udhaar');
  assert.equal(bill.data.customerName, 'Rameshwar');

  const site = fallbackParse('Andheri site pe 2 copper pipe aur 1 capacitor kal mangwana hai', {
    role: 'field_worker',
    subCategory: 'AC / Appliance Mechanic',
    language: 'Hinglish',
  });
  assert.equal(site.intent, 'site_material');
  assert.equal(site.data.siteName, 'Andheri Site');
  assert.equal(site.data.dueDate, 'Tomorrow');

  const learn = fallbackParse('Naya staff hoon, udhaar kaise likhna hai?', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
    mode: 'staff_learn',
  });
  assert.equal(learn.intent, 'staff_learn');
  assert.ok(learn.data.answer && learn.data.answer.length > 10);

  const catalogBill = fallbackParse('2 Hide and Seek', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(catalogBill.intent, 'bill');
  assert.equal(catalogBill.data.totalAmount, 60);
  assert.equal(catalogBill.data.items?.[0].gstPercent, 18);
  assert.equal(catalogBill.data.items?.[0].gstAmount, 10.8);

  const nav = fallbackParse('Khatabook kholo', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(nav.intent, 'navigate');
  assert.equal(nav.data.route, '/khatabook');

  const lang = fallbackParse('Website Hindi mein karo', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(lang.intent, 'set_language');
  assert.equal(lang.data.uiLangCode, 'hi');

  const pdf = fallbackParse('PDF download karo', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(pdf.intent, 'download_pdf');
});

test('End-to-end API: register, voice onboarding, billing, khata date filter, field invoice & SOPs', async () => {
  resetDbForTests();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Register
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Suresh',
        phone: '9998887776',
        password: 'secret',
        businessName: 'Suresh Kirana',
      }),
    });
    assert.equal(regRes.status, 201);
    const { token } = (await regRes.json()) as { token: string };

    // 2. Onboarding
    const obRes = await fetch(`${baseUrl}/api/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        role: 'shopkeeper',
        staffType: 'owner',
        subCategory: 'Kirana / Grocery',
        language: 'Hinglish',
      }),
    });
    assert.equal(obRes.status, 200);

    // 3. Parse + Execute bill
    const parseRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '2 kilo aata 80, Rameshwar ke udhaar mein daal do' }),
    });
    const parsed = await parseRes.json();
    const execRes = await fetch(`${baseUrl}/api/voice/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(parsed),
    });
    const execData = (await execRes.json()) as { executed: boolean };
    assert.equal(execData.executed, true);

    // 4. Verify Khata date filter
    const today = new Date().toISOString().slice(0, 10);
    const khataRes = await fetch(`${baseUrl}/api/khata?date=${today}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const khataData = (await khataRes.json()) as { entries: unknown[] };
    assert.equal(khataData.entries.length, 1);

    // 5. Add Staff SOP
    const sopRes = await fetch(`${baseUrl}/api/sops`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: 'Opening Routine',
        category: 'Daily SOP',
        content: 'Clean counter and check low stock alerts at 8 AM.',
      }),
    });
    assert.equal(sopRes.status, 201);

    // 6. Google config & Demo login endpoints
    const gCfg = await fetch(`${baseUrl}/api/auth/google/config`);
    assert.equal(gCfg.status, 200);
    const demoRes = await fetch(`${baseUrl}/api/auth/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'field_worker' }),
    });
    assert.equal(demoRes.status, 200);
  } finally {
    server.close();
  }
});
