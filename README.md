# PlotProof

**Property document verification for Karnataka — clear answers, expert review, certificates anyone can check.**

PlotProof helps people buying property check the seller’s documents *before* they pay. Buyers upload seven documents, the platform reads and cross-checks them (English, ಕನ್ನಡ, हिन्दी), runs fraud checks, collects the seller’s consent by OTP, and a verification officer signs off. The buyer receives a PDF report and a QR-verifiable certificate.

> PlotProof is an independent verification service. It is not a government portal and does not register property — registration still happens at the Sub-Registrar office.

---

## What’s inside

| For | What they get |
| --- | --- |
| **Buyers** | Guided 4-step flow that always shows the next action · plain-language help for every document (“what is it / where to get it”) · drag-and-drop uploads · live progress · messages with the officer · PDF report and certificate |
| **Sellers** | Their sales in one place · consent by one-time code |
| **Officers** | Review queue with filters and search · side-by-side document viewer with extracted fields · approve / reject (with reason) / request documents · analytics · full audit log |
| **Anyone** | Public certificate check at `/verify/<CERT-ID>` · free stamp-duty calculator |

**Checks performed:** fuzzy name matching, survey-number and area cross-checks, EC age (≤ 30 days), current-year tax receipt, double-sale detection, duplicate-file (SHA-256) detection, PDF tamper hints, price vs. guidance value, image-quality checks before OCR, and a Low / Medium / High fraud-risk score.

**Security:** bcrypt passwords, JWT sessions, OTP login with attempt limits, officer 2FA (TOTP), role-based access on every officer action, per-user access to applications and uploaded files, ID numbers never sent to the browser in record listings, rate-limited OTP endpoints, and an audit log of every action. Officer accounts cannot be self-registered.

---

## Quick start

Requires **Node.js 22.5+** (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env      # then set JWT_SECRET to a long random string
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:5000

In development the login page shows **Try a demo account** (Buyer, Seller, Officer). OTP and 2FA codes are shown on screen in development only.

| Role | Email | Password |
| --- | --- | --- |
| Buyer | anand.verma@citizen.in | CitizenPass@2026 |
| Seller | priya.nair@property.in | SellerPass@2026 |
| Officer | registrar.zone1@rev.gov.in | OfficerSecure#99 |

## Production

```bash
npm run build
NODE_ENV=production APP_BASE_URL=https://your-domain.com npm start
```

`npm start` serves both the API and the built website from one Node process on `PORT` (default 5000), so it runs on any Node host (Render, Railway, a VPS…). In production, OTP / 2FA codes are **not** returned by the API — connect an SMS / email provider in `server/index.js` (`/api/auth/otp`, `/api/applications/:id/seller-otp`) and configure SMTP in `.env` for notifications.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (port 5000) + Vite dev server (port 5173) |
| `npm run build` | Production build into `dist/` |
| `npm start` | Serve API + built site |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | oxlint |

## Project structure

```
server/
  index.js               API routes, auth & access control, static hosting
  services/              OCR, extraction, fuzzy match, fraud rules, PDFs, stamp duty…
  db/                    SQLite migrations + demo seed data
src/
  App.jsx                Routing, session handling
  lib/                   API client, router, formatting, document guide, progress logic
  components/
    ui.jsx               Design-system primitives (buttons, badges, modal, toasts, OTP input…)
    LandingPage.jsx      Marketing site
    AuthPage.jsx         Sign up / log in (password, one-time code, officer 2FA)
    CertificateVerifyPage.jsx
    StampDutyCalculator.jsx
    portal/              Dashboard: Overview, Verifications, Review queue, Insights, Properties
tests/                   Vitest suites
```

See [THEME_GUIDELINES.md](./THEME_GUIDELINES.md) for the design system.
