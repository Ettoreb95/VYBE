import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import useFeatureFlag from '../useFeatureFlag';
import { http, HttpResponse } from 'msw';
import { server } from '../../../tests/msw/server.js';

function Probe({ flag }) {
  const { enabled, loading, error } = useFeatureFlag(flag);
  return (
    <div>
      <div data-testid="enabled">{String(enabled)}</div>
      <div data-testid="loading">{String(loading)}</div>
      <div data-testid="error">{error || ''}</div>
    </div>
  );
}

describe('useFeatureFlag', () => {
  it('ritorna enabled=true quando l’API risponde positivamente', async () => {
    server.use(
      http.get('*/api/flags/:flag', () => {
        return HttpResponse.json({ enabled: true });
      }),
    );
    render(<Probe flag="beta" />);
    // loading true iniziale
    expect(screen.getByTestId('loading').textContent).toBe('true');
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(screen.getByTestId('enabled').textContent).toBe('true');
    expect(screen.getByTestId('error').textContent).toBe('');
  });

  it('ritorna enabled=false ed error="unavailable" su errore API', async () => {
    server.use(
      http.get('*/api/flags/:flag', () => {
        return new HttpResponse(null, { status: 503 });
      }),
    );
    render(<Probe flag="beta" />);
    await waitFor(() => expect(screen.getByTestId('loading').textContent).toBe('false'));
    expect(screen.getByTestId('enabled').textContent).toBe('false');
    expect(screen.getByTestId('error').textContent).toBe('unavailable');
  });
});
