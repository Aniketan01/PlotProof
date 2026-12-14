import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, FileCheck2, MapPinned, Calculator, ClipboardCheck, BarChart3, LifeBuoy, UserCog } from 'lucide-react';
import { api } from '../../lib/api';
import { matchPath } from '../../lib/router';
import { cx } from '../ui';
import Overview from './Overview';
import Verifications from './Verifications';
import Properties from './Properties';
import ReviewQueue from './ReviewQueue';
import Account from './Account';
import StampDutyCalculator from '../StampDutyCalculator';
import { PageHeader, Spinner } from '../ui';

const Insights = lazy(() => import('./Insights'));

export default function Portal({ path, navigate, user, onUser }) {
  const { t } = useTranslation();
  const isOfficer = user.role === 'officer';
  const [apps, setApps] = useState(null);
  const [lands, setLands] = useState([]);
  const [loadError, setLoadError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const data = await api('/applications');
      setApps(data);
      setLoadError('');
      return data;
    } catch (e) {
      setLoadError(e.message);
      setApps((prev) => prev || []);
      return null;
    }
  }, []);

  const refreshLands = useCallback(() => api('/lands').then(setLands).catch(() => {}), []);

  useEffect(() => {
    refresh();
    refreshLands();
  }, [refresh, refreshLands, user.phoneVerified]);

  const nav = [
    { to: '/app', label: t('portal_overview'), icon: LayoutDashboard, exact: true },
    ...(isOfficer ? [] : [{ to: '/app/verifications', label: t('portal_applications'), icon: FileCheck2 }]),
    ...(isOfficer
      ? [
          { to: '/app/review', label: t('portal_officer'), icon: ClipboardCheck, badge: apps?.filter((a) => a.decision === 'Needs Review').length },
          { to: '/app/insights', label: t('portal_insights'), icon: BarChart3 }
        ]
      : []),
    ...(user.role === 'seller' ? [] : [{ to: '/app/properties', label: t('portal_properties'), icon: MapPinned }]),
    { to: '/app/calculator', label: t('portal_calculator'), icon: Calculator },
    { to: '/app/account', label: t('portal_account'), icon: UserCog }
  ];

  const isActive = (item) => (item.exact ? path === item.to : path === item.to || path.startsWith(`${item.to}/`));

  const verif = matchPath('/app/verifications/:id', path);
  const review = matchPath('/app/review/:id', path);

  let content;
  if (path === '/app') content = <Overview user={user} apps={apps} navigate={navigate} loadError={loadError} />;
  else if (path === '/app/verifications' || verif)
    content = <Verifications user={user} apps={apps} lands={lands} refresh={refresh} refreshLands={refreshLands} navigate={navigate} selectedId={verif?.id} loadError={loadError} />;
  else if (path === '/app/properties') content = <Properties lands={lands} navigate={navigate} user={user} />;
  else if (path === '/app/account') content = <Account user={user} onUser={onUser} navigate={navigate} />;
  else if (path === '/app/calculator')
    content = (
      <>
        <PageHeader eyebrow="Tools" title="Stamp duty calculator" description="Estimate stamp duty and registration fees for a Karnataka property before you commit." />
        <div className="card p-6 sm:p-8"><StampDutyCalculator /></div>
      </>
    );
  else if (isOfficer && (path === '/app/review' || review))
    content = <ReviewQueue user={user} apps={apps} refresh={refresh} navigate={navigate} selectedId={review?.id} />;
  else if (isOfficer && path === '/app/insights') content = <Suspense fallback={<Spinner />}><Insights /></Suspense>;
  else content = <Overview user={user} apps={apps} navigate={navigate} loadError={loadError} />;

  return (
    <div className="lg:grid lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[256px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="hidden border-r border-line bg-surface lg:flex lg:flex-col">
        <nav className="sticky top-16 flex flex-col gap-1 p-4">
          <div className="px-3 pt-2 pb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {isOfficer ? 'Officer workspace' : user.role === 'seller' ? 'Seller workspace' : 'Buyer workspace'}
          </div>
          {nav.map((item) => (
            <button
              key={item.to}
              onClick={() => navigate(item.to)}
              className={cx(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                isActive(item) ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200' : 'text-body hover:bg-subtle hover:text-ink'
              )}
            >
              <item.icon className={cx('h-[18px] w-[18px]', isActive(item) ? 'text-brand-700 dark:text-brand-300' : 'text-muted group-hover:text-ink')} />
              <span className="flex-1 text-left">{item.label}</span>
              {item.badge > 0 && <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">{item.badge}</span>}
            </button>
          ))}
          <div className="mt-6 rounded-2xl border border-line bg-subtle/60 p-4">
            <LifeBuoy className="h-5 w-5 text-brand-600" />
            <div className="mt-2 text-sm font-semibold text-ink">Need help?</div>
            <p className="mt-1 text-xs leading-relaxed text-muted">Open any document to see where to get it, or write to us.</p>
            <button onClick={() => navigate('/grievance')} className="mt-2 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Contact us</button>
          </div>
        </nav>
      </aside>

      {/* Mobile tabs */}
      <div className="sticky top-16 z-40 border-b border-line bg-surface/90 backdrop-blur-xl lg:hidden">
        <div className="scrollbar-none flex gap-1 overflow-x-auto px-3 py-2">
          {nav.map((item) => (
            <button
              key={item.to}
              onClick={() => navigate(item.to)}
              className={cx('flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium', isActive(item) ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200' : 'text-body')}
            >
              <item.icon className="h-4 w-4" /> {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 px-4 py-8 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl animate-fade-in" key={path.split('/').slice(0, 3).join('/')}>{content}</div>
      </div>
    </div>
  );
}
