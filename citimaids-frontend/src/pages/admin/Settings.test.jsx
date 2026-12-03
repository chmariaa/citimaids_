import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '../../api/axios';
import * as useSettingsModule from '../../hooks/useSettings';
import Settings from './Settings';

const mockUpdateUser = vi.fn();
const mockClearLocalSession = vi.fn();
let mockAuthUser = {
  id: 1,
  name: 'Primary Admin',
  email: 'admin@citimaids.com',
  role: 'super_admin',
  status: 'active',
};

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockAuthUser,
    updateUser: mockUpdateUser,
    clearLocalSession: mockClearLocalSession,
  }),
}));

vi.mock('../../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

function renderAdminAccountsTab() {
  return render(
    <MemoryRouter initialEntries={['/admin/settings/admins']}>
      <Routes>
        <Route path="/admin/settings/:tab" element={<Settings />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Settings Admin Accounts Tab', () => {
  let dbAdmins;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
    dbAdmins = [
      {
        id: 1,
        name: 'Primary Admin',
        email: 'admin@citimaids.com',
        role: 'super_admin',
        status: 'active',
        last_login_at: '2026-12-01T08:30:00Z',
      },
      {
        id: 2,
        name: 'Support Staff',
        email: 'support@citimaids.com',
        role: 'staff',
        status: 'active',
        last_login_at: null,
      },
    ];

    api.get.mockImplementation(async (url) => {
      if (url === '/admin/users') {
        return { data: [...dbAdmins] };
      }
      return { data: {} };
    });

    api.post.mockImplementation(async (url, body) => {
      if (url === '/admin/users') {
        const created = {
          id: 3,
          name: body.name,
          email: body.email.toLowerCase(),
          role: body.role || 'admin',
          status: body.status || 'active',
          last_login_at: null,
        };
        dbAdmins.push(created);
        return { data: created };
      }
      return { data: {} };
    });

    api.put.mockImplementation(async (url, body) => {
      const match = url.match(/^\/admin\/users\/(\d+)$/);
      if (match) {
        const id = Number(match[1]);
        dbAdmins = dbAdmins.map((a) => (a.id === id ? { ...a, ...body } : a));
        return { data: dbAdmins.find((a) => a.id === id) };
      }
      return { data: {} };
    });

    api.delete.mockImplementation(async (url) => {
      const match = url.match(/^\/admin\/users\/(\d+)$/);
      if (match) {
        const id = Number(match[1]);
        dbAdmins = dbAdmins.filter((a) => a.id !== id);
        return { data: { message: 'Admin account deleted.' } };
      }
      return { data: {} };
    });
  });

  it('loads and displays real admin accounts from API', async () => {
    renderAdminAccountsTab();

    expect(await screen.findByText('Primary Admin')).toBeInTheDocument();
    expect(screen.getByText('Support Staff')).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.getByText('Never logged in')).toBeInTheDocument();
    expect(screen.getByText('2 administrator accounts')).toBeInTheDocument();

    // Only the non-self row has a Delete button
    expect(screen.getAllByTitle('Edit')).toHaveLength(2);
    expect(screen.getAllByTitle('Delete')).toHaveLength(1);
    expect(api.get).toHaveBeenCalledWith('/admin/users');
  });

  it('creates, edits, and deletes an admin account', async () => {
    const user = userEvent.setup();
    renderAdminAccountsTab();

    await screen.findByText('Support Staff');

    // 1. Add Admin
    await user.click(screen.getByRole('button', { name: /\+ Add Admin/i }));
    await user.type(screen.getByPlaceholderText('e.g. Support Staff'), 'Ops Lead');
    await user.type(screen.getByPlaceholderText('e.g. staff@citimaids.com'), 'ops@citimaids.com');
    await user.type(screen.getByPlaceholderText('Minimum 6 characters'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Add Account/i }));

    expect(await screen.findByText('Ops Lead')).toBeInTheDocument();
    expect(screen.getByText('ops@citimaids.com')).toBeInTheDocument();
    expect(screen.getByText('3 administrator accounts')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/admin/users', {
      name: 'Ops Lead',
      email: 'ops@citimaids.com',
      role: 'admin',
      status: 'active',
      password: 'secret123',
    });

    // 2. Edit the second account (Support Staff)
    const editButtons = screen.getAllByTitle('Edit');
    await user.click(editButtons[1]);
    const nameInput = screen.getByDisplayValue('Support Staff');
    await user.clear(nameInput);
    await user.type(nameInput, 'Desk Coordinator');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(await screen.findByText('Desk Coordinator')).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith('/admin/users/2', {
      name: 'Desk Coordinator',
      email: 'support@citimaids.com',
      role: 'staff',
      status: 'active',
    });

    // 3. Delete Ops Lead
    const deleteButtons = screen.getAllByTitle('Delete');
    await user.click(deleteButtons[deleteButtons.length - 1]);
    expect(screen.getByText(/Delete Admin Account\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Delete Account/i }));

    await waitFor(() => {
      expect(screen.queryByText('Ops Lead')).not.toBeInTheDocument();
    });
    expect(api.delete).toHaveBeenCalledWith('/admin/users/3');
    expect(screen.getByText('2 administrator accounts')).toBeInTheDocument();
  });

  it('syncs AuthContext when editing your own account', async () => {
    const user = userEvent.setup();
    renderAdminAccountsTab();

    await screen.findByText('Primary Admin');

    const editButtons = screen.getAllByTitle('Edit');
    await user.click(editButtons[0]);
    const nameInput = screen.getByDisplayValue('Primary Admin');
    await user.clear(nameInput);
    await user.type(nameInput, 'Principal Admin');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(await screen.findByText('Principal Admin')).toBeInTheDocument();
    expect(mockUpdateUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, name: 'Principal Admin' })
    );
  });
});

describe('Settings Booking Statuses Tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
  });

  it('loads saved booking statuses, saves updates to /settings, and resets defaults', async () => {
    const savedStatuses = [
      {
        key: 'pending',
        label: 'Awaiting Dispatch',
        color: '#8b5cf6',
        description: 'Needs team review',
      },
      {
        key: 'confirmed',
        label: 'Scheduled',
        color: '#3b82f6',
        description: 'Crew assigned',
      },
    ];

    api.get.mockImplementation(async (url) => {
      if (url === '/settings') {
        return { data: { booking_statuses: JSON.stringify(savedStatuses) } };
      }
      return { data: [] };
    });
    api.put.mockResolvedValue({ data: { message: 'Settings saved.' } });

    const clearCacheSpy = vi.spyOn(useSettingsModule, 'clearSettingsCache');
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/booking-status']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    const pendingInput = await screen.findByLabelText('pending label');
    expect(pendingInput).toHaveValue('Awaiting Dispatch');
    expect(screen.getByLabelText('confirmed label')).toHaveValue('Scheduled');

    await user.clear(pendingInput);
    await user.type(pendingInput, 'Queued');
    fireEvent.change(screen.getByLabelText('pending color'), { target: { value: '#0ea5e9' } });

    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/settings', {
        booking_statuses: expect.any(String),
      });
    });

    const sentPayload = JSON.parse(api.put.mock.calls[0][1].booking_statuses);
    expect(sentPayload[0]).toEqual({
      key: 'pending',
      label: 'Queued',
      color: '#0ea5e9',
      description: 'Needs team review',
    });
    expect(clearCacheSpy).toHaveBeenCalled();
    expect(await screen.findByText('Booking statuses saved!')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Reset Defaults/i }));
    expect(screen.getByLabelText('pending label')).toHaveValue('Pending');
  });
});

describe('Settings Notifications Tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
  });

  it('loads saved preferences and logs, saves toggles, and sends test notification', async () => {
    api.get.mockImplementation(async (url) => {
      if (url === '/settings') {
        return {
          data: {
            notification_preferences: JSON.stringify({
              email_new_booking: false,
              sms_new_booking: true,
              weekly_report: true,
            }),
          },
        };
      }
      if (url === '/admin/notifications/logs') {
        return {
          data: [
            {
              id: 1,
              event: 'notify_client_on_confirm',
              channel: 'email',
              recipient: 'client@example.com',
              subject: 'Booking Confirmed (CM-00012)',
              message: 'Your appointment has been confirmed.',
              status: 'sent',
              created_at: '2026-12-02T10:00:00Z',
            },
          ],
        };
      }
      return { data: {} };
    });

    api.put.mockResolvedValue({ data: { message: 'Settings saved.' } });
    api.post.mockResolvedValue({
      data: {
        message: 'Test notification dispatched to info@citi-maids.com.',
        log: {
          id: 2,
          event: 'test_notification',
          channel: 'email',
          recipient: 'info@citi-maids.com',
          subject: 'CitiMaids Notification Settings Test',
          message: 'Test notification sent.',
          status: 'sent',
          created_at: '2026-12-02T11:00:00Z',
        },
      },
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/notifications']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    const newBookingToggle = await screen.findByRole('button', {
      name: 'New Booking Submitted',
    });
    expect(newBookingToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'SMS on New Booking' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByText('Booking Confirmed (CM-00012)')).toBeInTheDocument();

    // Toggle New Booking Submitted back on and save
    await user.click(newBookingToggle);
    expect(newBookingToggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/settings', {
        notification_preferences: expect.any(String),
      });
    });

    const savedPrefs = JSON.parse(api.put.mock.calls[0][1].notification_preferences);
    expect(savedPrefs.email_new_booking).toBe(true);
    expect(savedPrefs.sms_new_booking).toBe(true);
    expect(savedPrefs.weekly_report).toBe(true);
    expect(await screen.findByText('Notification preferences saved!')).toBeInTheDocument();

    // Dispatch a test notification and verify activity log updates
    await user.click(screen.getByRole('button', { name: /Send Test Notification/i }));
    expect(api.post).toHaveBeenCalledWith('/admin/notifications/test');
    expect(await screen.findByText('CitiMaids Notification Settings Test')).toBeInTheDocument();

    // Expand an activity log row on click to view the full message, then collapse
    const logRowButton = screen.getByRole('button', { name: /Booking Confirmed \(CM-00012\)/i });
    expect(logRowButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(logRowButton);
    expect(logRowButton).toHaveAttribute('aria-expanded', 'true');

    const detailsRegion = screen.getByRole('region', {
      name: /Notification details for Booking Confirmed \(CM-00012\)/i,
    });
    expect(within(detailsRegion).getByText('Your appointment has been confirmed.')).toBeVisible();
    expect(within(detailsRegion).getByText(/notify_client_on_confirm/)).toBeVisible();

    await user.click(logRowButton);
    expect(logRowButton).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('region', {
        name: /Notification details for Booking Confirmed \(CM-00012\)/i,
      })
    ).not.toBeInTheDocument();
  });
});

describe('Settings Security Tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
    vi.spyOn(useSettingsModule, 'clearSettingsCache').mockImplementation(() => {});
  });

  it('loads real security configuration and login history, saves 2FA/timeout, and revokes sessions', async () => {
    api.get.mockImplementation(async (url) => {
      if (url === '/auth/security') {
        return {
          data: {
            two_factor_enabled: false,
            session_timeout_minutes: 60,
            active_sessions_count: 3,
            recovery_codes_remaining: 0,
          },
        };
      }
      if (url === '/auth/login-history') {
        return {
          data: [
            {
              id: 10,
              email: 'staff@citimaids.com',
              user: {
                id: 2,
                name: 'Staff Operator',
                email: 'staff@citimaids.com',
                role: 'staff',
              },
              device: 'Safari on macOS',
              ip_address: '10.0.0.42',
              status: 'success',
              created_at: '2026-12-02T12:00:00Z',
            },
            {
              id: 9,
              email: 'admin@citimaids.com',
              user: {
                id: 1,
                name: 'Primary Admin',
                email: 'admin@citimaids.com',
                role: 'super_admin',
              },
              device: 'Chrome on Linux',
              ip_address: '203.0.113.9',
              status: 'failed',
              failure_reason: 'Invalid credentials',
              created_at: '2026-12-02T11:30:00Z',
            },
          ],
        };
      }
      return { data: {} };
    });

    api.put.mockResolvedValue({
      data: {
        message: 'Security settings saved.',
        two_factor_enabled: true,
        session_timeout_minutes: 30,
        active_sessions_count: 3,
        recovery_codes_remaining: 6,
        recovery_codes: ['ABCD-2345', 'EFGH-6789'],
        user: {
          id: 1,
          name: 'Primary Admin',
          email: 'admin@citimaids.com',
          role: 'super_admin',
          status: 'active',
          two_factor_enabled: true,
        },
      },
    });

    api.post.mockResolvedValue({
      data: { message: 'All active admin sessions have been terminated.' },
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/security']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
          <Route path="/admin/login" element={<div>Admin Login Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    const twoFactorToggle = await screen.findByRole('button', {
      name: 'Two-Factor Authentication',
    });
    expect(twoFactorToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Staff Operator')).toBeInTheDocument();
    expect(screen.getByText('staff@citimaids.com')).toBeInTheDocument();
    expect(screen.getByText('Primary Admin')).toBeInTheDocument();
    expect(screen.getByText('Safari on macOS')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.42')).toBeInTheDocument();
    expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    expect(screen.getByText('3 active sessions')).toBeInTheDocument();

    // Enable 2FA, switch timeout to 30 minutes, and save
    await user.click(twoFactorToggle);
    expect(twoFactorToggle).toHaveAttribute('aria-pressed', 'true');
    await user.selectOptions(screen.getByLabelText('Session Timeout'), '30');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/auth/security', {
        two_factor_enabled: true,
        session_timeout_minutes: 30,
      });
    });

    expect(mockUpdateUser).toHaveBeenCalledWith(
      expect.objectContaining({ two_factor_enabled: true })
    );
    expect(useSettingsModule.clearSettingsCache).toHaveBeenCalled();
    expect(await screen.findByText('ABCD-2345')).toBeInTheDocument();
    expect(screen.getByText('EFGH-6789')).toBeInTheDocument();

    // Force logout all sessions confirms, revokes tokens on server, and redirects to login
    await user.click(screen.getByRole('button', { name: /^Force Logout$/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Force Logout/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/logout-all');
    });
    expect(mockClearLocalSession).toHaveBeenCalled();
    expect(await screen.findByText('Admin Login Screen')).toBeInTheDocument();
  });
});

describe('Settings System Preferences Tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
    vi.spyOn(useSettingsModule, 'clearSettingsCache').mockImplementation(() => {});
  });

  it('loads saved preferences from /settings and persists updates', async () => {
    api.get.mockResolvedValue({
      data: {
        language: 'ar',
        currency: 'USD',
        currency_symbol: '$',
        date_format: 'DD/MM/YYYY',
        time_format: '24h',
        items_per_page: '25',
        maintenance_mode: 'false',
        allow_registrations: 'true',
        max_bookings_per_day: '12',
        advance_booking_days: '30',
        min_advance_hours: '4',
      },
    });
    api.put.mockResolvedValue({ data: { message: 'Settings saved.' } });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/preferences']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    const languageSelect = await screen.findByLabelText('Language');
    expect(languageSelect).toHaveValue('ar');
    expect(screen.getByLabelText('Currency')).toHaveValue('USD');
    expect(screen.getByLabelText('Date Format')).toHaveValue('DD/MM/YYYY');
    expect(screen.getByLabelText('Items Per Page')).toHaveValue('25');
    expect(screen.getByLabelText('Time Format')).toHaveValue('24h');
    expect(screen.getByLabelText('Max Bookings Per Day')).toHaveValue(12);
    expect(screen.getByLabelText('Advance Booking (days ahead)')).toHaveValue(30);
    expect(screen.getByLabelText('Min Advance Notice (hours)')).toHaveValue(4);

    const maintenanceToggle = screen.getByRole('button', { name: 'Maintenance Mode' });
    const registrationsToggle = screen.getByRole('button', {
      name: 'Allow New Client Registrations',
    });
    expect(maintenanceToggle).toHaveAttribute('aria-pressed', 'false');
    expect(registrationsToggle).toHaveAttribute('aria-pressed', 'true');

    // Modify fields, enable Maintenance Mode, disable Allow New Client Registrations, and save
    await user.selectOptions(languageSelect, 'fil');
    await user.selectOptions(screen.getByLabelText('Currency'), 'PHP');
    await user.selectOptions(screen.getByLabelText('Date Format'), 'YYYY-MM-DD');
    await user.selectOptions(screen.getByLabelText('Items Per Page'), '50');
    await user.clear(screen.getByLabelText('Max Bookings Per Day'));
    await user.type(screen.getByLabelText('Max Bookings Per Day'), '15');
    await user.click(maintenanceToggle);
    await user.click(registrationsToggle);

    expect(
      screen.getByText(/Maintenance Mode is toggled ON — save changes to pause public browsing/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/settings', {
        language: 'fil',
        currency: 'PHP',
        currency_symbol: '₱',
        date_format: 'YYYY-MM-DD',
        time_format: '24h',
        items_per_page: '50',
        maintenance_mode: 'true',
        allow_registrations: 'false',
        max_bookings_per_day: '15',
        advance_booking_days: '30',
        min_advance_hours: '4',
      });
    });

    expect(useSettingsModule.clearSettingsCache).toHaveBeenCalled();
    expect(await screen.findByText('System preferences saved!')).toBeInTheDocument();
  });
});

describe('Settings General & Profile Tabs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
    vi.spyOn(useSettingsModule, 'clearSettingsCache').mockImplementation(() => {});
  });

  it('loads General Settings with social URLs and saves only general fields without overwriting system preferences', async () => {
    api.get.mockResolvedValue({
      data: {
        business_name: 'CitiMaids Cleaning Services',
        facebook_url: 'https://web.facebook.com/citimaids',
        tiktok_url: 'https://www.tiktok.com/@citimaids',
        completed_cleanings_count: '542',
        maintenance_mode: 'false',
        currency: 'USD',
        timezone: 'Asia/Dubai',
      },
    });
    api.put.mockResolvedValue({ data: { message: 'Settings saved.' } });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/general']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    const businessInput = await screen.findByLabelText('Business Name');
    expect(businessInput).toHaveValue('CitiMaids Cleaning Services');
    const facebookInput = screen.getByLabelText('Facebook Page URL');
    expect(facebookInput).toHaveValue('https://web.facebook.com/citimaids');

    await user.clear(businessInput);
    await user.type(businessInput, 'CitiMaids Premium Cleaning');
    await user.clear(facebookInput);
    await user.type(facebookInput, 'https://facebook.com/citimaids-uae');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/settings',
        expect.objectContaining({
          business_name: 'CitiMaids Premium Cleaning',
          facebook_url: 'https://facebook.com/citimaids-uae',
          tiktok_url: 'https://www.tiktok.com/@citimaids',
        })
      );
    });

    const submittedPayload = api.put.mock.calls[0][1];
    expect(submittedPayload).not.toHaveProperty('completed_cleanings_count');
    expect(submittedPayload).not.toHaveProperty('maintenance_mode');
    expect(submittedPayload).not.toHaveProperty('currency');
    expect(submittedPayload).not.toHaveProperty('timezone');
    expect(submittedPayload).not.toHaveProperty('date_format');
    expect(submittedPayload).not.toHaveProperty('time_format');
    expect(submittedPayload).not.toHaveProperty('items_per_page');
    expect(useSettingsModule.clearSettingsCache).toHaveBeenCalled();
  });

  it('restricts staff users to Profile and Security tabs and locks global session timeout', async () => {
    mockAuthUser = {
      id: 7,
      name: 'Desk Staff',
      email: 'staff@citimaids.com',
      role: 'staff',
      status: 'active',
    };
    api.get.mockImplementation(async (url) => {
      if (url === '/auth/security') {
        return {
          data: {
            two_factor_enabled: false,
            session_timeout_minutes: 60,
            active_sessions_count: 1,
            recovery_codes_remaining: 0,
          },
        };
      }
      if (url === '/auth/login-history') return { data: [] };
      return { data: mockAuthUser };
    });

    render(
      <MemoryRouter initialEntries={['/admin/settings/admins']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Profile Settings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Security' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admin Accounts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'General Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'System Preferences' })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Security' }));
    const timeoutSelect = await screen.findByLabelText('Session Timeout');
    expect(timeoutSelect).toBeDisabled();
  });

  it('updates profile info and password on Profile Settings tab', async () => {
    api.get.mockResolvedValue({
      data: { id: 1, name: 'Primary Admin', email: 'admin@citimaids.com', role: 'super_admin' },
    });
    api.put.mockImplementation(async (url, payload) => {
      if (url === '/auth/profile') {
        return {
          data: {
            message: 'Profile updated successfully.',
            user: { id: 1, name: payload.name, email: payload.email, role: 'super_admin' },
          },
        };
      }
      if (url === '/auth/password') {
        return { data: { message: 'Password updated successfully.' } };
      }
      return { data: {} };
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/profile']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    const nameInput = await screen.findByLabelText('Full Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Lead Admin');
    await user.type(screen.getByLabelText('Current Password'), 'oldpass123');
    await user.type(screen.getByLabelText('New Password'), 'newpass123');
    await user.type(screen.getByLabelText('Confirm New Password'), 'newpass123');

    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/auth/profile', {
        name: 'Lead Admin',
        email: 'admin@citimaids.com',
      });
      expect(api.put).toHaveBeenCalledWith('/auth/password', {
        current_password: 'oldpass123',
        new_password: 'newpass123',
      });
    });

    expect(mockUpdateUser).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lead Admin' }));
    expect(
      await screen.findByText('Profile and password updated successfully!')
    ).toBeInTheDocument();
  });
});

describe('Settings Booking Form Tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser = {
      id: 1,
      name: 'Primary Admin',
      email: 'admin@citimaids.com',
      role: 'super_admin',
      status: 'active',
    };
    vi.spyOn(useSettingsModule, 'clearSettingsCache').mockImplementation(() => {});
  });

  it('adds custom city, configures form field requirements, and saves to /settings', async () => {
    api.get.mockResolvedValue({
      data: {
        active_cities: 'Abu Dhabi, Dubai',
        booking_time_slots: '8:00 AM, 2:00 PM',
        booking_form_fields: JSON.stringify([
          { id: 'email', enabled: true, required: false },
          { id: 'notes', enabled: true, required: false },
          { id: 'promo_code', enabled: false, required: false },
        ]),
      },
    });
    api.put.mockResolvedValue({ data: { message: 'Settings saved.' } });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/settings/booking-form']}>
        <Routes>
          <Route path="/admin/settings/:tab" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    );

    // Wait for loaded territory pill & /settings response
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/settings'));
    expect(await screen.findByTitle('Deactivate Abu Dhabi')).toBeInTheDocument();

    // Add a custom city
    await user.selectOptions(screen.getByLabelText('Add UAE Emirate or City'), '__custom__');
    await user.type(screen.getByLabelText('Custom city or region name'), 'Al Dhafra');
    await user.click(screen.getByRole('button', { name: /\+ Add Territory/i }));
    expect(screen.getByTitle('Deactivate Al Dhafra')).toBeInTheDocument();

    // Add a custom time slot
    await user.type(screen.getByLabelText('Custom booking time slot'), '9:30 AM');
    await user.click(screen.getByRole('button', { name: /\+ Add Slot/i }));
    expect(screen.getByTitle('Remove 9:30 AM')).toBeInTheDocument();

    // Configure field requirements: Email required ON, Notes enabled OFF, Promo Code enabled + required ON
    await user.click(screen.getByRole('button', { name: 'Email Address required' }));
    await user.click(screen.getByRole('button', { name: 'Special Notes / Instructions enabled' }));
    await user.click(screen.getByRole('button', { name: 'Promo Code enabled' }));
    await user.click(screen.getByRole('button', { name: 'Promo Code required' }));

    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/settings', {
        active_cities: 'Abu Dhabi, Dubai, Al Dhafra',
        booking_time_slots: '8:00 AM, 9:30 AM, 2:00 PM',
        booking_form_fields: expect.any(String),
      });
    });

    const savedFields = JSON.parse(api.put.mock.calls[0][1].booking_form_fields);
    const byId = Object.fromEntries(savedFields.map((f) => [f.id, f]));
    expect(byId.email).toMatchObject({ enabled: true, required: true });
    expect(byId.notes).toMatchObject({ enabled: false, required: false });
    expect(byId.promo_code).toMatchObject({ enabled: true, required: true });
    expect(useSettingsModule.clearSettingsCache).toHaveBeenCalled();
    expect(
      await screen.findByText('Booking form configuration saved successfully!')
    ).toBeInTheDocument();
  });
});
