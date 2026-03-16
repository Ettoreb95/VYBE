/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import User from '../models/user.model.js';

describe('User Model fields (S20)', () => {
  it('contiene campi onboarding & retention con default coerenti', async () => {
    const u = new User({
      username: `model_user_${Date.now()}`,
      email: `model_user_${Date.now()}@example.com`,
      password: 'hash',
      name: 'Test',
      surname: 'User',
      age: 25,
      country: 'IT',
      sex: 'M',
    });
    expect(u.onboardingCompleted).toBe(false);
    expect(Array.isArray(u.interests)).toBe(true);
    expect(u.loginStreak).toBe(0);
    expect(u.totalPoints).toBe(0);
  });

  it('contiene preferredLanguage, subscriptionPlan ed expoPushToken', () => {
    const u = new User({
      username: `model_user2_${Date.now()}`,
      email: `model_user2_${Date.now()}@example.com`,
      password: 'hash',
      name: 'Foo',
      surname: 'Bar',
      age: 22,
      country: 'IT',
      sex: 'F',
    });
    expect('preferredLanguage' in u).toBe(true);
    expect('subscriptionPlan' in u).toBe(true);
    expect('expoPushToken' in u).toBe(true);
  });
});
