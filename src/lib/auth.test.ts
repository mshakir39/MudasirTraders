/** @jest-environment node */
import { describe, it, expect, beforeAll } from '@jest/globals';
import {
  isAllowedAdminEmail,
  createDashboardUnlockToken,
  verifyDashboardUnlockToken,
  constantTimeEqual,
} from './authCrypto';

describe('auth security helpers', () => {
  beforeAll(() => {
    process.env.NEXTAUTH_SECRET = 'test-secret-for-unit-tests-only';
  });

  describe('isAllowedAdminEmail', () => {
    it('allows valid @mudasirtraders.com emails case-insensitively', () => {
      expect(isAllowedAdminEmail('owner@mudasirtraders.com')).toBe(true);
      expect(isAllowedAdminEmail('OWNER@MUDASIRTRADERS.COM')).toBe(true);
      expect(isAllowedAdminEmail('  staff@MudasirTraders.com  ')).toBe(true);
    });

    it('rejects external domains and invalid values', () => {
      expect(isAllowedAdminEmail('user@gmail.com')).toBe(false);
      expect(isAllowedAdminEmail('owner@mudasirtraders.com.evil.com')).toBe(
        false
      );
      expect(isAllowedAdminEmail('')).toBe(false);
      expect(isAllowedAdminEmail(null)).toBe(false);
      expect(isAllowedAdminEmail(undefined)).toBe(false);
    });
  });

  describe('dashboard unlock token signing', () => {
    it('verifies a freshly signed token', () => {
      const token = createDashboardUnlockToken(60);
      expect(verifyDashboardUnlockToken(token)).toBe(true);
    });

    it('rejects tampered tokens', () => {
      const token = createDashboardUnlockToken(60);
      const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');
      expect(verifyDashboardUnlockToken(tampered)).toBe(false);
      expect(verifyDashboardUnlockToken('true')).toBe(false);
      expect(verifyDashboardUnlockToken('')).toBe(false);
      expect(verifyDashboardUnlockToken(null)).toBe(false);
    });

    it('rejects expired tokens', () => {
      const expired = createDashboardUnlockToken(-10);
      expect(verifyDashboardUnlockToken(expired)).toBe(false);
    });
  });

  describe('constantTimeEqual', () => {
    it('matches identical strings and rejects differing strings', () => {
      expect(constantTimeEqual('SuperSecret!1', 'SuperSecret!1')).toBe(true);
      expect(constantTimeEqual('SuperSecret!1', 'SuperSecret!2')).toBe(false);
      expect(constantTimeEqual('short', 'much-longer-string')).toBe(false);
    });
  });
});
