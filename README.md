# PlotProof

**Property document checks for Karnataka, decided by people.**

Buyers add a property and its papers. PlotProof reads them (English, ಕನ್ನಡ, हिन्दी), compares names, survey numbers, sizes and prices, looks for signs of editing, and asks the seller to confirm by mobile code. A verification officer then confirms each paper is genuine, looks up official records, and decides. The system never approves anything by itself.

> PlotProof is a private, independent service. It is not a government portal, is not connected to government systems, and does not register property.

**See [docs/ROADMAP.md](./docs/ROADMAP.md)** for what is done and what comes next.

**Read [docs/GOVERNMENT_READINESS.md](./docs/GOVERNMENT_READINESS.md)** for the legal rules behind the product, the launch checklist and known gaps.

## Security and privacy

- Files encrypted at rest (AES-256-GCM). Full Aadhaar numbers refused on IDs and masked in text.
- Officers need a password and an authenticator code. Officer accounts are made only with `npm run create-officer`.
- Buyers see only their own files. Sellers see a sale only after proving the mobile number the buyer entered.
- Certificates have random IDs and an Ed25519 signature, and can be revoked. The public page masks names.
- Audit entries are hash-linked, so a changed or removed entry shows up.
- Consent, withdrawal, data download, erasure and a 90-day grievance queue.
- Production refuses to start with missing secrets or a demo database.

---

## Quick start

Requires **Node.js 22.5+** (uses the built-in `node:sqlite`).

```bash
npm install
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:5000

In development the login page shows **Try a demo account** (Buyer, Seller, Officer). OTP and 2FA codes are shown on screen in development only.

| Role | Email | Password |
| --- | --- | --- |
| Buyer | anand.verma@citizen.in | CitizenPass@2026 |
| Seller | priya.nair@property.in | SellerPass@2026 |
| Officer | officer@demo.plotproof.in | OfficerSecure#99 |

## Production

```bash
npm run generate-secrets     # put the output in your host's secret settings
npm run build
OFFICER_PASSWORD='a long passphrase' npm run create-officer -- "Full Name" officer@yourcompany.com
npm start                    # with NODE_ENV=production and an https APP_BASE_URL
```

See `.env.example` for every setting. `DB_PATH` and `server/uploads` must be on a persistent, backed-up disk. Seller confirmation needs an SMS gateway (`SMS_WEBHOOK_URL`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (port 5000) + Vite dev server (port 5173) |
| `npm run build` | Production build into `dist/` |
| `npm start` | Serve API + built site |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | oxlint |
| `npm run samples` | Make practice papers, including altered ones, for demonstrations |
| `npm run backup` | Encrypted backup of the database and files |
| `npm run backup:check` | Prove the newest backup can be restored |

## Project structure

```
server/
  app.js                 Security setup, sessions, static hosting
  routes/                Account & privacy routes; application, officer & certificate routes
  services/              OCR, extraction, fuzzy match, fraud rules, PDFs, stamp duty…
  db/                    SQLite migrations + demo seed data
shared/propertyRules.js  Property types, required papers and official checks (API + website)
src/
  App.jsx                Routing, session handling
  lib/                   API client, router, formatting, document guide, progress logic
  components/
    ui.jsx               Design-system primitives (buttons, badges, modal, toasts, OTP input…)
    LandingPage.jsx      Marketing site
    AuthPage.jsx         Sign up / log in (password, one-time code, officer 2FA)
    CertificateVerifyPage.jsx
    StampDutyCalculator.jsx
    LegalPages.jsx       Privacy, terms, accessibility, grievances
    portal/              Dashboard: verifications, review queue, official checks, insights, account
tests/                   Vitest suites
```

See [THEME_GUIDELINES.md](./THEME_GUIDELINES.md) for the design system.
