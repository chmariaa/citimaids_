import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AdminLayout from './AdminLayout';

const mockLogout = vi.fn().mockResolvedValue(undefined);

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, name: 'Primary Admin', email: 'admin@citimaids.com', role: 'super_admin' },
    logout: mockLogout,
  }),
}));

vi.mock('../../hooks/useSettings', () => ({
  useSettings: () => ({
    settings: { session_timeout_minutes: '15' },
    loading: false,
    error: null,
  }),
}));

describe('AdminLayout Session Timeout Enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('logs out inactive admin sessions after session_timeout_minutes and redirects to login', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/settings']}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="settings" element={<div>Settings Page</div>} />
          </Route>
          <Route path="/admin/login" element={<div>Login Timeout Landing</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Settings Page')).toBeInTheDocument();

    // Advance just short of 15 minutes — still signed in
    await act(async () => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });
    expect(mockLogout).not.toHaveBeenCalled();

    // Advance past 15 minutes total inactivity — auto-logout triggers
    await act(async () => {
      vi.advanceTimersByTime(65 * 1000);
      await Promise.resolve();
    });

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Login Timeout Landing')).toBeInTheDocument();
  });
});
