# PlotProof design system

Calm, trustworthy and premium — closer to a private bank than a government form. Everything below lives in `src/index.css` and `src/components/ui.jsx`; prefer those over one-off styles.

## Typography
- **Display** — `font-display` (Fraunces): page titles, hero, big numbers.
- **Body / UI** — Inter (`font-sans`, default).
- IDs and codes — `.mono`.

## Colour
- **Brand** — deep jade `brand-50 … brand-950` (`brand-700` primary actions, `brand-900` dark panels).
- **Accent** — `gold-500` only for certificate / seal details.
- **Surfaces** (switch automatically in dark mode): `bg-canvas` page, `bg-surface` cards, `bg-subtle` wells, `border-line` / `border-line-strong`, text `text-ink` (headings), `text-body`, `text-muted`.
- **Status** — `<Badge tone="success|warning|danger|info|neutral">`. Use the friendly labels from `appStatus()` in `src/lib/docs.js`.

## Components
- Buttons: `<Button variant="primary|dark|secondary|ghost|danger" size="sm|md|lg" loading icon>`.
- Cards: `.card` (+ `.card-hover` for clickable cards).
- Inputs: `.input` inside `<Field label hint error>`.
- Feedback: `useToast()` for results of actions, `<Alert>` for persistent messages, `<Modal>` for confirmations. Never use `alert()`.
- Empty and loading states: `<EmptyState>` and `<Skeleton>` — no blank screens.

## Motion
The survey map is the signature: use `<SurveyMap>` for dark panels. Building blocks live in `src/components/motion.jsx`.
- `<Reveal>` brings content in once when scrolled to. `<Collapse>` opens and closes panels. `useTween()` moves numbers.
- Classes: `.stagger` (children arrive in turn), `.pop` (a tick appears), `.stamp-in` (a certificate lands), `.slide-step` (next step in a form).
- Motion must mean something: scanning, matching, stamping, moving to the next step. Nothing loops except while work is in progress.
- Everything stays visible and still when the device asks for reduced motion. Keep starting states inside the `no-preference` block in `index.css`.

## Writing
- Plain language. Say what happened and what to do next (“Upload 3 more documents”), not system jargon.
- Each screen should make the next step obvious.
- Don’t present PlotProof as a government body.
