import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('citimaids_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('citimaids_token'));
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  const clearLocalSession = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('citimaids_token');
    localStorage.removeItem('citimaids_user');
  }, []);

  const persistSession = useCallback((userData, newToken) => {
    setUser(userData);
    setToken(newToken);
    localStorage.setItem('citimaids_token', newToken);
    localStorage.setItem('citimaids_user', JSON.stringify(userData));
  }, []);

  // On mount, verify the stored token is still valid with the server
  useEffect(() => {
    const storedToken = localStorage.getItem('citimaids_token');
    if (!storedToken) {
      setInitializing(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data);
        localStorage.setItem('citimaids_user', JSON.stringify(res.data));
      })
      .catch(() => {
        clearLocalSession();
      })
      .finally(() => setInitializing(false));
  }, [clearLocalSession]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data?.two_factor_required) {
        return {
          success: false,
          twoFactorRequired: true,
          challengeToken: res.data.challenge_token,
          email: res.data.email,
          message: res.data.message,
        };
      }
      const { user: userData, token: newToken } = res.data;
      persistSession(userData, newToken);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || 'Login failed' };
    } finally {
      setLoading(false);
    }
  };

  const verifyTwoFactor = async (challengeToken, code) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/two-factor/verify', {
        challenge_token: challengeToken,
        code,
      });
      const { user: userData, token: newToken } = res.data;
      persistSession(userData, newToken);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error:
          err.response?.data?.errors?.code?.[0] ||
          err.response?.data?.message ||
          'Verification failed',
      };
    } finally {
      setLoading(false);
    }
  };

  const resendTwoFactor = async (challengeToken) => {
    try {
      const res = await api.post('/auth/two-factor/resend', {
        challenge_token: challengeToken,
      });
      return { success: true, message: res.data?.message || 'Verification code resent.' };
    } catch (err) {
      return {
        success: false,
        error:
          err.response?.data?.errors?.code?.[0] ||
          err.response?.data?.message ||
          'Failed to resend verification code.',
      };
    }
  };

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network/401 errors when clearing session client-side
    }
    clearLocalSession();
  }, [clearLocalSession]);

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('citimaids_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        verifyTwoFactor,
        resendTwoFactor,
        logout,
        clearLocalSession,
        updateUser,
        loading,
        initializing,
        isAuthenticated: !!token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
