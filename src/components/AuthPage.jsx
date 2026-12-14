import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Mail, Lock, User, Phone, ShieldCheck, CheckCircle2, Home, Store, Sparkles, ArrowLeft, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { Alert, Button, Field, Logo, OtpInput, Tabs, cx } from './ui';
import { SurveyMap } from './motion';

const DEMO = [
  { role: 'Buyer', email: 'anand.verma@citizen.in', password: 'CitizenPass@2026' },
  { role: 'Seller', email: 'priya.nair@property.in', password: 'SellerPass@2026' },
  { role: 'Officer', email: 'officer@demo.plotproof.in', password: 'OfficerSecure#99' }
];

function IconInput({ icon: Icon, right, className = '', ...props }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
      <input className={cx('input pl-10', right && 'pr-11', className)} {...props} />
      {right}
    </div>
  );
}

function passwordStrength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return [s, ['Too short', 'Weak', 'Okay', 'Good', 'Strong'][s]];
}

export default function AuthPage({ demo, mode, navigate, onAuthenticated }) {
  const isSignup = mode === 'signup';
  const [method, setMethod] = useState('password');
  const [role, setRole] = useState('buyer');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [consent, setConsent] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [otpStage, setOtpStage] = useState(false);
  const [otp, setOtp] = useState('');
  const [demoCode, setDemoCode] = useState('');

  const [twoFa, setTwoFa] = useState(null); // { email, demoTotp }
  const [totp, setTotp] = useState('');

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setFieldErrors((fe) => ({ ...fe, [k]: undefined }));
  };

  const validate = () => {
    const fe = {};
    if (isSignup && form.name.trim().length < 2) fe.name = 'Enter your full name as on your ID.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) && !(method === 'otp' && /^\d{10}$/.test(form.email.trim()))) {
      fe.email = method === 'otp' ? 'Enter your email or 10-digit mobile number.' : 'Enter a valid email address.';
    }
    if (isSignup && !consent) fe.consent = 'Please tick this box to continue.';
    if (isSignup && form.phone && !/^\d{10}$/.test(form.phone.trim())) fe.phone = 'Mobile number should be 10 digits.';
    if ((isSignup || method === 'password') && form.password.length < (isSignup ? 8 : 1)) {
      fe.password = isSignup ? 'Use at least 8 characters.' : 'Enter your password.';
    }
    setFieldErrors(fe);
    return Object.keys(fe).length === 0;
  };

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (twoFa) {
      return run(async () => {
        const data = await api('/auth/verify-2fa', { method: 'POST', body: { pendingToken: twoFa.pendingToken, totpCode: totp } });
        onAuthenticated(data.token, data.user);
      });
    }
    if (otpStage) {
      return run(async () => {
        const data = await api('/auth/otp/verify', { method: 'POST', body: { emailOrPhone: form.email.trim(), otp } });
        onAuthenticated(data.token, data.user);
      });
    }
    if (!validate()) return undefined;

    if (isSignup) {
      return run(async () => {
        const data = await api('/auth/register', {
          method: 'POST',
          body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password, role, consent }
        });
        onAuthenticated(data.token, data.user);
      });
    }
    if (method === 'otp') {
      return run(async () => {
        const data = await api('/auth/otp', { method: 'POST', body: { emailOrPhone: form.email.trim() } });
        setDemoCode(data.demoOtp || '');
        setOtp('');
        setOtpStage(true);
      });
    }
    return run(async () => {
      const data = await api('/auth/login', { method: 'POST', body: { email: form.email.trim(), password: form.password } });
      if (data.requires2fa) {
        setTwoFa({ pendingToken: data.pendingToken, demoTotp: data.demoTotp });
        setTotp('');
        return;
      }
      onAuthenticated(data.token, data.user);
    });
  };

  const applyDemo = (d) => {
    setMethod('password');
    setOtpStage(false);
    setTwoFa(null);
    setForm((f) => ({ ...f, email: d.email, password: d.password }));
    setFieldErrors({});
    setError('');
    if (isSignup) navigate('/login');
  };

  const [strength, strengthLabel] = passwordStrength(form.password);
  const stepBack = () => {
    setOtpStage(false);
    setTwoFa(null);
    setError('');
  };

  let title = isSignup ? 'Create your account' : 'Welcome back';
  let subtitle = isSignup ? 'Free to start. Takes less than a minute.' : 'Log in to continue your property verification.';
  if (otpStage) {
    title = 'Enter your code';
    subtitle = `If ${form.email.trim()} has an account, a 6-digit code is on its way.`;
  }
  if (twoFa) {
    title = 'Two-step verification';
    subtitle = 'Officer accounts need the 6-digit code from your authenticator app.';
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:grid lg:grid-cols-2">
      {/* Left brand panel */}
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between dark:bg-brand-950">
        <SurveyMap className="panel-map absolute inset-0 h-full w-full text-brand-300" labels={false} highlight={false} />
        <div className="relative">
          <span className="badge border-white/15 bg-white/10 text-brand-100"><ShieldCheck className="h-3.5 w-3.5" /> Independent property checks</span>
          <h2 className="mt-8 max-w-md font-display text-4xl leading-tight font-semibold text-white">
            Every document checked. Every step explained.
          </h2>
          <ul className="stagger mt-10 space-y-5">
            {[
              ['Guided from start to finish', 'We always show you the next step, in plain words.'],
              ['A person makes every decision', 'The system compares your papers. An officer checks official records.'],
              ['Certificate anyone can verify', 'Scan the QR code to see whether it is genuine and still valid.']
            ].map(([a, b]) => (
              <li key={a} className="flex gap-3.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" />
                <div>
                  <div className="font-semibold text-white">{a}</div>
                  <div className="text-sm text-brand-100/70">{b}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-brand-100/50">PlotProof is a private service and is not a government website. Uploaded files are encrypted.</p>
      </aside>

      {/* Form */}
      <div className="flex items-start justify-center px-5 py-10 sm:items-center sm:py-16">
        <div key={twoFa ? '2fa' : otpStage ? 'otp' : mode} className="slide-step w-full max-w-[440px]">
          <div className="mb-8 lg:hidden"><Logo /></div>

          {(otpStage || twoFa) && (
            <button onClick={stepBack} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          )}

          <h1 className="font-display text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-[15px] text-muted">{subtitle}</p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {twoFa ? (
              <>
                <Field label="Authenticator code">
                  <OtpInput value={totp} onChange={setTotp} autoFocus />
                </Field>
                {twoFa.demoTotp && (
                  <Alert tone="info" title="Demo mode" action={<button type="button" className="text-sm font-semibold underline" onClick={() => setTotp(twoFa.demoTotp)}>Use code</button>}>
                    Current code: <span className="mono">{twoFa.demoTotp}</span>
                  </Alert>
                )}
              </>
            ) : otpStage ? (
              <>
                <Field label="6-digit code">
                  <OtpInput value={otp} onChange={setOtp} autoFocus />
                </Field>
                {demoCode && (
                  <Alert tone="info" title="Demo mode — SMS is not connected" action={<button type="button" className="text-sm font-semibold underline" onClick={() => setOtp(demoCode)}>Use code</button>}>
                    Your code is <span className="mono">{demoCode}</span>
                  </Alert>
                )}
                <button type="button" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => run(async () => {
                  const data = await api('/auth/otp', { method: 'POST', body: { emailOrPhone: form.email.trim() } });
                  setDemoCode(data.demoOtp || '');
                })}>
                  Didn’t get it? Send a new code
                </button>
              </>
            ) : (
              <>
                {isSignup ? (
                  <div>
                    <span className="label">I am a…</span>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        ['buyer', Home, 'Buyer', 'Checking a property'],
                        ['seller', Store, 'Seller', 'Selling my property']
                      ].map(([value, Icon, label, desc]) => (
                        <button
                          type="button"
                          key={value}
                          onClick={() => setRole(value)}
                          className={cx(
                            'flex items-start gap-3 rounded-xl border p-3.5 text-left transition',
                            role === value ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10 dark:bg-brand-900/30' : 'border-line-strong hover:border-brand-300'
                          )}
                          aria-pressed={role === value}
                        >
                          <Icon className={cx('mt-0.5 h-5 w-5', role === value ? 'text-brand-700 dark:text-brand-300' : 'text-muted')} />
                          <span>
                            <span className="block text-sm font-semibold text-ink">{label}</span>
                            <span className="block text-xs text-muted">{desc}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Tabs
                    className="w-full [&>button]:flex-1 [&>button]:justify-center"
                    value={method}
                    onChange={(v) => { setMethod(v); setError(''); setFieldErrors({}); }}
                    tabs={[{ value: 'password', label: 'Password', icon: Lock }, { value: 'otp', label: 'One-time code', icon: Smartphone }]}
                  />
                )}

                {isSignup && (
                  <Field label="Full name" hint="As it appears on your ID" error={fieldErrors.name} htmlFor="name">
                    <IconInput id="name" icon={User} autoComplete="name" placeholder="Anand Kumar Verma" value={form.name} onChange={set('name')} className={fieldErrors.name && 'input-error'} />
                  </Field>
                )}

                <Field label={!isSignup && method === 'otp' ? 'Email or mobile number' : 'Email address'} error={fieldErrors.email} htmlFor="email">
                  <IconInput id="email" icon={Mail} type={method === 'otp' && !isSignup ? 'text' : 'email'} autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set('email')} className={fieldErrors.email && 'input-error'} />
                </Field>

                {isSignup && (
                  <Field label="Mobile number" optional error={fieldErrors.phone} htmlFor="phone">
                    <IconInput id="phone" icon={Phone} inputMode="numeric" autoComplete="tel-national" placeholder="98450 12345" value={form.phone} onChange={(e) => set('phone')({ target: { value: e.target.value.replace(/\D/g, '').slice(0, 10) } })} className={fieldErrors.phone && 'input-error'} />
                  </Field>
                )}

                {(isSignup || method === 'password') && (
                  <Field label="Password" error={fieldErrors.password} htmlFor="pw">
                    <IconInput
                      id="pw"
                      icon={Lock}
                      type={showPw ? 'text' : 'password'}
                      autoComplete={isSignup ? 'new-password' : 'current-password'}
                      placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                      value={form.password}
                      onChange={set('password')}
                      className={fieldErrors.password && 'input-error'}
                      right={
                        <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink" aria-label={showPw ? 'Hide password' : 'Show password'}>
                          {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      }
                    />
                    {isSignup && form.password && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex flex-1 gap-1">
                          {[1, 2, 3, 4].map((i) => (
                            <div key={i} className={cx('h-1 flex-1 rounded-full transition', i <= strength ? (strength >= 3 ? 'bg-brand-500' : strength === 2 ? 'bg-amber-400' : 'bg-rose-400') : 'bg-line')} />
                          ))}
                        </div>
                        <span className="w-14 text-right text-xs text-muted">{strengthLabel}</span>
                      </div>
                    )}
                  </Field>
                )}
              </>
            )}

            {isSignup && !otpStage && !twoFa && (
              <div>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700" checked={consent} onChange={(e) => { setConsent(e.target.checked); setFieldErrors((fe) => ({ ...fe, consent: undefined })); }} />
                  <span>
                    I am 18 or older. I agree to the <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-brand-700 underline dark:text-brand-300">terms</a>, and to PlotProof using my details and documents to check property papers for me, as explained in the <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand-700 underline dark:text-brand-300">privacy notice</a>. I can withdraw this at any time.
                  </span>
                </label>
                {fieldErrors.consent && <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{fieldErrors.consent}</p>}
              </div>
            )}

            {error && <Alert tone="danger">{error}</Alert>}

            <Button type="submit" size="lg" className="w-full" loading={busy} iconRight={ArrowRight}>
              {twoFa ? 'Verify & continue' : otpStage ? 'Log in' : isSignup ? 'Create account' : method === 'otp' ? 'Send me a code' : 'Log in'}
            </Button>
          </form>

          {!otpStage && !twoFa && (
            <p className="mt-6 text-center text-sm text-muted">
              {isSignup ? 'Already have an account? ' : 'New to PlotProof? '}
              <button onClick={() => navigate(isSignup ? '/login' : '/signup')} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
                {isSignup ? 'Log in' : 'Create a free account'}
              </button>
            </p>
          )}

          {isSignup && !otpStage && (
            <p className="mt-4 text-center text-xs text-muted">Are you a verification officer? Officer accounts are created by your administrator.</p>
          )}

          {demo && !otpStage && !twoFa && (
            <div className="mt-10 rounded-2xl border border-dashed border-line-strong p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <Sparkles className="h-3.5 w-3.5" /> Try a demo account
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {DEMO.map((d) => (
                  <button key={d.role} type="button" onClick={() => applyDemo(d)} className="btn btn-sm btn-secondary">{d.role}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
