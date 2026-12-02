import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import api from '../../api/axios';
import Login from './Login';

vi.mock('../../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Admin Login & 2FA Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('displays inactivity session timeout notice and completes 2FA verification', async () => {
    api.post
      .mockResolvedValueOnce({
        data: {
          two_factor_required: true,
          challenge_token: 'challenge-xyz',
          email: 'ad***@citimaids.com',
          message: 'A 6-digit verification code has been sent to your email.',
        },
      })
      .mockResolvedValueOnce({
        data: {
          user: { id: 1, name: 'Admin User', email: 'admin@citimaids.com', role: 'super_admin' },
          token: 'sanctum-token-123',
        },
      });

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/login?reason=timeout']}>
        <AuthProvider>
          <Routes>
            <Route path="/admin/login" element={<Login />} />
            <Route path="/admin/dashboard" element={<div>Admin Dashboard Home</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Your session expired due to inactivity\. Please sign in again\./i)
    ).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('admin@citimaids.com'), 'admin@citimaids.com');
    await user.type(screen.getByPlaceholderText('••••••••'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign In to Dashboard/i }));

    expect(await screen.findByText('Two-Factor Authentication Required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Verification Code or Backup Code/i), '482910');
    await user.click(screen.getByRole('button', { name: /Verify & Sign In/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenNthCalledWith(2, '/auth/two-factor/verify', {
        challenge_token: 'challenge-xyz',
        code: '482910',
      });
    });

    expect(await screen.findByText('Admin Dashboard Home')).toBeInTheDocument();
    expect(localStorage.getItem('citimaids_token')).toBe('sanctum-token-123');
  });
});
