import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import LegalPage from './LegalPage';

vi.mock('../hooks/useSettings', () => ({
  useSettings: () => ({
    settings: {
      business_name: 'CitiMaids Cleaning Services',
      contact_number: '+971 52 634 9461',
      business_email: 'info@citi-maids.com',
      business_address: 'Aljazeera Tower, Room 45, Hamdan St, Abu Dhabi, UAE',
    },
    loading: false,
    error: null,
  }),
}));

describe('LegalPage', () => {
  it('renders Terms of Service content with business details and privacy link', () => {
    render(
      <MemoryRouter>
        <LegalPage documentType="terms" />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Terms of Service' })).toBeInTheDocument();
    expect(screen.getByText(/Scope of Services & Booking Estimates/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Read Privacy Policy/i })).toHaveAttribute(
      'href',
      '/privacy'
    );
    expect(screen.getByText(/CitiMaids Cleaning Services/i)).toBeInTheDocument();
  });

  it('renders Privacy Policy content with terms link', () => {
    render(
      <MemoryRouter>
        <LegalPage documentType="privacy" />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Privacy Policy' })).toBeInTheDocument();
    expect(screen.getByText(/Information We Collect/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Read Terms of Service/i })).toHaveAttribute(
      'href',
      '/terms'
    );
  });
});
