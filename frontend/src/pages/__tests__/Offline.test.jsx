import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import store from '../../redux/store';
import Offline from '../Offline';

describe('Offline', () => {
  it('renderizza senza crash', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <Offline />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText(/Sei offline/i)).toBeDefined();
  });
});
