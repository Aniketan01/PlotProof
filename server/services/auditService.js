import crypto from 'node:crypto';

const rowHash = (prev, r) => crypto.createHash('sha256')
  .update(JSON.stringify([prev, r.actor_name, r.actor_role, r.action, r.target_id ?? null, r.details ?? '', r.ip_address ?? '', r.created_at]))
  .digest('hex');

/** Every entry includes the fingerprint of the one before it, so edits and deletions show up. */
export function logAudit(db, { actorName = 'System', actorRole = 'system', action, targetId = null, details = '', ip = '127.0.0.1' }) {
  const prev = db.prepare('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1').get()?.entry_hash || '';
  const row = {
    actor_name: actorName, actor_role: actorRole, action, target_id: targetId, details, ip_address: ip,
    created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
  };
  db.prepare(`
    INSERT INTO audit_logs (actor_name, actor_role, action, target_id, details, ip_address, created_at, prev_hash, entry_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(row.actor_name, row.actor_role, row.action, row.target_id, row.details, row.ip_address, row.created_at, prev, rowHash(prev, row));
}

export function verifyAuditChain(db) {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id ASC').all();
  let prev = null;
  let checked = 0;
  for (const r of rows) {
    if (!r.entry_hash) {
      if (prev !== null) return { intact: false, checked, brokenAt: r.id };
      continue; // entries written before the chain existed
    }
    if ((prev !== null && r.prev_hash !== prev) || rowHash(r.prev_hash || '', r) !== r.entry_hash) {
      return { intact: false, checked, brokenAt: r.id };
    }
    prev = r.entry_hash;
    checked++;
  }
  return { intact: true, checked, brokenAt: null };
}

export function queryAuditLogs(db, { user = '', action = '', from = '', to = '' } = {}) {
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];

  if (user) {
    sql += ' AND LOWER(actor_name) LIKE ?';
    params.push(`%${String(user).toLowerCase()}%`);
  }
  if (action) {
    sql += ' AND LOWER(action) LIKE ?';
    params.push(`%${String(action).toLowerCase()}%`);
  }
  if (from) {
    sql += ' AND date(created_at) >= date(?)';
    params.push(String(from));
  }
  if (to) {
    sql += ' AND date(created_at) <= date(?)';
    params.push(String(to));
  }

  sql += ' ORDER BY id DESC LIMIT 200';
  return db.prepare(sql).all(...params);
}
