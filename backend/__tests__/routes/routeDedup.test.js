import request from 'supertest';
import { app } from '../../app.js';

describe('Route deduplication - GET /api/users/me', () => {
  it('deve essere registrata una sola volta nella route stack', () => {
    const stack = (app.router && app.router.stack) || (app._router && app._router.stack) || [];
    const matches = stack.filter(
      (layer) =>
        layer.route &&
        layer.route.path === '/api/users/me' &&
        layer.route.methods.get
    );
    expect(matches.length).toBe(1);
  });
});
