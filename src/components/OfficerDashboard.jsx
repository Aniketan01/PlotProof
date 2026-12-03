import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, ShieldAlert, FileText } from 'lucide-react';

export default function OfficerDashboard() {
  const [applications, setApplications] = useState([]);
  const [selected, setSelected] = useState(null);

  const loadApps = async () => {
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
    }
  };

  useEffect(() => {
    loadApps();
  }, []);

  const handleDecision = async (appId, decision) => {
    const reason = decision === 'Rejected' ? 'Rejected by Sub-Registrar Officer after review' : null;
    await fetch(`/api/applications/${appId}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, reason })
    });
    await loadApps();
  };

  return (
    <section className="section space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Sub-Registrar Officer Review Desk</h2>
        <p className="text-sm text-slate-500">
          Review confidence scores, per-document OCR extraction breakdowns, and approve or reject conveyance applications.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {applications.map((app) => (
            <div
              key={app.id}
              onClick={() => setSelected(app)}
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

        <div className="lg:col-span-7">
          {selected && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">{selected.id} — {selected.survey_number}</h3>
                  <p className="text-xs text-slate-500">Overall Confidence: <b>{selected.confidence_score}%</b> • Risk: <b>{selected.risk_level}</b></p>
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

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Document Breakdown</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.entries(selected.doc_breakdown || {}).map(([key, info]) => (
                    <div key={key} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                      <div className="flex justify-between font-bold text-slate-800">
                        <span>{info.label || key}</span>
                        <span>{info.score}%</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Status: {info.status}</div>
                      {info.reason && <div className="text-[11px] text-amber-800 mt-0.5">{info.reason}</div>}
                    </div>
                  ))}
                </div>
              </div>

              {selected.rejection_reasons?.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800">
                  <b>Flags:</b> {selected.rejection_reasons.join(' | ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
