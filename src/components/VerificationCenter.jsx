import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileSearch,
  Languages,
  Plus,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';

const DOC_SLOTS = [
  { key: 'buyer_id', label: 'Buyer ID Proof (Aadhaar / PAN)' },
  { key: 'seller_id', label: 'Seller ID Proof' },
  { key: 'sale_deed', label: 'Sale Deed / Title Deed' },
  { key: 'ec', label: 'Encumbrance Certificate (EC)' },
  { key: 'tax_receipt', label: 'Property Tax Receipt' },
  { key: 'khata_rtc', label: 'Khata / RTC / Survey Records' },
  { key: 'sale_agreement', label: 'Sale Agreement' }
];

export default function VerificationCenter({ currentUser, lands }) {
  const { t } = useTranslation();
  const [applications, setApplications] = useState([]);
  const [apiError, setApiError] = useState(null);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [ocrLang, setOcrLang] = useState('auto');
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [uploadAlert, setUploadAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sellerOtpInput, setSellerOtpInput] = useState('');
  const [demoSellerOtp, setDemoSellerOtp] = useState(null);
  const [onlyFailedDocs, setOnlyFailedDocs] = useState(false);

  // New application modal/form state
  const [showNewForm, setShowNewForm] = useState(false);
  const [newLandId, setNewLandId] = useState(lands[0]?.id || 'LND-2024-001');
  const [newBuyerName, setNewBuyerName] = useState(currentUser?.name || '');
  const [newBuyerId, setNewBuyerId] = useState(currentUser?.nationalId || '');
  const [newPrice, setNewPrice] = useState('12000000');

  const fetchApplications = async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await fetch('/api/applications');
      if (res.ok) {
        const data = await res.json();
        setApplications(data);
        if (!selectedAppId && data.length > 0) {
          setSelectedAppId(data[0].id);
        }
      } else {
        setApiError(`API error (${res.status}). Make sure backend server is running via npm run dev.`);
      }
    } catch {
      setApiError('Cannot reach backend API (port 5000). Start both servers using: npm run dev');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const selectedApp = applications.find((a) => a.id === selectedAppId) || applications[0];

  const handleCreateApplication = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        landId: newLandId,
        buyerName: newBuyerName,
        buyerNationalId: newBuyerId,
        buyerEmail: currentUser?.email || '',
        agreedPriceInr: Number(newPrice) || 12000000
      })
    });
    if (res.ok) {
      const created = await res.json();
      setShowNewForm(false);
      await fetchApplications();
      setSelectedAppId(created.id);
    }
  };

  const handleFileUpload = async (docType, file) => {
    if (!file || !selectedApp) return;
    setUploadingSlot(docType);
    setUploadAlert(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('docType', docType);
    formData.append('lang', ocrLang);

    try {
      const res = await fetch(`/api/applications/${selectedApp.id}/documents`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setUploadAlert({
          docType,
          quality: data.quality,
          extracted: data.extracted,
          ocrLang: data.ocr?.lang
        });
        await fetchApplications();
      } else {
        setUploadAlert({ error: data.error || 'Upload failed' });
      }
    } catch (err) {
      setUploadAlert({ error: err.message });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRunVerify = async () => {
    if (!selectedApp) return;
    setLoading(true);
    const res = await fetch(`/api/applications/${selectedApp.id}/verify`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.json();
      setUploadAlert({ error: err.error || 'Verification blocked' });
    }
    await fetchApplications();
    setLoading(false);
  };

  const handleSendSellerOtp = async () => {
    if (!selectedApp) return;
    const res = await fetch(`/api/applications/${selectedApp.id}/seller-otp`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setDemoSellerOtp(data.demoOtp);
      setSellerOtpInput('');
    }
  };

  const handleConfirmSellerConsent = async () => {
    if (!selectedApp) return;
    const res = await fetch(`/api/applications/${selectedApp.id}/seller-consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp: sellerOtpInput })
    });
    const data = await res.json();
    if (res.ok) {
      setDemoSellerOtp(null);
      setSellerOtpInput('');
      await fetchApplications();
    } else {
      setUploadAlert({ error: data.error });
    }
  };

  const scoreColor = (score) => {
    if (score >= 80) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    if (score >= 60) return 'text-amber-800 bg-amber-50 border-amber-200';
    return 'text-rose-700 bg-rose-50 border-rose-200';
  };

  const barColor = (score) => {
    if (score >= 80) return 'bg-emerald-600';
    if (score >= 60) return 'bg-amber-500';
    return 'bg-rose-600';
  };

  return (
    <section className="section space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{t('verifTitle')}</h2>
          <p className="text-sm text-slate-500">
            {t('verifDesc')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs">
            <Languages size={15} className="text-emerald-700" />
            <span className="font-semibold text-slate-700">{t('ocrLangLabel')}</span>
            <select
              value={ocrLang}
              onChange={(e) => setOcrLang(e.target.value)}
              className="outline-none bg-transparent font-medium text-slate-900 cursor-pointer"
            >
              <option value="auto">Auto (Eng + Kan)</option>
              <option value="eng">English (eng)</option>
              <option value="kan">Kannada (kan)</option>
            </select>
          </div>

          <button
            onClick={() => setShowNewForm(!showNewForm)}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer"
          >
            <Plus size={15} /> {t('newAppBtn')}
          </button>
        </div>
      </div>

      {apiError && (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl p-4 text-xs font-semibold">
          ⚠ {apiError}
        </div>
      )}

      {showNewForm && (
        <form onSubmit={handleCreateApplication} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Parcel</label>
            <select
              value={newLandId}
              onChange={(e) => setNewLandId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              {lands.map((l) => (
                <option key={l.id} value={l.id}>{l.id} ({l.surveyNumber || l.survey_number})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Buyer Name</label>
            <input
              type="text"
              required
              value={newBuyerName}
              onChange={(e) => setNewBuyerName(e.target.value)}
              placeholder="Anand Verma"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Buyer National ID</label>
            <input
              type="text"
              required
              value={newBuyerId}
              onChange={(e) => setNewBuyerId(e.target.value)}
              placeholder="IND-UID-8839-2210"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 py-2 bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer">
              Create
            </button>
            <button type="button" onClick={() => setShowNewForm(false)} className="px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Application Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {applications.map((app) => (
          <button
            key={app.id}
            onClick={() => setSelectedAppId(app.id)}
            className={`text-left p-4 rounded-xl border transition cursor-pointer ${
              selectedApp?.id === app.id
                ? 'bg-emerald-50/70 border-emerald-600 shadow-xs'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-emerald-900">{app.id}</span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${scoreColor(app.confidence_score)}`}>
                {app.confidence_score}%
              </span>
            </div>
            <div className="text-sm font-bold text-slate-900 mt-1">{app.survey_number}</div>
            <div className="text-xs text-slate-500 truncate">{app.buyer_name} ← {app.seller_name}</div>
            <div className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Status: {app.status}
            </div>
          </button>
        ))}
      </div>

      {/* Selected Application Details */}
      {selectedApp && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-extrabold text-slate-900">{selectedApp.id} — {selectedApp.survey_number}</h3>
                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${scoreColor(selectedApp.confidence_score)}`}>
                  Confidence Score: {selectedApp.confidence_score}% ({selectedApp.decision})
                </span>
                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                  selectedApp.risk_level === 'High'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : selectedApp.risk_level === 'Medium'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  Fraud Risk: {selectedApp.risk_level} ({selectedApp.risk_score || 0}/100)
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Buyer: <b>{selectedApp.buyer_name}</b> ({selectedApp.buyer_national_id}) • Registered Owner: <b>{selectedApp.seller_name}</b>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/applications/${selectedApp.id}/report.pdf`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold"
              >
                Download Report (PDF)
              </a>
              {selectedApp.decision === 'Approved' && (
                <a
                  href={`/api/applications/${selectedApp.id}/certificate.pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3.5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold"
                >
                  Transfer Certificate (QR PDF)
                </a>
              )}
              <button
                onClick={handleRunVerify}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                Run Cross-Check & Score
              </button>
            </div>
          </div>

          {/* Application Timeline Tracker */}
          {selectedApp.timeline?.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">Application Progress Timeline</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {selectedApp.timeline.map((t, idx) => (
                  <div key={idx} className={`p-2.5 rounded-lg border text-xs ${
                    t.done ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-white border-slate-200 text-slate-400'
                  }`}>
                    <div className="font-bold flex items-center gap-1.5">
                      <span>{t.done ? '✓' : `${idx + 1}.`}</span>
                      <span>{t.step}</span>
                    </div>
                    <div className="text-[10px] mt-0.5 font-mono">{t.at || 'Pending'}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Requested Documents Banner */}
          {selectedApp.requested_docs?.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 text-xs text-amber-900">
              <b>Officer Requested Re-upload:</b> {selectedApp.requested_docs.join(', ')}
            </div>
          )}

          {/* Seller OTP Consent Gate */}
          <div className={`p-4 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            selectedApp.seller_consent
              ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}>
            <div>
              <b>Seller Consent Status:</b>{' '}
              {selectedApp.seller_consent
                ? `Confirmed by ${selectedApp.seller_name} via OTP`
                : `Pending OTP confirmation from ${selectedApp.seller_name} (required before verification)`}
            </div>
            {!selectedApp.seller_consent && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendSellerOtp}
                  className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-bold cursor-pointer"
                >
                  Send Seller OTP
                </button>
                {demoSellerOtp && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSellerOtpInput(demoSellerOtp)}
                      className="underline font-mono font-bold text-amber-950 cursor-pointer"
                    >
                      Demo OTP: {demoSellerOtp}
                    </button>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Enter OTP"
                      value={sellerOtpInput}
                      onChange={(e) => setSellerOtpInput(e.target.value)}
                      className="w-24 px-2 py-1 border border-amber-400 rounded bg-white font-mono text-center"
                    />
                    <button
                      type="button"
                      onClick={handleConfirmSellerConsent}
                      className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg font-bold cursor-pointer"
                    >
                      Confirm Sale
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Image Quality / Extraction Alert */}
          {uploadAlert && (
            <div className={`p-4 rounded-xl border text-xs space-y-1 ${
              uploadAlert.error || uploadAlert.quality?.ok === false
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}>
              {uploadAlert.error ? (
                <div className="font-bold">Error: {uploadAlert.error}</div>
              ) : (
                <>
                  <div className="font-bold flex items-center gap-1.5">
                    {uploadAlert.quality?.ok === false ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
                    Document processed ({uploadAlert.docType}) — OCR Language: {uploadAlert.ocrLang}
                  </div>
                  {uploadAlert.quality?.warnings?.map((w, i) => (
                    <div key={i} className="text-amber-800 font-semibold">⚠ Quality Warning: {w}</div>
                  ))}
                  <div className="font-mono text-[11px] pt-1">
                    Extracted: Owner={uploadAlert.extracted?.ownerName || 'N/A'} | Survey={uploadAlert.extracted?.surveyNumber || 'N/A'} | Area={uploadAlert.extracted?.area || 'N/A'} | Price={uploadAlert.extracted?.price || 'N/A'}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Rejection / Mismatch Reasons */}
          {selectedApp.rejection_reasons?.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4">
              <div className="text-xs font-bold text-rose-800 uppercase tracking-wider mb-1.5">Verification Findings / Flags</div>
              <ul className="list-disc pl-5 text-xs text-rose-700 space-y-1">
                {selectedApp.rejection_reasons.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Per-Document Confidence Breakdown & Upload Slots */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-700" />
                Per-Document Confidence Breakdown (7 Statutory Documents)
              </h4>
              <button
                type="button"
                onClick={() => setOnlyFailedDocs(!onlyFailedDocs)}
                className={`text-xs font-bold px-3 py-1 rounded-lg border cursor-pointer ${
                  onlyFailedDocs ? 'bg-rose-700 text-white border-rose-700' : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {onlyFailedDocs ? 'Showing Failed/Missing Only' : 'Filter Failed / Missing Only'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DOC_SLOTS.filter((slot) => {
                if (!onlyFailedDocs) return true;
                const st = selectedApp.doc_breakdown?.[slot.key]?.status || 'Missing';
                return st !== 'Verified';
              }).map((slot) => {
                const breakdown = selectedApp.doc_breakdown?.[slot.key] || { score: 0, status: 'Missing' };
                const uploadedDoc = selectedApp.documents?.find((d) => d.doc_type === slot.key);
                const score = breakdown.score ?? 0;

                return (
                  <div key={slot.key} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{slot.label}</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${scoreColor(score)}`}>
                        {score}% • {breakdown.status}
                      </span>
                    </div>

                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor(score)} transition-all`} style={{ width: `${score}%` }} />
                    </div>

                    {breakdown.reason && (
                      <p className="text-[11px] text-amber-800 font-medium">{breakdown.reason}</p>
                    )}

                    {uploadedDoc && (
                      <div className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg p-2 font-mono space-y-0.5">
                        <div className="truncate">File: {uploadedDoc.file_name} ({uploadedDoc.ocr_lang})</div>
                        {uploadedDoc.sha256_hash && (
                          <div className="truncate text-[10px] text-slate-400">SHA-256: {uploadedDoc.sha256_hash.slice(0, 20)}...</div>
                        )}
                        {uploadedDoc.duplicate_hash_flag ? (
                          <div className="text-rose-700 font-bold">⚠ Duplicate file hash detected!</div>
                        ) : null}
                        {uploadedDoc.tamper_hints?.map((h, i) => (
                          <div key={i} className="text-amber-700 font-bold">⚠ {h}</div>
                        ))}
                      </div>
                    )}

                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer">
                      <Upload size={13} />
                      <span>{uploadingSlot === slot.key ? 'Running Quality Check & OCR...' : uploadedDoc ? 'Re-upload Document' : 'Upload Document (PDF/JPG/PNG)'}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf"
                        className="hidden"
                        disabled={uploadingSlot === slot.key}
                        onChange={(e) => handleFileUpload(slot.key, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Officer & Buyer Comments */}
          {selectedApp.comments?.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Officer Notes & Comments</div>
              {selectedApp.comments.map((c) => (
                <div key={c.id} className="text-xs bg-white border border-slate-200 rounded-lg p-2.5">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>{c.author_name} ({c.author_role})</span>
                    <span className="font-mono text-[10px] text-slate-400">{c.created_at}</span>
                  </div>
                  <p className="text-slate-700 mt-1">{c.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
