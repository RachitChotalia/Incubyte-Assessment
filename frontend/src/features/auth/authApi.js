import { apiClient } from '../../lib/apiClient.js';

/**
 * Fetch the currently authenticated user's session.
 * Returns null when unauthenticated (HTTP 401) so callers treat it cleanly as signed out.
 */
export async function fetchCurrentUser() {
  try {
    const { data } = await apiClient.get('/auth/me');
    if (data?.csrfToken) {
      apiClient.setCsrfToken(data.csrfToken);
    }
    return data?.user ?? null;
  } catch (error) {
    if (error?.response?.status === 401) {
      return null;
    }
    throw error;
  }
}

/**
 * Authenticate an existing user and keep in-memory CSRF token synchronized.
 */
export async function loginUser(credentials) {
  const { data } = await apiClient.post('/auth/login', {
    email: credentials.email.trim(),
    password: credentials.password,
  });

  if (data?.csrfToken) {
    apiClient.setCsrfToken(data.csrfToken);
  }

  return data?.user;
}

/**
 * Register a new customer account with strictly allowed payload fields.
 */
export async function registerUser(payload) {
  const { data } = await apiClient.post('/auth/register', {
    name: payload.name.trim(),
    email: payload.email.trim(),
    password: payload.password,
  });

  if (data?.csrfToken) {
    apiClient.setCsrfToken(data.csrfToken);
  }

  return data?.user;
}

/**
 * End the active session and always clear the in-memory CSRF token afterward.
 */
export async function logoutUser() {
  try {
    const { data } = await apiClient.post('/auth/logout');
    return data;
  } finally {
    apiClient.clearCsrfToken();
  }
}
