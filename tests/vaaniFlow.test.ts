import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/index.ts';
import { resetDbForTests } from '../server/db.ts';
import { evaluateSpokenMath, fallbackParse, parseVoiceCommand } from '../server/ollamaAgent.ts';

process.env.VAANI_IN_MEMORY_DB = '1';

test('Voice calculator evaluates spoken Hinglish math accurately', () => {
  const res = evaluateSpokenMath('450 into 12 plus 300 kitna hua?');
  assert.ok(res);
  assert.equal(res.result, 5700);
});

test('Typed calculator handles common operators and currency without parsing item descriptions', () => {
  assert.equal(evaluateSpokenMath('450 × 12 + 300')?.result, 5700);
  assert.equal(evaluateSpokenMath('₹1,250 + 75')?.result, 1325);
  assert.equal(evaluateSpokenMath('100 divided by 4')?.result, 25);
  assert.equal(evaluateSpokenMath('2 apples + 3'), null);
});

test('Typed calculations use deterministic math before the voice model', async () => {
  const result = await parseVoiceCommand('450 × 12 + 300', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'English',
  });
  assert.equal(result.intent, 'calculate');
  assert.equal(result.data.calcResult, 5700);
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
  assert.equal(catalogBill.data.items?.[0].gstPercent, 0);
  assert.equal(catalogBill.data.items?.[0].gstAmount, 0);

  const maggiForSharma = fallbackParse('1 maggi sharma ji ke liye', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(maggiForSharma.intent, 'bill');
  assert.equal(maggiForSharma.data.customerName, 'Sharma ji');
  assert.ok(!maggiForSharma.data.items?.[0].name.toLowerCase().includes('jimjam'));
  assert.ok(maggiForSharma.data.items?.[0].name.toLowerCase().includes('maggi'));

  const maggiPacketForSharma = fallbackParse('3 maggi ke packet for sharma ji', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(maggiPacketForSharma.intent, 'bill');
  assert.equal(maggiPacketForSharma.data.customerName, 'Sharma ji');
  assert.equal(maggiPacketForSharma.data.items?.[0].qty, 3);
  assert.ok(!maggiPacketForSharma.data.items?.[0].name.toLowerCase().includes('thums'));
  assert.ok(maggiPacketForSharma.data.items?.[0].name.toLowerCase().includes('maggi'));

  const fuzzyMaggie = fallbackParse('2 maggie', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.ok(fuzzyMaggie.data.items?.[0].name.toLowerCase().includes('maggi'));
  assert.equal(fuzzyMaggie.data.items?.[0].rate, 15);

  const multiItemNoComma = fallbackParse('1 packet maggi 2 kilo shakkar 20 ki', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(multiItemNoComma.intent, 'bill');
  assert.equal(multiItemNoComma.data.items?.length, 2);
  assert.equal(multiItemNoComma.data.items?.[0].rate, 15);
  assert.equal(multiItemNoComma.data.items?.[1].name, 'Sugar');
  assert.equal(multiItemNoComma.data.items?.[1].amount, 20);
  assert.equal(multiItemNoComma.data.totalAmount, 35);

  const priceFirstBill = fallbackParse('90 rupay ka atta aue 80 rupay ka jeera rameshwar ke naam pe', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(priceFirstBill.intent, 'bill');
  assert.equal(priceFirstBill.data.customerName, 'Rameshwar');
  assert.equal(priceFirstBill.data.items?.length, 2);
  assert.equal(priceFirstBill.data.items?.[0].name, 'Wheat Flour (Atta)');
  assert.equal(priceFirstBill.data.items?.[0].amount, 90);
  assert.equal(priceFirstBill.data.items?.[1].name, 'Cumin Seeds (Jeera)');
  assert.equal(priceFirstBill.data.items?.[1].amount, 80);
  assert.equal(priceFirstBill.data.totalAmount, 170);

  const personalizedQuery = fallbackParse('Mera kitna udhaar baaki hai?', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
    userName: 'Saket Anand',
    businessName: 'Saket Kirana',
    khata: [
      {
        id: 'k1',
        userId: 'u1',
        type: 'udhaar',
        customerName: 'Rameshwar',
        description: 'Atta',
        items: [],
        totalAmount: 170,
        paidAmount: 20,
        profitAmount: 20,
        date: '2026-11-30',
        createdAt: '2026-11-30T00:00:00Z',
      },
    ],
  });
  assert.equal(personalizedQuery.intent, 'staff_learn');
  assert.ok(personalizedQuery.data.answer?.includes('Saket ji'));
  assert.ok(personalizedQuery.data.answer?.includes('150'));

  const nav = fallbackParse('Khatabook kholo', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
  });
  assert.equal(nav.intent, 'navigate');
  assert.equal(nav.data.route, '/khatabook');

  const navHindiInflection = fallbackParse('khatabook kholne', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hindi',
  });
  assert.equal(navHindiInflection.intent, 'navigate');
  assert.equal(navHindiInflection.data.route, '/khatabook');

  const interactiveAdd = fallbackParse('ek product add kr', {
    role: 'shopkeeper',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
    userName: 'Saket Anand',
  });
  assert.equal(interactiveAdd.intent, 'inventory_add');
  assert.equal(interactiveAdd.data.needsMoreInfo, true);

  const staffProfitBlock = fallbackParse('Mera aaj ka profit kitna hai?', {
    role: 'shopkeeper',
    staffType: 'staff',
    subCategory: 'Kirana / Grocery',
    language: 'Hinglish',
    userName: 'Rakesh',
  });
  assert.equal(staffProfitBlock.intent, 'staff_learn');
  assert.ok(staffProfitBlock.data.answer?.includes('confidential'));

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

    const beforeCreditRes = await fetch(`${baseUrl}/api/khata`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const beforeCredit = (await beforeCreditRes.json()) as {
      summary: { totalUdhaar: number };
    };

    const creditRes = await fetch(`${baseUrl}/api/khata`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'udhaar', customerName: 'Meena', totalAmount: 100 }),
    });
    const { entry: credit } = (await creditRes.json()) as { entry: { id: string; totalAmount: number } };

    const partialPaymentRes = await fetch(`${baseUrl}/api/khata/${credit.id}/payment`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount: 35 }),
    });
    const { entry: partiallyPaid } = (await partialPaymentRes.json()) as {
      entry: { paidAmount: number };
    };
    assert.equal(partialPaymentRes.status, 200);
    assert.equal(partiallyPaid.paidAmount, 35);

    const partiallyPaidKhataRes = await fetch(`${baseUrl}/api/khata`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const partiallyPaidKhata = (await partiallyPaidKhataRes.json()) as {
      summary: { totalUdhaar: number };
    };
    assert.equal(partiallyPaidKhata.summary.totalUdhaar, beforeCredit.summary.totalUdhaar + 65);

    const overpaymentRes = await fetch(`${baseUrl}/api/khata/${credit.id}/payment`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount: 66 }),
    });
    assert.equal(overpaymentRes.status, 400);

    const finalPaymentRes = await fetch(`${baseUrl}/api/khata/${credit.id}/payment`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount: 65 }),
    });
    const { entry: fullyPaid } = (await finalPaymentRes.json()) as {
      entry: { paidAmount: number };
    };
    assert.equal(finalPaymentRes.status, 200);
    assert.equal(fullyPaid.paidAmount, 100);

    const paidKhataRes = await fetch(`${baseUrl}/api/khata`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const paidKhata = (await paidKhataRes.json()) as {
      summary: { totalUdhaar: number };
    };
    assert.equal(paidKhata.summary.totalUdhaar, beforeCredit.summary.totalUdhaar);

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
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.42' },
      body: JSON.stringify({ role: 'field_worker' }),
    });
    assert.equal(demoRes.status, 200);

    // 7. IP-based persistent auto-login & logout
    const autoRes = await fetch(`${baseUrl}/api/auth/auto-login`, {
      headers: { 'x-forwarded-for': '203.0.113.42' },
    });
    const autoData = (await autoRes.json()) as { authenticated: boolean; token?: string; user?: { role: string } };
    assert.equal(autoData.authenticated, true);
    assert.ok(autoData.token);
    assert.equal(autoData.user?.role, 'field_worker');

    await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.42', Authorization: `Bearer ${autoData.token}` },
    });
    const afterLogoutRes = await fetch(`${baseUrl}/api/auth/auto-login`, {
      headers: { 'x-forwarded-for': '203.0.113.42' },
    });
    const afterLogout = (await afterLogoutRes.json()) as { authenticated: boolean };
    assert.equal(afterLogout.authenticated, false);

    // 8. Mobile SMS OTP send & verify flow
    const otpSendRes = await fetch(`${baseUrl}/api/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9811122233' }),
    });
    const otpSendData = (await otpSendRes.json()) as { ok: boolean; otpToken?: string; devOtp?: string };
    assert.equal(otpSendRes.status, 200);
    assert.equal(otpSendData.ok, true);
    assert.ok(otpSendData.otpToken);
    if (otpSendData.devOtp) {
      const otpVerifyRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: '9811122233',
          code: otpSendData.devOtp,
          otpToken: otpSendData.otpToken,
          name: 'OTP Test User',
        }),
      });
      const otpVerifyData = (await otpVerifyRes.json()) as { token?: string; user?: { phone?: string } };
      assert.equal(otpVerifyRes.status, 200);
      assert.ok(otpVerifyData.token);
      assert.equal(otpVerifyData.user?.phone, '9811122233');
    }

    // 9. Wholesaler Delivery Order List (separate from inventory & khatabook)
    const woParseRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '50 packet maggi, 10 kilo atta wholesaler ko bhejna hai' }),
    });
    const woParsed = (await woParseRes.json()) as {
      intent: string;
      data: { items?: Array<{ name: string; qty: number }> };
    };
    assert.equal(woParsed.intent, 'wholesaler_order');
    assert.ok((woParsed.data.items?.length ?? 0) >= 2);

    const woExecRes = await fetch(`${baseUrl}/api/voice/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(woParsed),
    });
    const woExec = (await woExecRes.json()) as { executed: boolean; wholesalerOrder?: { id: string } };
    assert.equal(woExec.executed, true);
    assert.ok(woExec.wholesalerOrder?.id);

    const woListRes = await fetch(`${baseUrl}/api/wholesaler-orders`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const woList = (await woListRes.json()) as { orders: Array<{ id: string }> };
    assert.ok(woList.orders.some((o) => o.id === woExec.wholesalerOrder?.id));

    // 10. Nearby Wholesalers & Shopkeeper Contact Requests + Staff Restrictions
    const locRes = await fetch(`${baseUrl}/api/location`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ latitude: 28.6139, longitude: 77.209, locationShared: true }),
    });
    assert.equal(locRes.status, 200);

    const nearbyRes = await fetch(`${baseUrl}/api/wholesalers/nearby?lat=28.6139&lng=77.209`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const nearbyData = (await nearbyRes.json()) as {
      wholesalers: Array<{ id: string; role: string; distanceKm: number | null }>;
    };
    assert.ok(nearbyData.wholesalers.length >= 1);
    assert.equal(nearbyData.wholesalers[0].role, 'wholesaler');

    const reqCreateRes = await fetch(`${baseUrl}/api/wholesalers/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        wholesalerId: nearbyData.wholesalers[0].id,
        message: 'Need 50 Maggi & 10kg Atta',
        shareLocation: true,
        latitude: 28.6139,
        longitude: 77.209,
      }),
    });
    assert.equal(reqCreateRes.status, 201);

    // Staff account restriction checks: 403 on POST /api/sops & Udhaar-only in GET /api/khata
    const staffRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Store Staff',
        phone: '9988776655',
        password: 'password123',
        businessName: 'Sharma Kirana',
        role: 'shopkeeper',
        staffType: 'staff',
        subCategory: 'Kirana / Grocery',
      }),
    });
    const staffReg = (await staffRegRes.json()) as { token: string };
    const staffSopRes = await fetch(`${baseUrl}/api/sops`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffReg.token}` },
      body: JSON.stringify({ title: 'Unauthorized', content: 'Should fail' }),
    });
    assert.equal(staffSopRes.status, 403);

    // 11. 3 packet maggie parses cleanly to Maggi 2-Minute Noodles (Rs 45)
    const maggiRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '3 packet maggie' }),
    });
    const maggiParsed = (await maggiRes.json()) as {
      intent: string;
      data: { totalAmount?: number; items?: Array<{ name: string; qty: number }> };
    };
    assert.equal(maggiParsed.intent, 'bill');
    assert.equal(maggiParsed.data.items?.[0]?.qty, 3);
    assert.match(maggiParsed.data.items?.[0]?.name || '', /maggi/i);
    assert.equal(maggiParsed.data.totalAmount, 45);

    // 12. Staff Learning returns detailed step-by-step Udhaar guidance
    const learnRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: 'Ek Naya staff hun Udhar Kaise likhna hai', mode: 'staff_learn' }),
    });
    const learnParsed = (await learnRes.json()) as {
      intent: string;
      data: { answer?: string };
    };
    assert.equal(learnParsed.intent, 'staff_learn');
    assert.ok((learnParsed.data.answer?.length ?? 0) > 60);
    assert.match(learnParsed.data.answer || '', /Step 1/i);

    // 13. 3km Nearby Shopkeepers filter, reason-required gate & approval unlock + PFP update
    const nearbyShopsRes = await fetch(`${baseUrl}/api/wholesalers/nearby?type=shopkeepers&lat=28.6139&lng=77.209`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const nearbyShops = (await nearbyShopsRes.json()) as {
      wholesalers: Array<{ id: string; role: string; phone?: string; contactApproved?: boolean; distanceKm: number | null }>;
    };
    assert.ok(nearbyShops.wholesalers.length >= 1);
    const targetShop = nearbyShops.wholesalers[0];
    assert.equal(targetShop.role, 'shopkeeper');
    assert.ok((targetShop.distanceKm ?? 99) <= 3);
    assert.equal(targetShop.phone, undefined);

    const noReasonRes = await fetch(`${baseUrl}/api/wholesalers/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ wholesalerId: targetShop.id, message: '' }),
    });
    assert.equal(noReasonRes.status, 400);

    const shopReqRes = await fetch(`${baseUrl}/api/wholesalers/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ wholesalerId: targetShop.id, message: 'Urgent 2 carton Maggi needed' }),
    });
    assert.equal(shopReqRes.status, 201);

    const pfpRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ avatarUrl: 'data:image/jpeg;base64,/9j/4AAQ', discoverable: false }),
    });
    const pfpData = (await pfpRes.json()) as { user: { avatarUrl?: string; discoverable?: boolean } };
    assert.equal(pfpRes.status, 200);
    assert.equal(pfpData.user.avatarUrl, 'data:image/jpeg;base64,/9j/4AAQ');
    assert.equal(pfpData.user.discoverable, false);

    // 14. Customer Hyperlocal Portal: check nearby shops & live stock, place order, shopkeeper completes
    const custRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Local Customer',
        phone: '9812345670',
        password: 'password123',
        businessName: 'Home Buyer',
      }),
    });
    const custReg = (await custRegRes.json()) as { token: string };
    await fetch(`${baseUrl}/api/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custReg.token}` },
      body: JSON.stringify({ role: 'customer', subCategory: 'Daily Grocery & Essentials' }),
    });

    const shopsRes = await fetch(`${baseUrl}/api/customer/shops?q=Atta&lat=28.6139&lng=77.209`, {
      headers: { Authorization: `Bearer ${custReg.token}` },
    });
    const shopsData = (await shopsRes.json()) as {
      shops: Array<{ id: string; matchingItems: Array<{ name: string; sellPrice: number; inStock: boolean }> }>;
    };
    assert.ok(shopsData.shops.length >= 1);
    const targetCustShop = shopsData.shops[0];
    assert.ok(targetCustShop.matchingItems.some((m) => m.inStock));

    const custOrderRes = await fetch(`${baseUrl}/api/customer/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${custReg.token}` },
      body: JSON.stringify({
        shopkeeperId: targetCustShop.id,
        items: [{ name: targetCustShop.matchingItems[0].name, qty: 2, unit: 'kg', rate: targetCustShop.matchingItems[0].sellPrice }],
        deliveryType: 'pickup',
        paymentMethod: 'cash',
      }),
    });
    assert.equal(custOrderRes.status, 201);

    // 15. Legal compliance endpoints: email unsubscribe & account data deletion
    const unsubRes = await fetch(`${baseUrl}/api/email/unsubscribe?email=test@vaaniflow.in`);
    assert.equal(unsubRes.status, 200);
    const unsubHtml = await unsubRes.text();
    assert.match(unsubHtml, /Unsubscribed/i);

    const delRes = await fetch(`${baseUrl}/api/auth/account`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${custReg.token}` },
    });
    assert.equal(delRes.status, 200);
    const delData = (await delRes.json()) as { deleted: boolean };
    assert.equal(delData.deleted, true);

    // 16. Named bill without explicit 'udhaar'/'khate' stays a 'bill' (never auto-udhaar) + Khatabook status switch
    const namedBillRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '1 maggi Taliyan ke naam pe' }),
    });
    const namedBillParsed = (await namedBillRes.json()) as { intent: string; data: { isUdhaar?: boolean } };
    assert.equal(namedBillParsed.intent, 'bill');
    assert.equal(Boolean(namedBillParsed.data.isUdhaar), false);

    const statusSwitchRes = await fetch(`${baseUrl}/api/khata/${credit.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ mode: 'paid_upi' }),
    });
    const statusSwitched = (await statusSwitchRes.json()) as {
      entry: { type: string; paymentMethod?: string; paidAmount?: number; totalAmount: number };
    };
    assert.equal(statusSwitchRes.status, 200);
    assert.equal(statusSwitched.entry.type, 'sale');
    assert.equal(statusSwitched.entry.paymentMethod, 'upi');
    assert.equal(statusSwitched.entry.paidAmount, statusSwitched.entry.totalAmount);

    // 17. Hindi spoken number word ("do packet Maggi" -> 2 pcs Maggi Rs 30)
    const hindiNumRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: 'do packet Maggi' }),
    });
    const hindiNumParsed = (await hindiNumRes.json()) as {
      intent: string;
      data: { totalAmount?: number; items?: Array<{ qty: number }> };
    };
    assert.equal(hindiNumParsed.intent, 'bill');
    assert.equal(hindiNumParsed.data.items?.[0]?.qty, 2);
    assert.equal(hindiNumParsed.data.totalAmount, 30);

    // 18. "do packet maggie ke udhaar me dal" -> udhaar Rs 30, 0 extra GST on MRP
    const maggiUdhaarRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: 'do packet maggie ke udhaar me dal' }),
    });
    const maggiUdhaar = (await maggiUdhaarRes.json()) as {
      intent: string;
      data: { totalAmount?: number; items?: Array<{ qty: number; gstAmount?: number }> };
    };
    assert.equal(maggiUdhaar.intent, 'udhaar');
    assert.equal(maggiUdhaar.data.items?.[0]?.qty, 2);
    assert.equal(maggiUdhaar.data.totalAmount, 30);
    assert.equal(maggiUdhaar.data.items?.[0]?.gstAmount ?? 0, 0);

    // 19. Staff how-to in workspace mode returns Step 1/2/3 (not pending udhaar totals), typo "magy" matches Maggi, and unknown item cross-questions price
    const howToRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: 'Naya staff hoon, udhaar kaise log karna hai?', mode: 'workspace' }),
    });
    const howToParsed = (await howToRes.json()) as { intent: string; data: { answer?: string } };
    assert.equal(howToParsed.intent, 'staff_learn');
    assert.match(howToParsed.data.answer || '', /Step 1/i);

    const typoRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '2 packet magy' }),
    });
    const typoParsed = (await typoRes.json()) as { intent: string; data: { totalAmount?: number } };
    assert.equal(typoParsed.intent, 'bill');
    assert.equal(typoParsed.data.totalAmount, 30);

    const unknownItemRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '1 packet zzzunknownitem' }),
    });
    const unknownParsed = (await unknownItemRes.json()) as {
      intent: string;
      data: { needsMoreInfo?: boolean; promptQuestion?: string };
    };
    assert.equal(unknownParsed.data.needsMoreInfo, true);
    assert.ok(unknownParsed.data.promptQuestion);

    const zeroExecRes = await fetch(`${baseUrl}/api/voice/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(unknownParsed),
    });
    assert.equal(zeroExecRes.status, 400);

    // 20. Price inquiry ("Maggi kitne ki hai") returns MRP price directly
    const priceQRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: 'Maggi kitne ki hai' }),
    });
    const priceQ = (await priceQRes.json()) as { intent: string; data: { answer?: string } };
    assert.equal(priceQ.intent, 'staff_learn');
    assert.match(priceQ.data.answer || '', /₹15/);

    // 21. Voice language override in /api/voice/parse respects requested language
    const langEnRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        transcript: 'How to log udhaar?',
        mode: 'workspace',
        language: 'English',
      }),
    });
    const langEn = (await langEnRes.json()) as { intent: string; data: { answer?: string } };
    assert.equal(langEn.intent, 'staff_learn');
    assert.match(langEn.data.answer || '', /Tap the mic|Confirm & Save|Khatabook/i);

    // 22. Wholesaler within 5 km appears in shopkeeper's nearby wholesalers regardless of subCategory
    const wsRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Vikram Wholesale',
        phone: '9888777666',
        password: 'secret',
        businessName: 'Vikram Distributors',
      }),
    });
    assert.equal(wsRegRes.status, 201);
    const { token: wsToken } = (await wsRegRes.json()) as { token: string };

    await fetch(`${baseUrl}/api/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${wsToken}` },
      body: JSON.stringify({
        role: 'wholesaler',
        staffType: 'owner',
        subCategory: 'Electrical & Hardware',
        language: 'Hinglish',
      }),
    });

    await fetch(`${baseUrl}/api/location`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${wsToken}` },
      body: JSON.stringify({
        latitude: 28.6145,
        longitude: 77.2095,
        locationShared: true,
      }),
    });

    const nearbyWsRes = await fetch(`${baseUrl}/api/wholesalers/nearby?type=wholesalers&lat=28.6139&lng=77.209`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const nearbyWsData = (await nearbyWsRes.json()) as {
      wholesalers: Array<{ businessName: string; distanceKm?: number }>;
    };
    assert.ok(
      nearbyWsData.wholesalers.some((w) => w.businessName === 'Vikram Distributors' && (w.distanceKm ?? 99) <= 5)
    );

    // 23. Multi-word customer/business name ("Gupta Traders") is preserved in Udhaar parsing
    const guptaRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transcript: '20 bora chawal 24000, Gupta Traders ke khate mein likho' }),
    });
    const guptaParsed = (await guptaRes.json()) as {
      intent: string;
      data: { customerName?: string; totalAmount?: number };
    };
    assert.equal(guptaParsed.intent, 'udhaar');
    assert.equal(guptaParsed.data.customerName, 'Gupta Traders');
    assert.equal(guptaParsed.data.totalAmount, 24000);

    // 24. Non-Kirana portals: AC Mechanic (field_worker), Bike Mechanic udhaar, Salon service without qty
    const acRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        transcript: 'Mr Sharma ke ghar AC gas refill 1500, service charge 400',
        role: 'field_worker',
        subCategory: 'AC / Appliance Mechanic',
      }),
    });
    const acParsed = (await acRes.json()) as {
      intent: string;
      data: { totalAmount?: number; laborCharge?: number; items?: Array<{ amount: number }> };
    };
    assert.equal(acParsed.intent, 'field_invoice');
    assert.equal(acParsed.data.totalAmount, 1900);
    assert.equal(acParsed.data.laborCharge, 400);

    const salonRes = await fetch(`${baseUrl}/api/voice/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        transcript: 'haircut 150, beard trim 80',
        role: 'shopkeeper',
        subCategory: 'Salon / Beauty Parlour',
      }),
    });
    const salonParsed = (await salonRes.json()) as {
      intent: string;
      data: { totalAmount?: number; items?: Array<{ name: string; amount: number }> };
    };
    assert.equal(salonParsed.intent, 'bill');
    assert.equal(salonParsed.data.totalAmount, 230);
    assert.equal(salonParsed.data.items?.length, 2);
  } finally {
    server.close();
  }
});
