import React from 'react';
import { ArrowRight, FileCheck2, Plus, Clock, CheckCircle2, XCircle, ClipboardCheck, Upload, KeyRound, ScanSearch, BadgeCheck, AlertTriangle } from 'lucide-react';
import { Alert, Badge, EmptyState, ProgressBar, Skeleton, cx } from '../ui';
import { SurveyMap, useTween } from '../motion';
import { appStatus } from '../../lib/docs';
import { progressOf } from '../../lib/progress';
import { greetingName, inrShort, timeAgo } from '../../lib/format';

function Stat({ icon: Icon, label, value, tone = 'brand' }) {
  const shown = Math.round(useTween(value, 700, 0));
  const tones = {
    brand: 'bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
    sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
  };
  return (
    <div className="card p-5">
      <div className={cx('flex h-9 w-9 items-center justify-center rounded-xl', tones[tone])}><Icon className="h-[18px] w-[18px]" /></div>
      <div className="mt-4 font-display text-3xl font-semibold text-ink">{shown}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
    </div>
  );
}

export function AppRow({ app, onClick }) {
  const st = appStatus(app);
  const pr = progressOf(app);
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-subtle/60">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">{app.survey_number}</span>
          <span className="mono text-muted">{app.id}</span>
        </div>
        <div className="mt-0.5 truncate text-sm text-muted">{app.seller_name} → {app.buyer_name} · {inrShort(app.agreed_price_inr)}</div>
      </div>
      <div className="hidden w-32 sm:block">
        <ProgressBar value={pr.pct} tone={st.tone === 'danger' ? 'danger' : st.tone === 'warning' ? 'warning' : 'brand'} />
        <div className="mt-1 text-right text-[11px] text-muted">{pr.pct}% complete</div>
      </div>
      <Badge tone={st.tone} dot>{st.label}</Badge>
      <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
    </button>
  );
}

export default function Overview({ user, apps, navigate, loadError }) {
  const first = greetingName(user.name);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const isOfficer = user.role === 'officer';

  if (!apps) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-40" />
        <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
      </div>
    );
  }

  const count = (fn) => apps.filter(fn).length;
  const latest = apps[0];
  const latestProgress = latest && progressOf(latest);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm text-muted">{greet},</div>
          <h1 className="font-display text-3xl font-semibold sm:text-[34px]">{first}</h1>
        </div>
        {isOfficer ? (
          <button onClick={() => navigate('/app/review')} className="btn btn-md btn-primary"><ClipboardCheck className="h-4 w-4" /> Open review queue</button>
        ) : user.role === 'buyer' ? (
          <button onClick={() => navigate('/app/verifications?new')} className="btn btn-md btn-primary"><Plus className="h-4 w-4" /> New verification</button>
        ) : null}
      </div>

      {loadError && <Alert tone="danger" title="Couldn’t load your data">{loadError}</Alert>}

      {/* Next step hero */}
      {!isOfficer && latest && (
        <div className="relative overflow-hidden rounded-3xl bg-brand-900 p-6 text-white sm:p-8 dark:bg-brand-950 dark:ring-1 dark:ring-brand-800">
          <SurveyMap className="panel-map absolute inset-0 h-full w-full text-brand-300" labels={false} highlight={false} />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-300">Your next step · {latest.survey_number}</div>
              <h2 className="mt-2 font-display text-2xl font-semibold text-white sm:text-[28px]">{latestProgress.next.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-brand-100/80">{latestProgress.next.text}</p>
            </div>
            <button onClick={() => navigate(`/app/verifications/${latest.id}`)} className="btn btn-lg shrink-0 bg-white text-brand-950 hover:bg-brand-50">
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="stagger relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {latestProgress.steps.map((s, i) => (
              <div key={s.key} className={cx('rounded-xl border px-3.5 py-3', s.done ? 'border-brand-500/40 bg-brand-500/15' : 'border-white/10 bg-white/5')}>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {s.done ? <CheckCircle2 className="h-4 w-4 text-brand-300" /> : <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white/30 text-[10px]">{i + 1}</span>}
                  {s.label}
                </div>
                <div className="mt-0.5 pl-6 text-xs text-brand-100/60">{s.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={FileCheck2} label={isOfficer ? 'Total applications' : 'Your verifications'} value={apps.length} />
        <Stat icon={Clock} tone="sky" label={isOfficer ? 'Awaiting review' : 'In progress'} value={count((a) => a.decision === 'Needs Review' || (!isOfficer && a.decision === 'Pending'))} />
        <Stat icon={CheckCircle2} label="Approved" value={count((a) => a.decision === 'Approved')} />
        <Stat icon={isOfficer ? AlertTriangle : XCircle} tone="rose" label={isOfficer ? 'High fraud risk' : 'Rejected'} value={isOfficer ? count((a) => a.risk_level === 'High') : count((a) => a.decision === 'Rejected')} />
      </div>

      {/* Recent list or empty state */}
      {apps.length === 0 ? (
        user.role === 'seller' ? (
          <EmptyState icon={KeyRound} title="No sales linked to you yet" action={<button onClick={() => navigate('/app/account')} className="btn btn-md btn-primary">{user.phoneVerified ? 'Check my mobile number' : 'Confirm my mobile number'}</button>}>
            Confirm your mobile number first. Sales where the buyer entered that number then appear here.
          </EmptyState>
        ) : (
          <div className="card p-8 sm:p-10">
            <div className="max-w-xl">
              <div className="eyebrow">Get started</div>
              <h2 className="mt-2 font-display text-2xl font-semibold">Verify your first property</h2>
              <p className="mt-2 text-muted">It takes four simple steps. We’ll guide you through each one.</p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [Upload, 'Add your documents', 'Photos or PDFs are fine'],
                [KeyRound, 'Seller confirms', 'With a one-time code'],
                [ScanSearch, 'We compare them', 'And list anything that differs'],
                [BadgeCheck, 'An officer decides', 'Using official records']
              ].map(([Icon, a, b], i) => (
                <div key={a} className="rounded-2xl border border-line p-4">
                  <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300"><Icon className="h-5 w-5" /><span className="mono text-muted">Step {i + 1}</span></div>
                  <div className="mt-3 font-semibold text-ink">{a}</div>
                  <div className="text-sm text-muted">{b}</div>
                </div>
              ))}
            </div>
            <button onClick={() => navigate('/app/verifications?new')} className="btn btn-lg btn-primary mt-8"><Plus className="h-4 w-4" /> Start a verification</button>
          </div>
        )
      ) : (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-base font-semibold">{isOfficer ? 'Latest applications' : 'Your verifications'}</h2>
            <button onClick={() => navigate(isOfficer ? '/app/review' : '/app/verifications')} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">View all</button>
          </div>
          <div className="divide-y divide-line">
            {apps.slice(0, 5).map((a) => (
              <AppRow key={a.id} app={a} onClick={() => navigate(isOfficer ? `/app/review/${a.id}` : `/app/verifications/${a.id}`)} />
            ))}
          </div>
          <div className="border-t border-line px-5 py-3 text-xs text-muted">Last updated {timeAgo(apps[0]?.updated_at || apps[0]?.created_at)}</div>
        </div>
      )}
    </div>
  );
}
