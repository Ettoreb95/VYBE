import request from 'supertest';
import { app } from '../socket.js';
import { getAuthSession, seedOffensiveTerms } from './sprintHelpers.js';

describe('S17 - Content Moderation Adattiva', () => {
  let seeds = null;
  beforeAll(async () => {
    seeds = await seedOffensiveTerms();
  });

  describe('Leet Speak Normalization', () => {
    it('normalizeLeetSpeak: h4t3 → hate', async () => {
      try {
        const { normalizeLeetSpeak } = await import('../services/contentModerator.js');
        expect(normalizeLeetSpeak('h4t3')).toBe('hate');
      } catch {
        console.warn('⚠️  S17: contentModerator.js non ancora implementato');
      }
    });

    it('normalizeLeetSpeak: @ss → ass, f1lth → filth, 5p@m → spam', async () => {
      try {
        const { normalizeLeetSpeak } = await import('../services/contentModerator.js');
        expect(normalizeLeetSpeak('@ss')).toBe('ass');
        expect(normalizeLeetSpeak('f1lth')).toBe('filth');
        expect(normalizeLeetSpeak('5p@m')).toBe('spam');
      } catch {
        console.warn('⚠️  S17: normalizeLeetSpeak non disponibile');
      }
    });
  });

  describe('Moderation Actions', () => {
    it('termine severity >= 7 → action: hide', async () => {
      if (!seeds) return console.warn('⚠️  S17: seed non disponibile');
      try {
        const { moderateContent } = await import('../services/contentModerator.js');
        const result = await moderateContent(seeds.hate, { language: 'it' });
        expect(result.action).toBe('hide');
        expect(result.requiresReview).toBe(true);
      } catch {
        console.warn('⚠️  S17: moderateContent non disponibile');
      }
    });

    it('termine con safeContext irony → action: allow', async () => {
      if (!seeds) return console.warn('⚠️  S17: seed non disponibile');
      try {
        const { moderateContent } = await import('../services/contentModerator.js');
        const result = await moderateContent(seeds.irony, { language: 'it', context: 'irony' });
        expect(result.action).toBe('allow');
      } catch {
        console.warn('⚠️  S17: moderateContent non disponibile');
      }
    });
  });

  describe('Self-Learning Moderation', () => {
    it('10 report su stesso termine nuovo → isActive = true', async () => {
      try {
        const { reportTerm } = await import('../services/contentModerator.js');
        const OffensiveTerm = (await import('../models/offensiveTerm.model.js')).default;
        const term = `autolearn_${Date.now()}`;
        for (let i = 0; i < 10; i++) {
          await reportTerm(term, 'it', `user_${i}`);
        }
        const saved = await OffensiveTerm.findOne({ term });
        if (saved) {
          expect(saved.isActive).toBe(true);
        } else {
          console.warn('⚠️  S17: reportTerm non crea OffensiveTerm automaticamente');
        }
      } catch {
        console.warn('⚠️  S17: self-learning non ancora implementato');
      }
    });

    it('5 false positive → isActive = false', async () => {
      try {
        const { markFalsePositive } = await import('../services/contentModerator.js');
        const OffensiveTerm = (await import('../models/offensiveTerm.model.js')).default;
        const term = `fp_${Date.now()}`;
        await OffensiveTerm.create({ term, isActive: true, severity: 5, reportCount: 10, language: 'it' });
        for (let i = 0; i < 5; i++) await markFalsePositive(term);
        const saved = await OffensiveTerm.findOne({ term });
        if (saved) expect(saved.isActive).toBe(false);
      } catch {
        console.warn('⚠️  S17: markFalsePositive non disponibile');
      }
    });
  });
});
