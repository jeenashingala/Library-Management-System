import { useCallback, useEffect, useState } from 'react';
import api, { TOKEN_STORAGE_KEY } from '../api/axios';
import { AuthContext } from './authContext';
import { extractApiError } from '../utils/format';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [initialized, setInitialized] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [bootTick, setBootTick] = useState(0);

  const retryBootstrap = useCallback(() => {
    setAuthLoading(true);
    setStatusError('');
    setBootTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        const statusRes = await api.get('/auth/status');
        if (cancelled) return;
        const isInit = Boolean(statusRes.data?.initialized);
        setInitialized(isInit);
        setStatusError('');

        const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (storedToken && isInit) {
          try {
            const meRes = await api.get('/auth/me');
            if (!cancelled) {
              setUser(meRes.data);
              setToken(storedToken);
            }
          } catch {
            if (!cancelled) {
              localStorage.removeItem(TOKEN_STORAGE_KEY);
              setToken(null);
              setUser(null);
            }
          }
        } else {
          if (!isInit) {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setToken(null);
          }
          setUser(null);
        }
      } catch (err) {
        if (!cancelled) {
          setStatusError(
            extractApiError(err, 'Cannot connect to authentication service')
          );
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [bootTick]);

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
    };

    window.addEventListener('lms:unauthorized', handleUnauthorized);
    return () =>
      window.removeEventListener('lms:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken, user: loggedInUser } = res.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    setToken(accessToken);
    setUser(loggedInUser);
    setInitialized(true);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { accessToken, user: registeredUser } = res.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    setToken(accessToken);
    setUser(registeredUser);
    setInitialized(true);
    return registeredUser;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initialized,
        authLoading,
        statusError,
        login,
        register,
        logout,
        retryBootstrap,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
