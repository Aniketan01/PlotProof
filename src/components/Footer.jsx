import React from 'react';
import { Logo } from './ui';
import { Lock, ShieldCheck } from 'lucide-react';

export default function Footer({ navigate }) {
  const link = (label, to) => (
    <button onClick={() => navigate(to)} className="text-left text-sm text-muted transition hover:text-ink">{label}</button>
  );
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-pp grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            An independent service that helps people in Karnataka check property papers before they pay.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="badge badge-neutral"><Lock className="h-3.5 w-3.5" /> Encrypted files</span>
            <span className="badge badge-neutral"><ShieldCheck className="h-3.5 w-3.5" /> Decisions made by people</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
          <div className="flex flex-col gap-2.5">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink">Product</div>
            {link('How it works', '/#how')}
            {link('Documents we check', '/#documents')}
            {link('Stamp duty calculator', '/#calculator')}
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink">Trust</div>
            {link('Verify a certificate', '/verify')}
            {link('Fraud checks', '/#security')}
            {link('FAQ', '/#faq')}
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink">Account</div>
            {link('Log in', '/login')}
            {link('Create account', '/signup')}
            {link('Contact & grievances', '/grievance')}
          </div>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-pp flex flex-col gap-2 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} PlotProof. All rights reserved.</span>
          <span className="flex flex-wrap gap-x-5 gap-y-2">{link('Privacy', '/privacy')}{link('Terms', '/terms')}{link('Accessibility', '/accessibility')}</span>
        </div>
        <div className="container-pp pb-8 text-xs leading-relaxed text-muted">
          PlotProof is a private service. It is not a government website and is not approved by or connected to any government department. Property is registered only at the Sub-Registrar office.
        </div>
      </div>
    </footer>
  );
}
