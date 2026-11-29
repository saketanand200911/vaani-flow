import crypto from 'node:crypto';

const OTP_SECRET =
  process.env.SESSION_SECRET ||
  'vaani-flow-stateless-token-secret-2026';

const RAPIDAPI_HOST = 'sms-verify3.p.rapidapi.com';

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (raw.trim().startsWith('+')) return `+${digits}`;
  return `+${digits}`;
}

export function extractLocalTenDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function signOtpChallenge(phone: string, code: string): string {
  const payloadObj = {
    phone: extractLocalTenDigits(phone),
    codeHash: crypto.createHash('sha256').update(code.trim()).digest('hex'),
    exp: Date.now() + 10 * 60 * 1000, // 10 minutes
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOtpChallenge(otpToken: string, phone: string, enteredCode: string): boolean {
  const parts = otpToken.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  if (sig.length !== expectedSig.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      phone: string;
      codeHash: string;
      exp: number;
    };
    if (Date.now() > parsed.exp) return false;
    if (parsed.phone !== extractLocalTenDigits(phone)) return false;
    const enteredHash = crypto.createHash('sha256').update(enteredCode.trim()).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(parsed.codeHash), Buffer.from(enteredHash));
  } catch {
    return false;
  }
}

export async function sendSmsOtp(rawPhone: string): Promise<{
  ok: boolean;
  otpToken?: string;
  phone: string;
  delivery: 'sms' | 'dev_fallback';
  devOtp?: string;
  error?: string;
}> {
  const phone = normalizeIndianPhone(rawPhone);
  const localDigits = extractLocalTenDigits(rawPhone);
  if (localDigits.length < 10) {
    return { ok: false, phone, delivery: 'dev_fallback', error: 'Enter a valid 10-digit mobile number.' };
  }

  const rapidKey = process.env.RAPIDAPI_SMS_KEY;
  if (rapidKey && !rapidKey.startsWith('your-')) {
    try {
      const res = await fetch(`https://${RAPIDAPI_HOST}/send-numeric-verify`, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'x-rapidapi-host': RAPIDAPI_HOST,
          'x-rapidapi-key': rapidKey,
        },
        body: JSON.stringify({ target: phone }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        verify_code?: string | number;
        code?: string | number;
        otp?: string | number;
        message?: string;
        error?: string;
      };

      const sentCode = data.verify_code ?? data.code ?? data.otp;
      if (res.ok && sentCode !== undefined && sentCode !== null) {
        const otpToken = signOtpChallenge(phone, String(sentCode));
        return { ok: true, otpToken, phone, delivery: 'sms' };
      }

      return {
        ok: false,
        phone,
        delivery: 'sms',
        error: data.message || data.error || `SMS provider error (${res.status})`,
      };
    } catch (err) {
      return {
        ok: false,
        phone,
        delivery: 'sms',
        error: (err as Error).message || 'Failed to reach SMS OTP provider.',
      };
    }
  }

  // Fallback for local/test environments without RAPIDAPI_SMS_KEY
  const fallbackCode = String(crypto.randomInt(100000, 999999));
  const otpToken = signOtpChallenge(phone, fallbackCode);
  return {
    ok: true,
    otpToken,
    phone,
    delivery: 'dev_fallback',
    devOtp: fallbackCode,
  };
}
