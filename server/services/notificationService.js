import nodemailer from 'nodemailer';

/** Sends one email. Returns { sent, reason } and never throws. */
export async function sendEmail(to, subject, text) {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, SMTP_FROM: from } = process.env;
  if (!host || !user || !pass) return { sent: false, reason: 'not-configured' };
  const port = Number(process.env.SMTP_PORT || 587);
  try {
    await nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }).sendMail({ from: from || user, to, subject, text });
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

export async function sendStatusNotification(db, { applicationId, recipientEmail, subject, body }) {
  if (!recipientEmail) return { sent: false, status: 'Skipped (no email)' };
  const result = await sendEmail(recipientEmail, subject, body);
  const status = result.sent ? 'Sent' : result.reason === 'not-configured' ? 'Logged (SMTP not configured)' : `Failed: ${result.reason}`;
  db.prepare(`
    INSERT INTO notification_logs (application_id, recipient_email, subject, body, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(applicationId || null, recipientEmail, subject, body, status);
  return { sent: result.sent, status };
}
