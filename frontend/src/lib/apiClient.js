
import axios from 'axios';

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const SKIP_UNAUTHORIZED_URLS = ['/auth/me', '/auth/login', '/auth/register'];

/**
 * Normalize backend JSON errors or network failures into a predictable shape.
 */
export function normalizeApiError(error) {
  const status = error?.response?.status ?? 0;
  const apiError = error?.response?.data?.error;

  if (apiError) {
    return {
      status,
      code: apiError.code || 'API_ERROR',
      message: apiError.message || 'An unexpected error occurred.',
      details: apiError.details,
    };
  }

  if (status >= 400) {
    return {
      status,
      code: 'HTTP_ERROR',
      message: error?.message || `Request failed with status ${status}`,
      details: undefined,
    };
  }

  return {
    status: 0,
    code: 'NETWORK_ERROR',
    message: 'Unable to reach server. Please check your connection.',
    details: undefined,
  };
}

/**
 * Create a configured Axios instance with HTTP-only credentials,
 * in-memory CSRF token synchronization, and loop-safe 401 handling.
 */
export function createApiClient({
  baseURL = import.meta.env.DEV
    ? '/api'
    : `${import.meta.env.VITE_API_URL}/api`,
  adapter,
  onUnauthorized,
} = {}) {
  let csrfToken = null;
  let pendingCsrfPromise = null;
  let unauthorizedHandler = onUnauthorized ?? null;

  const client = axios.create({
    baseURL,
    withCredentials: true,
    ...(adapter ? { adapter } : {}),
  });

  async function ensureCsrfToken() {
    if (csrfToken) return csrfToken;

    if (!pendingCsrfPromise) {
      pendingCsrfPromise = client
        .get('/auth/csrf')
        .then((res) => {
          const token = res?.data?.csrfToken ?? null;
          csrfToken = token;
          return token;
        })
        .finally(() => {
          pendingCsrfPromise = null;
        });
    }

    return pendingCsrfPromise;
  }

  client.interceptors.request.use(async (config) => {
    const method = (config.method || 'get').toLowerCase();

    if (!MUTATING_METHODS.has(method)) {
      return config;
    }

    const token = csrfToken || (await ensureCsrfToken());

    if (token) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = token;
    }

    return config;
  });

  client.interceptors.response.use(
    (response) => {
      if (response?.data?.csrfToken) {
        csrfToken = response.data.csrfToken;
      }

      return response;
    },
    (error) => {
      const status = error?.response?.status;
      const requestUrl = error?.config?.url || '';

      const shouldSkip = SKIP_UNAUTHORIZED_URLS.some((path) =>
        requestUrl.includes(path),
      );

      if (
        status === 401 &&
        !shouldSkip &&
        typeof unauthorizedHandler === 'function'
      ) {
        unauthorizedHandler(error);
      }

      return Promise.reject(error);
    },
  );

  client.setCsrfToken = (token) => {
    csrfToken = token;
  };

  client.getCsrfToken = () => csrfToken;

  client.clearCsrfToken = () => {
    csrfToken = null;
  };

  client.setUnauthorizedHandler = (handler) => {
    unauthorizedHandler = handler;
  };

  return client;
}

export const apiClient = createApiClient();
