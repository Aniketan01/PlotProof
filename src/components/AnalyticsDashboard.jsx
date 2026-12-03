import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { BarChart3, Calculator, CheckCircle2, Clock } from 'lucide-react';

export default function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [priceInr, setPriceInr] = useState('12000000');
  const [areaSqft, setAreaSqft] = useState('2400');
  const [ratePerSqft, setRatePerSqft] = useState('4500');
  const [dutyResult, setDutyResult] = useState(null);

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then(setAnalytics)
      .catch(() => {});
  }, []);

  const handleCalculateDuty = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/stamp-duty/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        priceInr: Number(priceInr),
        areaSqft: Number(areaSqft),
        guidanceRatePerSqft: Number(ratePerSqft)
      })
    });
    if (res.ok) setDutyResult(await res.json());
  };

  return (
    <div className="space-y-6">
      {analytics && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-semibold">Total Applications</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{analytics.totalApplications}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-semibold">Approval Rate</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">{analytics.approvalRate}%</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-semibold">Avg Processing Time</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                <Clock size={18} className="text-teal-700" />
                {analytics.avgProcessingHours} hrs
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-semibold">Approved / Rejected</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                <span className="text-emerald-700">{analytics.approved}</span> / <span className="text-rose-700">{analytics.rejected}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BarChart3 size={16} className="text-emerald-700" /> Applications Per Day
              </h4>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.applicationsPerDay}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0f766e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <h4 className="text-sm font-bold text-slate-900 mb-4">Top Rejection & Flag Reasons</h4>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.topRejectionReasons} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis dataKey="reason" type="category" width={150} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#be123c" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Karnataka Stamp Duty Calculator */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Calculator size={18} className="text-emerald-700" /> Karnataka Stamp Duty & Registration Calculator
        </h4>
        <form onSubmit={handleCalculateDuty} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Sale Price (INR ₹)</label>
            <input type="number" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Plot Area (sq.ft)</label>
            <input type="number" value={areaSqft} onChange={(e) => setAreaSqft(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Guidance Rate (₹/sq.ft)</label>
            <input type="number" value={ratePerSqft} onChange={(e) => setRatePerSqft(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer">
            Calculate Karnataka Duty
          </button>
        </form>

        {dutyResult && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-xs">
            <div><span className="text-slate-500">Dutiable Value:</span><div className="font-bold text-slate-900">₹{dutyResult.dutiableValue.toLocaleString('en-IN')}</div></div>
            <div><span className="text-slate-500">Stamp Duty ({dutyResult.stampDutyRatePct}%):</span><div className="font-bold text-slate-900">₹{dutyResult.baseStampDuty.toLocaleString('en-IN')}</div></div>
            <div><span className="text-slate-500">Cess / Surcharge:</span><div className="font-bold text-slate-900">₹{dutyResult.surcharge.toLocaleString('en-IN')}</div></div>
            <div><span className="text-slate-500">Registration Fee (1%):</span><div className="font-bold text-slate-900">₹{dutyResult.registrationFee.toLocaleString('en-IN')}</div></div>
            <div><span className="text-emerald-800 font-semibold">Total Payable:</span><div className="font-extrabold text-emerald-900 text-sm">₹{dutyResult.totalPayable.toLocaleString('en-IN')}</div></div>
          </div>
        )}
      </div>
    </div>
  );
}
