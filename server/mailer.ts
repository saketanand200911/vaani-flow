import nodemailer from 'nodemailer';

export interface WelcomeEmailPayload {
  to: string;
  name: string;
  businessName: string;
  appUrl: string;
}

export interface EmailSendResult {
  sent: boolean;
  provider?: 'resend' | 'smtp';
  error?: string;
}

function buildWelcomeHtml({ to, name, businessName, appUrl }: WelcomeEmailPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const baseUrl = appUrl.replace(/\/+$/, '');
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
      VaaniFlow — Voice-First Business OS • <a href="${baseUrl}" style="color: #294B38;">${baseUrl}</a> • <a href="${unsubscribeUrl}" style="color: #59554E;">Unsubscribe</a>
    </p>
  </div>`;

  const text = `Namaste ${name}, welcome to VaaniFlow!\n\nYour workspace for ${businessName} is ready.\n\nOpen VaaniFlow & customize your workspace:\n${customizeUrl}\n\nVisit website: ${baseUrl}\nUnsubscribe: ${unsubscribeUrl}\n`;

  return { subject, html, text };
}

export async function sendWelcomeEmail(payload: WelcomeEmailPayload): Promise<EmailSendResult> {
  if (!payload.to) return { sent: false, error: 'Recipient email missing' };

  const { subject, html, text } = buildWelcomeHtml(payload);
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER || 'VaaniFlow <onboarding@vaaniflow.in>';

  // 1. Resend API if configured
  if (process.env.RESEND_API_KEY) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [payload.to], subject, html, text }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        console.warn('[mailer] Resend failed:', errBody);
        return { sent: false, provider: 'resend', error: errBody };
      }
      return { sent: true, provider: 'resend' };
    } catch (err) {
      return { sent: false, provider: 'resend', error: (err as Error).message };
    }
  }

  // 2. Nodemailer SMTP if configured
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({ from, to: payload.to, subject, html, text });
      return { sent: true, provider: 'smtp' };
    } catch (err) {
      console.warn('[mailer] SMTP failed:', (err as Error).message);
      return { sent: false, provider: 'smtp', error: (err as Error).message };
    }
  }

  console.info(
    `[mailer] Welcome email skipped (no RESEND_API_KEY or SMTP_* configured). Would send to ${payload.to} -> ${payload.appUrl.replace(/\/+$/, '')}/onboarding`,
  );
  return { sent: false, error: 'Email provider not configured' };
}
