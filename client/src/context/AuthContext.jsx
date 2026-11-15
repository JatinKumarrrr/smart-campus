import { useQueryClient, useQuery } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { fetchMe, loginRequest, logoutRequest } from '../api/auth.js';
import { onSessionExpired } from '../api/client.js';

const ME_KEY = ['auth', 'me'];

const AuthContext = createContext(null);

// "Who am I?" comes from GET /api/auth/me (the cookie is httpOnly, so JavaScript cannot read it).
// A 401 there means "not signed in", which is a normal answer, not an error.
async function loadUser() {
  try {
    return await fetchMe();
  } catch (error) {
    if (error?.response?.status === 401) return null;
    throw error;
  }
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ME_KEY,
    queryFn: loadUser,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  // Any other API call that gets a 401 means the session ended: forget the user. Protected
  // pages then redirect to /login by themselves; public pages stay where they are.
  useEffect(
    () =>
      onSessionExpired(() => {
        queryClient.setQueryData(ME_KEY, null);
      }),
    [queryClient],
  );

  const login = useCallback(
    async (credentials) => {
      const user = await loginRequest(credentials);
      queryClient.setQueryData(ME_KEY, user);
      return user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    // If this call fails, the cookie is still valid on the server, so the user must stay signed
    // in on screen too, and be told. Pretending to log out would let the next person on a
    // shared computer reload the page and be signed in as them.
    await logoutRequest();
    queryClient.setQueryData(ME_KEY, null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
  }, [queryClient]);

  const status = query.isError
    ? 'error'
    : query.isPending
      ? 'loading'
      : query.data
        ? 'authed'
        : 'guest';

  const { refetch } = query;
  const value = useMemo(
    () => ({ user: query.data ?? null, status, login, logout, retry: refetch }),
    [query.data, status, login, logout, refetch],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
