/**
 * SMS delivery through an HTTPS gateway. Indian SMS needs a DLT-registered sender and template,
 * so the gateway URL and token come from the provider you register with.
 */
export const smsConfigured = () => !!process.env.SMS_WEBHOOK_URL;

export async function sendSms(phone, message) {
  if (!smsConfigured()) return { sent: false, reason: 'not-configured' };
  try {
    const res = await fetch(process.env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN || ''}` },
      body: JSON.stringify({ to: `+91${phone}`, message, templateId: process.env.SMS_DLT_TEMPLATE_ID || undefined }),
      signal: AbortSignal.timeout(10000)
    });
    return { sent: res.ok, reason: res.ok ? null : `gateway-${res.status}` };
  } catch {
    return { sent: false, reason: 'gateway-unreachable' };
  }
}
