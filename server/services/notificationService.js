import nodemailer from 'nodemailer';

export async function sendStatusNotification(db, { applicationId, recipientEmail, subject, body }) {
  if (!recipientEmail) return { sent: false, status: 'Skipped (no email)' };

  let status = 'Logged (SMTP not configured)';
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: { user, pass }
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || user,
        to: recipientEmail,
        subject,
        text: body
      });
      status = 'Sent';
    } catch (err) {
      status = `Failed: ${err.message}`;
    }
  }

  db.prepare(`
    INSERT INTO notification_logs (application_id, recipient_email, subject, body, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(applicationId || null, recipientEmail, subject, body, status);

  return { sent: status === 'Sent', status };
}
