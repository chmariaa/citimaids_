import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getTodayGST } from '../components/booking/DatePicker';
import api from '../api/axios';
import RootLayout from '../layouts/RootLayout';
import BookingPage from './BookingPage';

let mockSettingsState = {};

vi.mock('../hooks/useSettings', () => ({
  useSettings: () => ({
    settings: mockSettingsState,
    loading: false,
    error: null,
  }),
  clearSettingsCache: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
  }),
}));

vi.mock('../hooks/useServices', () => ({
  useServices: () => ({
    services: [
      {
        id: 1,
        slug: 'apartment-cleaning',
        title: 'Apartment Cleaning',
        category: 'residential',
        description: 'Thorough residential apartment cleaning.',
        basePrice: 200,
        rateUnit: 'flat',
        startingPrice: 'AED 200',
        image: '/images/apt.jpg',
      },
    ],
    loading: false,
  }),
}));

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('System Preferences Runtime Enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSettingsState = {
      business_name: 'CitiMaids Cleaning Services',
      contact_number: '+971 52 634 9461',
      business_email: 'info@citi-maids.com',
      language: 'en',
      currency: 'USD',
      date_format: 'DD/MM/YYYY',
      time_format: '24h',
      maintenance_mode: 'false',
      allow_registrations: 'true',
      max_bookings_per_day: '5',
      advance_booking_days: '30',
      min_advance_hours: '2',
      active_cities: 'Dubai, Abu Dhabi',
      booking_time_slots: '8:00 AM, 2:00 PM',
    };
    const fullDate = getTodayGST();
    api.get.mockResolvedValue({
      data: {
        booked_counts: {},
        full_dates: [fullDate],
        max_bookings_per_day: 5,
        advance_booking_days: 30,
        min_advance_hours: 2,
      },
    });
  });

  it('blocks public routes with a scheduled maintenance screen when maintenance_mode is enabled', () => {
    mockSettingsState = { ...mockSettingsState, maintenance_mode: 'true', language: 'ar' };

    render(
      <MemoryRouter initialEntries={['/book']}>
        <Routes>
          <Route path="/" element={<RootLayout />}>
            <Route path="book" element={<div>Public Booking Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('صيانة مجدولة')).toBeInTheDocument();
    expect(screen.getByText('سنعود للعمل قريباً')).toBeInTheDocument();
    expect(screen.queryByText('Public Booking Content')).not.toBeInTheDocument();
  });

  it('renders localized navbar and applies currency and booking rules on BookingPage', async () => {
    mockSettingsState = { ...mockSettingsState, language: 'fil', currency: 'USD' };

    render(
      <MemoryRouter initialEntries={['/book']}>
        <Routes>
          <Route path="/" element={<RootLayout />}>
            <Route path="book" element={<BookingPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/bookings/availability');
    });

    // Filipino navigation labels render when language = 'fil'
    expect(screen.getAllByText('Mga Serbisyo').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mag-book Ngayon').length).toBeGreaterThan(0);

    // Configured currency USD displays as $200 instead of AED
    expect(screen.getByText('$200 flat')).toBeInTheDocument();
    expect(screen.getByText('$200')).toBeInTheDocument();

    // Proceed to Date & Time step to verify 24h time format & full_dates enforcement
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    expect(await screen.findByText('When works for you?')).toBeInTheDocument();
    // 24-hour quick slots rendered per time_format: '24h'
    expect(screen.getByRole('button', { name: /Select time slot 08:00/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select time slot 14:00/i })).toBeInTheDocument();

    // Open calendar and confirm full date is disabled
    const dateButton = screen.getByRole('button', { name: /Scheduled cleaning date/i });
    await user.click(dateButton);
    const fullDateBtn = await screen.findByRole('button', { name: /\(Fully booked\)/i });
    expect(fullDateBtn).toBeDisabled();
  });

  it('supports custom cities and configured dynamic form field requirements on BookingPage', async () => {
    mockSettingsState = {
      ...mockSettingsState,
      active_cities: 'Al Dhafra',
      advance_booking_days: '60',
      min_advance_hours: '0',
      booking_form_fields: JSON.stringify([
        { id: 'email', enabled: true, required: true },
        { id: 'preferred_time', enabled: true, required: true },
        { id: 'address', enabled: true, required: true },
        { id: 'notes', enabled: false, required: false },
        { id: 'number_of_rooms', enabled: true, required: true },
        { id: 'promo_code', enabled: true, required: true },
      ]),
    };

    api.get.mockResolvedValue({
      data: {
        booked_counts: {},
        full_dates: [],
        max_bookings_per_day: 20,
        advance_booking_days: 60,
        min_advance_hours: 0,
      },
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/book']}>
        <Routes>
          <Route path="/" element={<RootLayout />}>
            <Route path="book" element={<BookingPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    // Step 0 -> Step 1
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    // Pick a future month date so time slots never depend on clock hour
    await user.click(screen.getByRole('button', { name: /Scheduled cleaning date/i }));
    await user.click(screen.getByRole('button', { name: /Next month/i }));
    await user.click(screen.getByRole('button', { name: /-05$/i }));
    // Pick time slot -> Step 2 (Address & Property)
    await user.click(screen.getByRole('button', { name: /Select time slot 08:00/i }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    // Custom city Al Dhafra is selectable with generated districts; Number of Rooms renders; Notes hidden
    expect(screen.getByLabelText('Emirate / City')).toHaveValue('Al Dhafra');
    expect(screen.getByLabelText('Area / Community')).toHaveValue('Central Al Dhafra');
    expect(screen.getByLabelText(/Number of Rooms/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Access Notes/i)).not.toBeInTheDocument();

    // Enter street address -> Step 3 (Contact)
    await user.type(screen.getByLabelText(/Street Address/i), 'Villa 10, Corniche Rd');
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    // Email & Promo Code are both rendered and required before advancing to Review
    const continueBtn = screen.getByRole('button', { name: /Continue/i });
    await user.type(screen.getByPlaceholderText('e.g. Mohammed Al Mansoori'), 'Zayed Al Nahyan');
    await user.type(screen.getByPlaceholderText('+971 50 000 0000'), '501234567');
    expect(continueBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/^Email/i), 'zayed@example.com');
    expect(continueBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/^Promo Code/i), 'CLEAN15');
    expect(continueBtn).toBeEnabled();
  }, 15000);
});
