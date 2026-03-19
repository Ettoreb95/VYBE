import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import store from '../../redux/store';
import DesignPreview from '../DesignPreview';

describe('DesignPreview', () => {
  it('renderizza senza crash', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <DesignPreview />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText(/Design Preview/i)).toBeDefined();
  });
});
