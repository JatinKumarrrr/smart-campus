import apiClient from './client.js';

// Thin wrappers over the auth endpoints (decision 0004). Each returns the user, or nothing.

export async function fetchMe() {
  const response = await apiClient.get('/auth/me');
  return response.data.data;
}

export async function loginRequest({ email, password }) {
  const response = await apiClient.post('/auth/login', { email, password });
  return response.data.data;
}

export async function logoutRequest() {
  await apiClient.post('/auth/logout');
}

// The server's message from { error: { code, message, details } }, or a friendly fallback
// when there was no answer at all (network down, server stopped).
export function errorMessage(error) {
  const serverMessage = error?.response?.data?.error?.message;
  if (serverMessage) return serverMessage;
  if (error?.response) return 'Something went wrong. Please try again.';
  return "Can't reach the server. Check your connection and try again.";
}
