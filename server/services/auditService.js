export function logAudit(db, { actorName = 'System', actorRole = 'system', action, targetId = null, details = '', ip = '127.0.0.1' }) {
  db.prepare(`
    INSERT INTO audit_logs (actor_name, actor_role, action, target_id, details, ip_address)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actorName, actorRole, action, targetId, details, ip);
}

export function queryAuditLogs(db, { user = '', action = '', from = '', to = '' } = {}) {
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];

  if (user) {
    sql += ' AND LOWER(actor_name) LIKE ?';
    params.push(`%${user.toLowerCase()}%`);
  }
  if (action) {
    sql += ' AND LOWER(action) LIKE ?';
    params.push(`%${action.toLowerCase()}%`);
  }
  if (from) {
    sql += ' AND date(created_at) >= date(?)';
    params.push(from);
  }
  if (to) {
    sql += ' AND date(created_at) <= date(?)';
    params.push(to);
  }

  sql += ' ORDER BY id DESC LIMIT 200';
  return db.prepare(sql).all(...params);
}
