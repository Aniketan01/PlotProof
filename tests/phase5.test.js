import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  generateTotpCode,
  verifyTotpCode,
  validateRegistrationInput,
  requireAuth,
  requireRole
} from '../server/services/authService.js';

describe('Phase 5 — Password Hashing, JWT & Input Validation', () => {
  it('hashes and verifies password with bcrypt', () => {
    const hash = hashPassword('SecurePass@2026');
    expect(hash).not.toBe('SecurePass@2026');
    expect(verifyPassword('SecurePass@2026', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies JWT with role payload', () => {
    const token = signJwt({ id: 1, email: 'buyer@test.in', role: 'buyer', name: 'Buyer', national_id: 'UID-1' });
    const decoded = verifyJwt(token);
    expect(decoded.role).toBe('buyer');
    expect(decoded.email).toBe('buyer@test.in');
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  it('validates registration input fields', () => {
    expect(validateRegistrationInput({ name: 'A', email: 'bad', password: '123', role: 'admin', nationalId: '' }).valid).toBe(false);
    expect(validateRegistrationInput({ name: 'Anand Verma', email: 'anand@citizen.in', password: 'Password@1', role: 'buyer', nationalId: 'IND-UID-1234' }).valid).toBe(true);
  });
});

describe('Phase 5 — Officer 2FA TOTP & Role-Based Permissions', () => {
  it('generates and verifies 6-digit TOTP code', () => {
    const secret = 'PLOTPROOF_OFFICER_2FA_SECRET';
    const now = Date.now();
    const code = generateTotpCode(secret, 0, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, '000000', now)).toBe(false);
  });

  it('enforces role-based permissions via requireAuth + requireRole', () => {
    const makeRes = () => {
      const res = { statusCode: 200, body: null };
      res.status = (c) => { res.statusCode = c; return res; };
      res.json = (b) => { res.body = b; return res; };
      return res;
    };

    // Buyer token rejected on officer route
    const buyerToken = signJwt({ id: 1, email: 'b@t.in', role: 'buyer', name: 'B', national_id: '1' });
    const reqBuyer = { headers: { authorization: `Bearer ${buyerToken}` } };
    const resBuyer = makeRes();
    let nextCalled = false;
    requireAuth(reqBuyer, resBuyer, () => {
      requireRole('officer')(reqBuyer, resBuyer, () => { nextCalled = true; });
    });
    expect(nextCalled).toBe(false);
    expect(resBuyer.statusCode).toBe(403);

    // Officer token allowed on officer route
    const offToken = signJwt({ id: 2, email: 'o@t.in', role: 'officer', name: 'O', national_id: '2' });
    const reqOff = { headers: { authorization: `Bearer ${offToken}` } };
    const resOff = makeRes();
    let offNext = false;
    requireAuth(reqOff, resOff, () => {
      requireRole('officer')(reqOff, resOff, () => { offNext = true; });
    });
    expect(offNext).toBe(true);
  });
});
