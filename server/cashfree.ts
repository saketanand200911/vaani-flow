import crypto from 'node:crypto';

const API_VERSION = '2023-08-01';

export function getCashfreeConfig(): { clientId: string; clientSecret: string; baseUrl: string } | null {
  const clientId = process.env.CASHFREE_CLIENT_ID;
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET;
  if (!clientId || !clientSecret || clientId.startsWith('your-')) return null;

  const isSandbox = clientId.startsWith('TEST') || clientSecret.includes('_test_');
  return {
    clientId,
    clientSecret,
    baseUrl: isSandbox ? 'https://sandbox.cashfree.com/pg' : 'https://api.cashfree.com/pg',
  };
}

export async function createCashfreeUpiOrder(params: {
  entryId: string;
  amount: number;
  customerName?: string;
  customerPhone?: string;
}): Promise<{
  ok: boolean;
  orderId?: string;
  paymentSessionId?: string;
  qrPayload?: string;
  qrUrl?: string;
  mode?: 'sandbox' | 'production';
  error?: string;
}> {
  const cfg = getCashfreeConfig();
  if (!cfg) return { ok: false, error: 'Cashfree credentials not configured.' };

  const orderId = `VF_${params.entryId.replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}`;
  const cleanPhone = (params.customerPhone || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999';
  const amount = Math.max(1, Math.round(params.amount * 100) / 100);

  try {
    const orderRes = await fetch(`${cfg.baseUrl}/orders`, {
      method: 'POST',
      headers: {
        'x-client-id': cfg.clientId,
        'x-client-secret': cfg.clientSecret,
        'x-api-version': API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: 'INR',
        customer_details: {
          customer_id: `cust_${params.entryId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
          customer_name: params.customerName || 'Walk-in Customer',
          customer_phone: cleanPhone,
        },
        order_meta: {
          payment_methods: 'upi',
        },
        order_tags: {
          entryId: params.entryId,
        },
        order_note: `VaaniFlow Bill ${params.entryId}`,
      }),
    });

    const orderJson = (await orderRes.json().catch(() => ({}))) as {
      order_id?: string;
      payment_session_id?: string;
      message?: string;
    };

    if (!orderRes.ok || !orderJson.payment_session_id) {
      return {
        ok: false,
        error: orderJson.message || `Cashfree order failed (${orderRes.status})`,
      };
    }

    // Request UPI QR channel for the created session
    const sessionRes = await fetch(`${cfg.baseUrl}/orders/sessions`, {
      method: 'POST',
      headers: {
        'x-api-version': API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        payment_session_id: orderJson.payment_session_id,
        payment_method: {
          upi: {
            channel: 'qrcode',
          },
        },
      }),
    });

    const sessionJson = (await sessionRes.json().catch(() => ({}))) as {
      data?: {
        payload?: {
          qrcode?: string;
          default?: string;
        };
        url?: string;
      };
    };

    const qrPayload =
      sessionJson.data?.payload?.qrcode ||
      sessionJson.data?.payload?.default ||
      undefined;

    return {
      ok: true,
      orderId: orderJson.order_id || orderId,
      paymentSessionId: orderJson.payment_session_id,
      qrPayload,
      qrUrl: sessionJson.data?.url,
      mode: cfg.baseUrl.includes('sandbox') ? 'sandbox' : 'production',
    };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function fetchCashfreeOrderStatus(orderId: string): Promise<{
  paid: boolean;
  status: string;
}> {
  const cfg = getCashfreeConfig();
  if (!cfg) return { paid: false, status: 'UNCONFIGURED' };

  try {
    const res = await fetch(`${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}`, {
      headers: {
        'x-client-id': cfg.clientId,
        'x-client-secret': cfg.clientSecret,
        'x-api-version': API_VERSION,
      },
    });
    if (!res.ok) return { paid: false, status: `HTTP_${res.status}` };
    const json = (await res.json()) as { order_status?: string };
    const status = json.order_status || 'ACTIVE';
    return { paid: status === 'PAID', status };
  } catch {
    return { paid: false, status: 'ERROR' };
  }
}

export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestamp: string,
  signature: string,
): boolean {
  const cfg = getCashfreeConfig();
  if (!cfg || !timestamp || !signature) return false;
  const expected = crypto
    .createHmac('sha256', cfg.clientSecret)
    .update(`${timestamp}${rawBody}`)
    .digest('base64');
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
