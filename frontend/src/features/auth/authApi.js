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
 * Authenticate a customer or organiser and keep in-memory CSRF token synchronized.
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
 * Authenticate an approved ADMIN or env-configured MASTER_ADMIN via separate admin portal.
 */
export async function loginAdminUser(credentials) {
  const { data } = await apiClient.post('/auth/admin/login', {
    email: credentials.email.trim(),
    password: credentials.password,
  });

  if (data?.csrfToken) {
    apiClient.setCsrfToken(data.csrfToken);
  }

  return data?.user;
}

/**
 * Register a new customer or organiser account with strictly allowed payload fields.
 */
export async function registerUser(payload) {
  const body = {
    name: payload.name.trim(),
    email: payload.email.trim(),
    password: payload.password,
    ...(payload.role && payload.role !== 'CUSTOMER' ? { role: payload.role } : {}),
  };

  const { data } = await apiClient.post('/auth/register', body);

  if (data?.csrfToken) {
    apiClient.setCsrfToken(data.csrfToken);
  }

  return data?.user;
}

/**
 * Submit a new Admin access request (starts PENDING until Master Admin approves).
 */
export async function registerAdminRequest(payload) {
  const { data } = await apiClient.post('/auth/admin/register', {
    name: payload.name.trim(),
    email: payload.email.trim(),
    password: payload.password,
  });

  return data;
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
