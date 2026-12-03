import { describe, it, expect } from 'vitest';
import { getDb } from '../server/db/database.js';
import { seedDatabase } from '../server/db/seed.js';
import { logAudit, queryAuditLogs } from '../server/services/auditService.js';
import { sendStatusNotification } from '../server/services/notificationService.js';

describe('Phase 3 — Audit Log & Notifications', () => {
  it('records and filters audit logs by user and action', () => {
    const db = getDb(':memory:');
    seedDatabase(db);

    logAudit(db, {
      actorName: 'Sub-Registrar Kulkarni',
      actorRole: 'officer',
      action: 'OFFICER_APPROVED',
      targetId: 'APP-2026-001',
      details: 'Approved after review',
      ip: '127.0.0.1'
    });
    logAudit(db, {
      actorName: 'Anand Verma',
      actorRole: 'buyer',
      action: 'VERIFY_APPLICATION',
      targetId: 'APP-2026-001',
      details: 'Score 94%',
      ip: '127.0.0.1'
    });

    const byUser = queryAuditLogs(db, { user: 'kulkarni' });
    expect(byUser).toHaveLength(1);
    expect(byUser[0].action).toBe('OFFICER_APPROVED');

    const byAction = queryAuditLogs(db, { action: 'VERIFY' });
    expect(byAction).toHaveLength(1);
    expect(byAction[0].actor_name).toBe('Anand Verma');
  });

  it('logs status notifications gracefully when SMTP is unconfigured', async () => {
    const db = getDb(':memory:');
    seedDatabase(db);

    const res = await sendStatusNotification(db, {
      applicationId: 'APP-2026-001',
      recipientEmail: 'anand@citizen.in',
      subject: 'Status Updated',
      body: 'Application Approved'
    });
    expect(res.status).toContain('Logged');
    const rows = db.prepare('SELECT * FROM notification_logs').all();
    expect(rows).toHaveLength(1);
    expect(rows[0].recipient_email).toBe('anand@citizen.in');
  });
});
