import { describe, it, expect } from '@jest/globals';
import User from '../models/user.model.js';
import {
  recalculateBadge,
  processIspiraCascade,
  incrementTopicMetric,
} from '../services/reputationService.js';

describe('ReputationService - badge & metriche', () => {
  it('P0-8: recalculateBadge aggiorna level correttamente', async () => {
    const user = await User.create({
      username: 'badge_user',
      email: 'badge@example.com',
      emailHash: 'hashbadge',
      password: 'Password123!',
      topicMemberships: [{ topic: 'medicina', level: 0, vybeReceived: 50, contributionsCount: 20 }],
    });
    const updated = await recalculateBadge(user._id, 'medicina');
    expect(updated?.level).toBe(2);
  });

  it('P1-1: ispira cascade — sharer e autore originale ricevono metriche', async () => {
    const a = await User.create({
      username: 'authorA',
      email: 'a@example.com',
      emailHash: 'hashA',
      password: 'Password123!',
      topicMemberships: [
        { topic: 'medicina', level: 0, vybeReceived: 0, contributionsCount: 0, ispiraReceived: 0 },
      ],
    });
    const b = await User.create({
      username: 'sharerB',
      email: 'b@example.com',
      emailHash: 'hashB',
      password: 'Password123!',
      topicMemberships: [
        { topic: 'medicina', level: 0, vybeReceived: 0, contributionsCount: 0, ispiraReceived: 0 },
      ],
    });
    await processIspiraCascade(b._id, a._id, 'medicina');
    const author = await User.findById(a._id).lean();
    const sharer = await User.findById(b._id).lean();
    const aMembership = author.topicMemberships.find((m) => m.topic === 'medicina');
    const bMembership = sharer.topicMemberships.find((m) => m.topic === 'medicina');
    expect(bMembership?.ispiraReceived).toBe(1);
    expect(aMembership?.ispiraReceived).toBeCloseTo(0.3, 5);
  });

  it('P1-4: user.model — topicMemberships non duplica topic (verifica logica applicativa)', async () => {
    const u = await User.create({
      username: 'dedup_user',
      email: 'dedup@example.com',
      emailHash: 'hashdedup',
      password: 'Password123!',
      topicMemberships: [{ topic: 'medicina', level: 0 }],
    });
    await User.findByIdAndUpdate(u._id, {
      $push: { topicMemberships: { topic: 'medicina', level: 1 } },
    });
    const reloaded = await User.findById(u._id).lean();
    const count = (reloaded.topicMemberships || []).filter((m) => m.topic === 'medicina').length;
    expect(count).toBe(1);
  });

  it('P1-5: incrementTopicMetric atomico', async () => {
    const u = await User.create({
      username: 'metric_user',
      email: 'metric@example.com',
      emailHash: 'hashmetric',
      password: 'Password123!',
      topicMemberships: [{ topic: 'medicina', level: 0, vybeReceived: 0 }],
    });
    const after = await incrementTopicMetric(u._id, 'medicina', 'vybeReceived', 5);
    expect(after?.vybeReceived).toBe(5);
    const again = await incrementTopicMetric(u._id, 'medicina', 'vybeReceived', 2);
    expect(again?.vybeReceived).toBe(7);
  });
});
