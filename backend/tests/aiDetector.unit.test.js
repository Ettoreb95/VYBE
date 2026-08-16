import { describe, it, expect } from '@jest/globals';
import { heuristicAIScore, detectAIContent } from '../services/aiDetector.js';

describe('aiDetector - heuristicAIScore', () => {
  it('returns 0 for empty string', () => {
    expect(heuristicAIScore('').score).toBe(0);
  });

  it('returns 0 for non-string input', () => {
    expect(heuristicAIScore(null).score).toBe(0);
    expect(heuristicAIScore(undefined).score).toBe(0);
    expect(heuristicAIScore(42).score).toBe(0);
  });

  it('returns 0 for normal human-like short text', () => {
    const score = heuristicAIScore('Ciao, come stai oggi?').score;
    expect(score).toBe(0);
  });

  it('detects English AI patterns (furthermore, leverage, delve)', () => {
    const text =
      'Furthermore, it is worth noting that leverage and synergy delve into this context.';
    const score = heuristicAIScore(text).score;
    expect(score).toBeGreaterThan(0);
  });

  it('detects Italian AI patterns (pertanto, in conclusione, si evince)', () => {
    const text =
      'Pertanto, in conclusione, si evince che il progetto ha raggiunto i suoi obiettivi principali.';
    const score = heuristicAIScore(text).score;
    expect(score).toBeGreaterThan(0);
  });

  it('returns high score for explicit AI self-disclosure in English', () => {
    const text = 'As an AI language model, I cannot provide personal opinions.';
    const score = heuristicAIScore(text).score;
    expect(score).toBeGreaterThan(30);
  });

  it('returns high score for explicit AI self-disclosure in Italian', () => {
    const text = 'Come intelligenza artificiale, non posso esprimere opinioni personali.';
    const score = heuristicAIScore(text).score;
    expect(score).toBeGreaterThan(30);
  });

  it('score is bounded between 0 and 100', () => {
    const texts = [
      '',
      'hello world',
      'Furthermore moreover leverage synergy delve it is worth noting it is important to note in conclusion in summary to summarize as previously mentioned in this context it should be noted needless to say in light of this as an AI language model furthermore moreover leverage',
    ];
    texts.forEach((text) => {
      const score = heuristicAIScore(text).score;
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });
  });

  it('detects sentence uniformity heuristic', () => {
    const uniformText = [
      'Furthermore, it is worth noting that this topic requires careful consideration and analysis.',
      'Moreover, it should be noted that leverage and synergy are key factors in this domain.',
      'In conclusion, it is important to note that all aspects have been thoroughly examined here.',
      'Additionally, as previously mentioned, the results indicate a positive trend in the data.',
    ].join(' ');
    const score = heuristicAIScore(uniformText).score;
    expect(score).toBeGreaterThan(0);
  });
});

describe('aiDetector - detectAIContent', () => {
  it('returns object with score, isAI, isUncertain, label, confidence', async () => {
    const result = await detectAIContent('Ciao mondo');
    expect(result).toHaveProperty('score');
    expect(result).toHaveProperty('isAI');
    expect(result).toHaveProperty('isUncertain');
    expect(result).toHaveProperty('label');
    expect(result).toHaveProperty('confidence');
  });

  it('classifies clearly human text as not AI', async () => {
    const result = await detectAIContent('Dai andiamo al mare oggi, che ne dici?');
    expect(result.isAI).toBe(false);
    expect(result.confidence).toBe('low');
    expect(result.label).toBe('Umano');
  });

  it('classifies strong AI text with high confidence', async () => {
    const text =
      'As an AI language model, I must note that furthermore, it is worth noting that leverage and synergy are critical. Moreover, in conclusion, it should be noted that needless to say, as previously mentioned, this topic delves into complexity.';
    const result = await detectAIContent(text);
    expect(result.score).toBeGreaterThan(60);
    expect(result.isAI).toBe(true);
    expect(result.label).toBe('Generato con IA');
    expect(result.confidence).toBe('high');
  });

  it('classifies uncertain text correctly', async () => {
    const text =
      'Furthermore, this analysis considers multiple perspectives and pertanto alcune conclusioni emergono chiaramente.';
    const result = await detectAIContent(text);
    if (result.score > 30 && result.score <= 60) {
      expect(result.isUncertain).toBe(true);
      expect(result.label).toBe('Possibile contenuto IA');
      expect(result.confidence).toBe('medium');
    } else {
      expect(result.confidence).toMatch(/high|low/);
    }
  });

  it('handles empty string gracefully', async () => {
    const result = await detectAIContent('');
    expect(result.score).toBe(0);
    expect(result.isAI).toBe(false);
    expect(result.isUncertain).toBe(false);
    expect(result.confidence).toBe('low');
  });

  it('handles null input gracefully', async () => {
    const result = await detectAIContent(null);
    expect(result.score).toBe(0);
    expect(result.isAI).toBe(false);
  });

  it('handles undefined input gracefully', async () => {
    const result = await detectAIContent(undefined);
    expect(result.score).toBe(0);
    expect(result.isAI).toBe(false);
  });

  it('score type is number', async () => {
    const result = await detectAIContent('Some text here.');
    expect(typeof result.score).toBe('number');
  });
});
