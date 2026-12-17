import React, { useEffect, useState } from 'react';
import { Search, MapPin, Ruler, User, ArrowRight, CheckCircle2, History, Map as MapIcon } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate, inrShort } from '../../lib/format';
import { Badge, PageHeader, Skeleton, Tabs, cx } from '../ui';
import ParcelMap from '../ParcelMap';

const STATUS_TONE = { Verified: 'success', 'Transfer Pending': 'warning', Transferred: 'neutral' };

export default function Properties({ lands, navigate }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [view, setView] = useState('properties');
  const [transfers, setTransfers] = useState(null);

  useEffect(() => {
    api('/transfers').then(setTransfers).catch(() => setTransfers([]));
  }, []);

  const filtered = lands.filter((l) => {
    const text = [l.id, l.survey_number, l.location, l.current_owner, l.property_type].join(' ').toLowerCase();
    return text.includes(q.toLowerCase()) && (status === 'all' || l.status === status);
  });

  return (
    <>
      <PageHeader
        eyebrow="Records"
        title="Property records"
        description="Look up a property by survey number, area or owner — then start a verification in one tap."
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={view} onChange={setView} tabs={[{ value: 'properties', label: 'Properties', count: lands.length }, { value: 'map', label: 'Map & boundaries', icon: MapIcon }, { value: 'history', label: 'Ownership history', icon: History }]} />
        {view !== 'history' && (
          <div className="flex gap-2">
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <input id="properties-search" name="properties-search" aria-label="Search properties" className="input h-10 pl-10" placeholder="Search survey no., area, owner" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select id="properties-status" name="properties-status" className="input h-10 w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="all">All</option>
              <option value="Verified">Verified</option>
              <option value="Transfer Pending">Sale pending</option>
              <option value="Transferred">Sold</option>
            </select>
          </div>
        )}
      </div>

      {view === 'map' ? (
        <ParcelMap lands={filtered} />
      ) : view === 'properties' ? (
        lands.length === 0 ? (
          <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-56" /><Skeleton className="h-56" /></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((l) => (
              <div key={l.id} className="card card-hover flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-xl font-semibold text-ink">{l.survey_number}</div>
                    <div className="text-sm text-muted">{l.property_type}</div>
                  </div>
                  <Badge tone={STATUS_TONE[l.status] || 'neutral'} dot>{l.status === 'Transferred' ? 'Sold' : l.status === 'Transfer Pending' ? 'Sale pending' : 'Verified'}</Badge>
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-body"><MapPin className="h-4 w-4 shrink-0 text-muted" /> <span className="truncate">{l.location}</span></div>
                  <div className="flex items-center gap-2 text-body"><Ruler className="h-4 w-4 shrink-0 text-muted" /> {l.area}</div>
                  <div className="flex items-center gap-2 text-body"><User className="h-4 w-4 shrink-0 text-muted" /> {l.current_owner}</div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {l.tax_clearance ? <span className="badge badge-neutral"><CheckCircle2 className="h-3.5 w-3.5 text-brand-600" /> Tax paid</span> : null}
                  {l.encumbrance_free ? <span className="badge badge-neutral"><CheckCircle2 className="h-3.5 w-3.5 text-brand-600" /> No loans recorded</span> : null}
                </div>
                <div className="mt-5 flex items-end justify-between border-t border-line pt-4">
                  <div>
                    <div className="text-xs text-muted">Market value</div>
                    <div className="font-semibold text-ink">{inrShort(l.valuation_inr)}</div>
                  </div>
                  <button
                    onClick={() => navigate(`/app/verifications?new&land=${encodeURIComponent(l.id)}`)}
                    className={cx('btn btn-sm', l.status === 'Transferred' ? 'btn-secondary' : 'btn-primary')}
                  >
                    Verify this property <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && <p className="col-span-full py-12 text-center text-sm text-muted">No property matches your search.</p>}
          </div>
        )
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Property</th>
                <th className="px-5 py-3">From</th>
                <th className="px-5 py-3">To</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!transfers && <tr><td colSpan={6} className="px-5 py-8"><Skeleton className="h-6" /></td></tr>}
              {transfers?.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">No ownership changes recorded yet.</td></tr>}
              {transfers?.map((t) => (
                <tr key={t.transfer_id} className="hover:bg-subtle/50">
                  <td className="px-5 py-3.5 whitespace-nowrap text-muted">{formatDate(t.transfer_date)}</td>
                  <td className="px-5 py-3.5"><span className="mono text-ink">{lands.find((l) => l.id === t.land_id)?.survey_number || t.land_id}</span></td>
                  <td className="px-5 py-3.5 text-body">{t.previous_owner}</td>
                  <td className="px-5 py-3.5 font-medium text-ink">{t.new_owner}</td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-body">{t.agreed_price}</td>
                  <td className="px-5 py-3.5"><Badge tone={t.status === 'Completed' ? 'success' : 'warning'}>{t.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
