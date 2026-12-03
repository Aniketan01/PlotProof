export function getAnalyticsSummary(db) {
  const apps = db.prepare('SELECT * FROM applications').all();
  const total = apps.length;
  const approved = apps.filter((a) => a.decision === 'Approved').length;
  const rejected = apps.filter((a) => a.decision === 'Rejected').length;
  const needsReview = apps.filter((a) => a.decision === 'Needs Review' || a.decision === 'Pending').length;
  const approvalRate = total > 0 ? Math.round((approved / total) * 100) : 0;

  // Applications per day
  const byDayMap = new Map();
  for (const a of apps) {
    const day = (a.created_at || '').slice(0, 10) || 'Unknown';
    byDayMap.set(day, (byDayMap.get(day) || 0) + 1);
  }
  const applicationsPerDay = Array.from(byDayMap.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Top rejection reasons
  const reasonMap = new Map();
  for (const a of apps) {
    const reasons = JSON.parse(a.rejection_reasons_json || '[]');
    for (const r of reasons) {
      const short = r.split(':')[0].trim();
      reasonMap.set(short, (reasonMap.get(short) || 0) + 1);
    }
  }
  const topRejectionReasons = Array.from(reasonMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Average processing time (hours) from created_at to updated_at
  let totalHours = 0;
  let processedCount = 0;
  for (const a of apps) {
    if (a.created_at && a.updated_at) {
      const diffMs = Math.max(0, new Date(a.updated_at).getTime() - new Date(a.created_at).getTime());
      totalHours += diffMs / (1000 * 60 * 60);
      processedCount++;
    }
  }
  const avgProcessingHours = processedCount > 0 ? Number((totalHours / processedCount).toFixed(1)) : 0;

  return {
    totalApplications: total,
    approved,
    rejected,
    needsReview,
    approvalRate,
    avgProcessingHours,
    applicationsPerDay,
    topRejectionReasons
  };
}
