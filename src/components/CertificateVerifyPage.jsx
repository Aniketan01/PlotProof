import React, { useState, useEffect } from 'react';
import { ShieldCheck, XCircle, ArrowLeft } from 'lucide-react';

export default function CertificateVerifyPage({ certId, onBack }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/verify-certificate/${encodeURIComponent(certId)}`)
      .then((r) => r.json())
      .then((data) => {
        setResult(data);
        setLoading(false);
      })
      .catch(() => {
        setResult({ valid: false, error: 'Verification service unreachable' });
        setLoading(false);
      });
  }, [certId]);

  return (
    <div className="max-w-2xl mx-auto my-12 px-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
        >
          <ArrowLeft size={14} /> Back to PlotProof Portal
        </button>

        {loading ? (
          <p className="text-sm text-slate-500">Verifying certificate {certId}...</p>
        ) : result?.valid ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-emerald-800 bg-emerald-50 border border-emerald-200 p-4 rounded-xl">
              <ShieldCheck size={28} />
              <div>
                <h2 className="text-lg font-extrabold">Genuine Digital Land Transfer Certificate</h2>
                <p className="text-xs">Verified against PlotProof Government Land Registry Database.</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><b>Certificate ID:</b> <span className="font-mono">{result.certificate.cert_id}</span></div>
              <div><b>Application ID:</b> <span className="font-mono">{result.certificate.application_id}</span></div>
              <div><b>Survey Number:</b> <span className="font-mono">{result.certificate.survey_number}</span></div>
              <div><b>Issued At:</b> {result.certificate.issued_at}</div>
              <div><b>Previous Owner:</b> {result.certificate.seller_name}</div>
              <div><b>New Registered Owner:</b> {result.certificate.buyer_name}</div>
              <div><b>Stamp Duty Paid:</b> ₹{Number(result.certificate.stamp_duty_inr).toLocaleString('en-IN')}</div>
              <div><b>Cert Hash:</b> <span className="font-mono break-all">{result.certificate.cert_hash}</span></div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-rose-800 bg-rose-50 border border-rose-200 p-4 rounded-xl">
            <XCircle size={28} />
            <div>
              <h2 className="text-lg font-extrabold">Invalid or Unknown Certificate</h2>
              <p className="text-xs">{result?.error || `Certificate ${certId} could not be verified.`}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
