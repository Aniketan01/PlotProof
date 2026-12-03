# 🏛️ PlotProof
### Document Verification & Digital Title Conveyance System

**PlotProof** is a transparent, digital land conveyance portal designed under the Karnataka Land Revenue & Title Registration framework. It supports multi-language OCR (`eng`, `kan`, `hin`), fuzzy name matching, confidence scoring, fraud risk detection, seller OTP consent, PDF reports with QR verification, admin analytics, officer 2FA, dark mode, and i18n (`EN` / `ಕನ್ನಡ` / `हिन्दी`).

---

## ✨ Key Features (Phases 1–5)
- **Verification Accuracy:** Fuzzy name matching (`Levenshtein` + initial matching), 0–100% confidence score with per-document breakdown, regex/NER field extraction, Tesseract.js OCR (`eng` + `kan` + `hin`), and pre-OCR image quality checks (resolution, brightness, sharpness).
- **Fraud Prevention:** Duplicate survey # detection, EC ≤ 30 days & current financial-year tax receipt checks, seller OTP consent gate, SHA-256 file hashing & duplicate hash detection, PDF/JPG/PNG validation + PDF metadata tamper hints, guidance-value price sanity check, and Low/Medium/High fraud risk scoring.
- **Buyer & Officer Experience:** 5-step application timeline tracker, targeted re-upload for failed/missing documents, side-by-side document & OCR viewer, officer comments, request-more-documents workflow, SMTP email notifications, and filterable audit log viewer.
- **Outputs & Analytics:** Downloadable PDF verification report, QR-coded digital transfer certificate PDF + public verification page (`/?cert=<CERT_ID>`), Recharts admin analytics dashboard, and Karnataka stamp duty calculator.
- **Security & Polish:** `bcrypt` password hashing, JWT session expiry, OTP rate limiting, officer 2FA (TOTP), role-based access middleware, responsive mobile layout, dark mode, and `i18next` UI (`EN`, `kn`, `hi`).

---

## 🚀 Setup & Running

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` and customize secrets/thresholds:
```bash
cp .env.example .env
```

### 3. Run Development Servers (API + Vite Frontend)
```bash
npm run dev
```
- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend API: [http://localhost:5000](http://localhost:5000)

### 4. Run Unit Tests & Production Build
```bash
npm test
npm run build
```

---

## 🧪 Seeded Test Cases & Demo Flow
1. **Valid / Approved (`APP-2026-001`):** `SY-452/3A`, 94% confidence, Low risk, certificate `CERT-2026-001` verifiable at `http://localhost:5173/?cert=CERT-2026-001`.
2. **Rejected (`APP-2026-002`):** `SY-912/7`, missing Tax Receipt & Khata/RTC, 42% confidence, High risk.
3. **Fuzzy Mismatch / Needs Review (`APP-2026-003`):** `SY-108/1B`, `"Ramesh K."` vs `"Ramesh Kumar"`, 79% confidence, Medium risk.
4. **Duplicate Sale (`APP-2026-004`):** `SY-229/4C` already `Transferred`, flagged & rejected.

Use **1-Click Demo Fill** on the Login page (`Buyer`, `Seller`, `Officer` with 2FA autofill) to test each role.

---

## 🤝 Collaboration & AI Guidelines
All project files are unlocked for collaboration between both partners. Before modifying existing code or styles, AI agents will ask for confirmation. Refer to [`AI_FILE_LOCKS.md`](./AI_FILE_LOCKS.md) for details.
