import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

// Calls where a 401 is an expected answer, not an expired session: a wrong password, and the
// "am I signed in?" check that runs on every page load.
const EXPECTED_401 = ['/auth/login', '/auth/me', '/auth/logout'];

// Registers the handler for a 401 on any other call (an expired or revoked session). Returns a
// function that removes it. AuthProvider owns the handler, because it can reach the router
// and the cached user.
export function onSessionExpired(handler) {
  const id = apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
      const url = error?.config?.url ?? '';
      if (error?.response?.status === 401 && !EXPECTED_401.includes(url)) {
        handler();
      }
      return Promise.reject(error);
    },
  );
  return () => apiClient.interceptors.response.eject(id);
}

export default apiClient;
