import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, XCircle, Info, X, Loader2 } from 'lucide-react';
import { useTween } from './motion';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

/* ---------------- Logo ---------------- */
export function Logo({ size = 36, withText = true, className = '' }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#0b2e25" />
        <path d="M16 5.5l8.5 3.2v6.6c0 5.3-3.6 9.6-8.5 11.2-4.9-1.6-8.5-5.9-8.5-11.2V8.7L16 5.5z" fill="#1f8a68" />
        <path d="M12 16.2l2.8 2.8 5.4-5.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {withText && (
        <span className="font-display text-[21px] font-semibold tracking-tight text-ink">
          Plot<span className="text-brand-600 dark:text-brand-400">Proof</span>
        </span>
      )}
    </span>
  );
}

/* ---------------- Button ---------------- */
export function Button({ variant = 'primary', size = 'md', loading = false, icon: Icon, iconRight: IconRight, className = '', children, disabled, ...rest }) {
  return (
    <button
      type="button"
      className={cx('btn', `btn-${size}`, `btn-${variant}`, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
      {IconRight && !loading ? <IconRight className="h-4 w-4" /> : null}
    </button>
  );
}

/* ---------------- Badge ---------------- */
export function Badge({ tone = 'neutral', icon: Icon, children, className = '', dot = false }) {
  return (
    <span className={cx('badge', `badge-${tone}`, className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

/* ---------------- Field ---------------- */
export function Field({ label, hint, error, children, htmlFor, optional, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="label">
          {label} {optional && <span className="font-normal text-muted">(optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
          <AlertTriangle className="h-3.5 w-3.5" /> {error}
        </p>
      ) : hint ? (
        <p className="hint">{hint}</p>
      ) : null}
    </div>
  );
}

/* ---------------- Spinner / Skeleton ---------------- */
export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={cx('animate-spin text-brand-600', className)} />;
}

export function Skeleton({ className = '' }) {
  return <div className={cx('skeleton rounded-xl', className)} />;
}

/* ---------------- Alert ---------------- */
const ALERT_STYLES = {
  success: ['border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200', CheckCircle2],
  warning: ['border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200', AlertTriangle],
  danger: ['border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200', XCircle],
  info: ['border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200', Info]
};

export function Alert({ tone = 'info', title, children, action, className = '' }) {
  const [style, Icon] = ALERT_STYLES[tone];
  return (
    <div className={cx('flex items-start gap-3 rounded-xl border p-4 text-sm animate-fade-in', style, className)} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={cx(title && 'mt-0.5', 'opacity-90')}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

/* ---------------- Score ring ---------------- */
export function ScoreRing({ score = 0, size = 96, stroke = 9, label = 'score' }) {
  const value = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = value >= 80 ? '#1f8a68' : value >= 60 ? '#d97706' : '#e11d48';
  const shown = useTween(value, 1100, 0);
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--pp-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (shown / 100) * c}
          opacity={shown < 0.5 ? 0 : 1}
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-display font-semibold leading-none text-ink" style={{ fontSize: size * 0.27 }}><span aria-hidden="true">{Math.round(shown)}%</span><span className="sr-only">{value}%</span></div>
        {size >= 80 && <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</div>}
      </div>
    </div>
  );
}

export function ProgressBar({ value = 0, tone = 'brand', className = '' }) {
  const color = { brand: 'bg-brand-600', success: 'bg-emerald-500', warning: 'bg-amber-500', danger: 'bg-rose-500' }[tone];
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-subtle', className)}>
      <div className={cx('grow-x h-full rounded-full transition-[width] duration-700', color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/* ---------------- Empty state ---------------- */
export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => panelRef.current?.querySelector('input,select,textarea,button')?.focus(), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-brand-950/40 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl animate-scale-in sm:rounded-3xl', width)}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h3 className="text-lg font-semibold">{title}</h3>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <button onClick={onClose} className="-mr-2 rounded-lg p-2 text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-subtle/50 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Toasts ---------------- */
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((tone, title, message) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, tone, title, message }]);
    setTimeout(() => dismiss(id), tone === 'danger' ? 7000 : 4500);
  }, [dismiss]);

  const api = React.useMemo(() => ({
    success: (title, message) => push('success', title, message),
    error: (title, message) => push('danger', title, message),
    info: (title, message) => push('info', title, message),
    warning: (title, message) => push('warning', title, message)
  }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[200] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end">
          {toasts.map((t) => {
            const [style, Icon] = ALERT_STYLES[t.tone];
            return (
              <div key={t.id} className={cx('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border p-4 text-sm shadow-[var(--shadow-lift)] animate-fade-up', style)}>
                <Icon className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t.title}</div>
                  {t.message && <div className="mt-0.5 opacity-90">{t.message}</div>}
                </div>
                <button onClick={() => dismiss(t.id)} className="opacity-60 hover:opacity-100" aria-label="Dismiss">
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ---------------- OTP input ---------------- */
export function OtpInput({ value, onChange, length = 6, autoFocus = false, invalid = false }) {
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  const setAt = (i, ch) => {
    const arr = digits.slice();
    arr[i] = ch;
    onChange(arr.join('').slice(0, length));
  };

  return (
    <div className="flex gap-2">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          maxLength={1}
          className={cx(
            'h-12 w-11 rounded-xl border bg-surface text-center font-mono text-lg font-semibold text-ink outline-none transition focus:ring-4 sm:w-12',
            invalid ? 'border-rose-400 focus:ring-rose-500/15' : 'border-line-strong focus:border-brand-500 focus:ring-brand-500/15'
          )}
          onChange={(e) => {
            const ch = e.target.value.replace(/\D/g, '').slice(-1);
            setAt(i, ch);
            if (ch && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
            if (text) {
              e.preventDefault();
              onChange(text);
              refs.current[Math.min(text.length, length - 1)]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- Section heading ---------------- */
export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  const box = useRef(null);
  const [pill, setPill] = useState(null);
  // The highlight slides to the chosen tab
  useLayoutEffect(() => {
    const el = box.current;
    const measure = () => {
      const on = el.querySelector('[aria-selected="true"]');
      if (on) setPill({ left: on.offsetLeft, width: on.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value, tabs.length]);

  return (
    <div ref={box} className={cx('relative inline-flex max-w-full rounded-xl border border-line bg-subtle p-1', className)} role="tablist">
      {pill && <span aria-hidden="true" className="absolute inset-y-1 rounded-lg bg-surface shadow-sm transition-[left,width] duration-300 ease-out" style={pill} />}
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            'relative flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors',
            value === t.value ? 'text-ink' : 'text-muted hover:text-ink'
          )}
        >
          {t.icon && <t.icon className="h-4 w-4" />}
          {t.label}
          {t.count !== undefined && (
            <span className={cx('rounded-md px-1.5 text-[11px]', value === t.value ? 'bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200' : 'bg-line/60')}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
