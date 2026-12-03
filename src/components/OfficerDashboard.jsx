import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, XCircle, MessageSquare, FilePlus2, History, Eye, BarChart3 } from 'lucide-react';
import AnalyticsDashboard from './AnalyticsDashboard';

const DOC_TYPES = [
  'buyer_id', 'seller_id', 'sale_deed', 'ec', 'tax_receipt', 'khata_rtc', 'sale_agreement'
];

export default function OfficerDashboard({ currentUser }) {
  const { t } = useTranslation();
  const [applications, setApplications] = useState([]);
  const [apiError, setApiError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('review'); // 'review' | 'audit'
  const [selectedDocId, setSelectedDocId] = useState(null);

  // Officer tools state
  const [commentText, setCommentText] = useState('');
  const [reqDocs, setReqDocs] = useState([]);
  const [reqNote, setReqNote] = useState('');

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditUser, setAuditUser] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditFrom, setAuditFrom] = useState('');

  const loadApps = async () => {
    setApiError(null);
    try {
      const res = await fetch('/api/applications');
      if (res.ok) {
        const data = await res.json();
        setApplications(data);
        if (selected) {
          const updated = data.find((a) => a.id === selected.id);
          if (updated) setSelected(updated);
        } else if (data.length > 0) {
          setSelected(data[0]);
        }
      } else {
        setApiError(`API error (${res.status}). Start backend via npm run dev.`);
      }
    } catch {
      setApiError('Cannot reach backend API (port 5000). Run: npm run dev');
    }
  };

  const loadAuditLogs = async () => {
    const params = new URLSearchParams();
    if (auditUser) params.set('user', auditUser);
    if (auditAction) params.set('action', auditAction);
    if (auditFrom) params.set('from', auditFrom);
    const res = await fetch(`/api/audit-logs?${params.toString()}`);
    if (res.ok) setAuditLogs(await res.json());
  };

  useEffect(() => {
    loadApps();
    loadAuditLogs();
  }, []);

  const handleDecision = async (appId, decision) => {
    const reason = decision === 'Rejected' ? 'Rejected by Sub-Registrar Officer after review' : null;
    await fetch(`/api/applications/${appId}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, reason, officerName: currentUser?.name || 'Sub-Registrar Officer' })
    });
    await loadApps();
    await loadAuditLogs();
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!selected || !commentText.trim()) return;
    await fetch(`/api/applications/${selected.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: currentUser?.name || 'Sub-Registrar Officer',
        authorRole: 'officer',
        comment: commentText
      })
    });
    setCommentText('');
    await loadApps();
    await loadAuditLogs();
  };

  const handleRequestDocs = async () => {
    if (!selected || reqDocs.length === 0) return;
    await fetch(`/api/applications/${selected.id}/request-documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestedDocs: reqDocs,
        note: reqNote,
        officerName: currentUser?.name || 'Sub-Registrar Officer'
      })
    });
    setReqDocs([]);
    setReqNote('');
    await loadApps();
    await loadAuditLogs();
  };

  const activeDoc = selected?.documents?.find((d) => d.id === selectedDocId) || selected?.documents?.[0] || null;

  return (
    <section className="section space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{t('officerDeskTitle')}</h2>
          <p className="text-sm text-slate-500">
            {t('officerDeskDesc')}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setActiveSubTab('review')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeSubTab === 'review' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t('tabReview')}
          </button>
          <button
            onClick={() => { setActiveSubTab('audit'); loadAuditLogs(); }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeSubTab === 'audit' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <History size={14} /> {t('tabAudit')}
          </button>
          <button
            onClick={() => setActiveSubTab('analytics')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeSubTab === 'analytics' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <BarChart3 size={14} /> {t('tabAnalytics')}
          </button>
        </div>
      </div>

      {apiError && (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl p-4 text-xs font-semibold">
          ⚠ {apiError}
        </div>
      )}

      {activeSubTab === 'analytics' ? (
        <AnalyticsDashboard />
      ) : activeSubTab === 'audit' ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Filter by user..."
              value={auditUser}
              onChange={(e) => setAuditUser(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Filter by action..."
              value={auditAction}
              onChange={(e) => setAuditAction(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={auditFrom}
              onChange={(e) => setAuditFrom(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
            />
            <button
              onClick={loadAuditLogs}
              className="px-4 py-2 bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              Apply Filters
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="p-2.5">When</th>
                  <th className="p-2.5">Who</th>
                  <th className="p-2.5">Action</th>
                  <th className="p-2.5">Target</th>
                  <th className="p-2.5">Details</th>
                  <th className="p-2.5">IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-100">
                    <td className="p-2.5 font-mono text-[11px] text-slate-500">{log.created_at}</td>
                    <td className="p-2.5 font-semibold">{log.actor_name} ({log.actor_role})</td>
                    <td className="p-2.5 font-mono text-emerald-800 font-bold">{log.action}</td>
                    <td className="p-2.5 font-mono">{log.target_id}</td>
                    <td className="p-2.5 text-slate-600">{log.details}</td>
                    <td className="p-2.5 font-mono text-[11px]">{log.ip_address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            {applications.map((app) => (
              <div
                key={app.id}
                onClick={() => { setSelected(app); setSelectedDocId(null); }}
                className={`p-4 rounded-xl border cursor-pointer transition ${
                  selected?.id === app.id
                    ? 'bg-emerald-50 border-emerald-600'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-900">{app.id}</span>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    app.decision === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : app.decision === 'Rejected'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {app.confidence_score}% • {app.decision}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-800 mt-1">Survey: {app.survey_number}</div>
                <div className="text-xs text-slate-500">Buyer: {app.buyer_name} | Owner: {app.seller_name}</div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8">
            {selected && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">{selected.id} — {selected.survey_number}</h3>
                    <p className="text-xs text-slate-500">Confidence: <b>{selected.confidence_score}%</b> • Risk: <b>{selected.risk_level}</b> • Status: <b>{selected.status}</b></p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDecision(selected.id, 'Approved')}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 size={14} /> Approve
                    </button>
                    <button
                      onClick={() => handleDecision(selected.id, 'Rejected')}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                </div>

                {/* Side-by-Side Document + Extracted Data Viewer */}
                {selected.documents?.length > 0 && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                        <Eye size={14} /> Side-by-Side Document & Extracted Data
                      </span>
                      <select
                        value={activeDoc?.id || ''}
                        onChange={(e) => setSelectedDocId(Number(e.target.value))}
                        className="border border-slate-300 rounded-lg px-2.5 py-1 text-xs bg-white"
                      >
                        {selected.documents.map((d) => (
                          <option key={d.id} value={d.id}>{d.doc_type} — {d.file_name}</option>
                        ))}
                      </select>
                    </div>
                    {activeDoc && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col items-center justify-center min-h-[160px]">
                          {activeDoc.file_path && activeDoc.mime_type?.startsWith('image/') ? (
                            <img src={`/api/documents/${activeDoc.id}/file`} alt={activeDoc.file_name} className="max-h-48 object-contain rounded" />
                          ) : (
                            <div className="text-xs text-slate-500 text-center">
                              <div className="font-mono font-bold text-slate-700">{activeDoc.file_name}</div>
                              {activeDoc.file_path && (
                                <a href={`/api/documents/${activeDoc.id}/file`} target="_blank" rel="noreferrer" className="text-emerald-700 underline mt-1 inline-block">
                                  Open Uploaded File →
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
                          <div className="font-bold text-slate-800">Extracted Fields</div>
                          <pre className="text-[11px] font-mono bg-slate-50 p-2 rounded overflow-x-auto">
                            {JSON.stringify(activeDoc.extracted, null, 2)}
                          </pre>
                          <div className="font-bold text-slate-800 pt-1">OCR Text</div>
                          <p className="text-[11px] font-mono text-slate-600 max-h-24 overflow-y-auto">{activeDoc.ocr_text || 'N/A'}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Request More Documents */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FilePlus2 size={14} className="text-amber-700" /> Request More Documents
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DOC_TYPES.map((dt) => (
                      <label key={dt} className="flex items-center gap-1 text-xs bg-slate-50 border border-slate-200 px-2 py-1 rounded cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reqDocs.includes(dt)}
                          onChange={(e) =>
                            setReqDocs(e.target.checked ? [...reqDocs, dt] : reqDocs.filter((x) => x !== dt))
                          }
                        />
                        <span>{dt}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Reason / instructions for buyer..."
                      value={reqNote}
                      onChange={(e) => setReqNote(e.target.value)}
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleRequestDocs}
                      className="px-3.5 py-1.5 bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Request Selected
                    </button>
                  </div>
                </div>

                {/* Officer Comments */}
                <form onSubmit={handleAddComment} className="space-y-2">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <MessageSquare size={14} className="text-emerald-700" /> Officer Comments
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add officer note or discrepancy comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                    />
                    <button type="submit" className="px-3.5 py-1.5 bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer">
                      Post
                    </button>
                  </div>
                  {selected.comments?.map((c) => (
                    <div key={c.id} className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2">
                      <b>{c.author_name}:</b> {c.comment}
                    </div>
                  ))}
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
