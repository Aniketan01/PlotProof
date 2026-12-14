import React, { useEffect, useRef, useState } from 'react';
import { cx } from './ui';

/** All motion here is switched off when the visitor's device asks for reduced motion. */
export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** True once the element has scrolled into view (and stays true). */
export function useInView(options = { threshold: 0.15 }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  const { threshold, rootMargin } = options;
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold, rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold, rootMargin]);
  return [ref, seen];
}

/** Content rises gently into place the first time it is scrolled to. */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const [ref, seen] = useInView({ threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  return (
    <Tag ref={ref} className={cx('reveal', seen && 'is-seen', className)} style={{ transitionDelay: seen ? `${delay}ms` : undefined }} {...rest}>
      {children}
    </Tag>
  );
}

/** Moves a number smoothly from its last value to the new one. */
export function useTween(target, duration = 700, from) {
  const [value, setValue] = useState(() => (from !== undefined && !prefersReducedMotion() ? from : target));
  const current = useRef(value);
  useEffect(() => {
    const start = current.current;
    if (start === target) return undefined;
    const quick = prefersReducedMotion() || document.hidden;
    const t0 = performance.now();
    let frame;
    const tick = (now) => {
      const p = quick ? 1 : Math.min(1, (now - t0) / duration);
      current.current = p === 1 ? target : start + (target - start) * (1 - (1 - p) ** 4);
      setValue(current.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    if (quick) tick(t0);
    else frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

/** Opens and closes to its natural height. Closed content cannot be reached by keyboard. */
export function Collapse({ open, children, className = '' }) {
  return (
    <div className={cx('collapse-grid', open && 'is-open')} inert={!open}>
      <div className="min-h-0 overflow-hidden"><div className={className}>{children}</div></div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Survey map: the visual signature of PlotProof                       */
/* ------------------------------------------------------------------ */
const V = [
  [[-20, -14], [132, -20], [268, -10], [418, -22], [566, -12], [742, -20]],
  [[-24, 118], [118, 132], [286, 112], [404, 138], [584, 120], [744, 134]],
  [[-18, 262], [142, 250], [270, 274], [430, 258], [562, 282], [746, 264]],
  [[-26, 404], [122, 418], [292, 398], [414, 424], [590, 402], [742, 420]],
  [[-16, 536], [138, 524], [276, 548], [436, 530], [568, 552], [748, 534]],
  [[-22, 668], [126, 660], [288, 672], [410, 658], [582, 670], [744, 662]]
];
const path = (pts) => `M${pts.map((p) => p.join(' ')).join('L')}Z`;
const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const CELLS = V.slice(0, -1).flatMap((row, r) => row.slice(0, -1).map((_, c) => {
  const pts = [V[r][c], V[r][c + 1], V[r + 1][c + 1], V[r + 1][c]];
  const cx0 = pts.reduce((s, p) => s + p[0], 0) / 4;
  const cy0 = pts.reduce((s, p) => s + p[1], 0) / 4;
  return { r, c, pts, center: [cx0, cy0], no: 32 + r * 5 + c };
}));
// Some survey numbers are divided into hissas, as on a real village map
const SPLITS = [[0, 1], [1, 3], [2, 0], [3, 2], [3, 4], [4, 1]].map(([r, c]) => [mid(V[r][c], V[r][c + 1], 0.46), mid(V[r + 1][c], V[r + 1][c + 1], 0.54)]);
const HOME = { r: 2, c: 3 };
const home = CELLS.find((x) => x.r === HOME.r && x.c === HOME.c);

export const HOME_PLOT_NUMBER = String(home.no);

export function SurveyMap({ className = '', highlight = true, labels = true }) {
  const [ref, seen] = useInView({ threshold: 0.05 });
  return (
    <svg ref={ref} viewBox="0 0 720 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={cx('survey-map', seen && 'is-seen', className)}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        {CELLS.map((c) => <path key={c.no} d={path(c.pts)} pathLength="1" className="map-line" style={{ '--d': `${(c.r + c.c) * 90}ms` }} />)}
        {SPLITS.map(([a, b], i) => <path key={i} d={`M${a.join(' ')}L${b.join(' ')}`} pathLength="1" className="map-line" strokeOpacity="0.6" style={{ '--d': `${700 + i * 80}ms` }} />)}
      </g>
      {/* Village tank */}
      <g className="map-fade" style={{ '--d': '900ms' }}>
        <path d="M30 432 C58 414 104 428 112 456 C120 490 92 518 62 514 C28 510 8 458 30 432Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeOpacity="0.5" />
        <path d="M38 462q10-6 20 0t20 0M44 482q10-6 20 0t20 0" fill="none" stroke="currentColor" strokeOpacity="0.5" />
      </g>
      {/* Road */}
      <path d="M-20 214 C150 176 250 236 360 196 S600 178 750 214" className="map-road" fill="none" strokeWidth="20" />
      <path d="M-20 214 C150 176 250 236 360 196 S600 178 750 214" pathLength="1" className="map-line" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="1" style={{ '--d': '300ms' }} />
      {labels && (
        <g className="map-fade" fill="currentColor" fillOpacity="0.62" fontSize="13" textAnchor="middle" style={{ '--d': '1100ms' }}>
          {CELLS.filter((c) => c !== home && !(c.r === 3 && c.c === 0) && c.r !== 1).map((c) => <text key={c.no} x={c.center[0]} y={c.center[1] + 4}>{c.no}</text>)}
        </g>
      )}
      {highlight && (
        <g className="map-home">
          <path d={path(home.pts)} className="map-home-fill" />
          <path d={path(home.pts)} pathLength="1" className="map-home-line" fill="none" />
          {home.pts.map((p) => <circle key={p.join()} cx={p[0]} cy={p[1]} r="4.5" className="map-home-dot" />)}
          <text x={home.center[0]} y={home.center[1] + 9} textAnchor="middle" fontSize="25" fontWeight="700" className="map-home-text">{home.no}</text>
        </g>
      )}
    </svg>
  );
}
