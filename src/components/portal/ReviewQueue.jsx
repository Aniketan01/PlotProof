import React, { useMemo, useState } from 'react';
import { Inbox, Search } from 'lucide-react';
import { appStatus } from '../../lib/docs';
import { formatDate } from '../../lib/format';
import { Badge, EmptyState, PageHeader, Skeleton, Tabs, cx } from '../ui';
import ReviewDetail from './ReviewDetail';

export default function ReviewQueue({ user, apps, refresh, navigate, selectedId }) {
  const [filter, setFilter] = useState('review');
  const [q, setQ] = useState('');

  const groups = useMemo(() => {
    const list = apps || [];
    return {
      review: list.filter((a) => a.decision === 'Needs Review'),
      waiting: list.filter((a) => a.decision === 'Pending'),
      approved: list.filter((a) => a.decision === 'Approved' || a.decision === 'Rejected'),
      all: list
    };
  }, [apps]);

  if (!apps) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  const list = groups[filter].filter((a) => [a.id, a.survey_number, a.buyer_name, a.seller_name].join(' ').toLowerCase().includes(q.toLowerCase()));
  const selected = apps.find((a) => a.id === selectedId);

  return (
    <>
      <PageHeader eyebrow="Officer workspace" title="Review queue" description="Compare the documents, check the official records, then decide." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className={cx('space-y-3', selected && 'hidden lg:block')}>
          <Tabs
            className="flex w-full [&>button]:flex-1 [&>button]:justify-center [&>button]:px-2"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'review', label: 'To review', count: groups.review.length },
              { value: 'waiting', label: 'With buyer' },
              { value: 'approved', label: 'Done' },
              { value: 'all', label: 'All' }
            ]}
          />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input h-10 pl-10" placeholder="Search ID, survey, name" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="space-y-2">
            {list.length === 0 && <p className="rounded-2xl border border-dashed border-line-strong py-10 text-center text-sm text-muted">Nothing here — nice work.</p>}
            {list.map((a) => {
              const st = appStatus(a);
              return (
                <button
                  key={a.id}
                  onClick={() => navigate(`/app/review/${a.id}`)}
                  className={cx('w-full rounded-2xl border bg-surface p-4 text-left transition', a.id === selectedId ? 'border-brand-500 ring-4 ring-brand-500/10' : 'border-line hover:border-line-strong')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{a.survey_number}</span>
                  </div>
                  <div className="mt-0.5 truncate text-sm text-muted">{a.buyer_name} · {formatDate(a.created_at)}</div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {a.flags.some((f) => !f.review) && <Badge tone="warning">{a.flags.filter((f) => !f.review).length} to explain</Badge>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className={cx(!selected && 'hidden lg:block')}>
          {selected ? (
            <ReviewDetail key={selected.id} app={selected} user={user} refresh={refresh} onBack={() => navigate('/app/review')} />
          ) : (
            <EmptyState icon={Inbox} title="Select an application">Pick an item from the queue to start reviewing.</EmptyState>
          )}
        </div>
      </div>
    </>
  );
}
