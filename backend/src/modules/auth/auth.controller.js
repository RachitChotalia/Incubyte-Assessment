import { verifySignedCsrfToken } from '../../middleware/csrf.js';

function parseDurationMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value * 1000;
  }
  if (typeof value !== 'string') return undefined;

  const match = value.trim().match(/^(\d+)([smhd])$/i);
  if (!match) return undefined;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}

function getCookieOptions(env) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'none',
    path: '/',
  };
}

export function createAuthController({ env, authService }) {
  const cookieOptions = getCookieOptions(env);
  const accessMaxAge = parseDurationMs(env.JWT_EXPIRES_IN);

  function setAuthCookies(res, { accessToken, csrfToken }) {
    res.cookie('access_token', accessToken, {
      ...cookieOptions,
      ...(accessMaxAge ? { maxAge: accessMaxAge } : {}),
    });
    res.cookie('csrf_token', csrfToken, cookieOptions);
  }

  function clearAuthCookies(res) {
    res.clearCookie('access_token', cookieOptions);
    res.clearCookie('csrf_token', cookieOptions);
  }

  function setNoStoreHeaders(res) {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
    });
  }

  return {
    getCsrf(_req, res) {
      const csrfToken = authService.issueCsrfToken();
      setNoStoreHeaders(res);
      res.cookie('csrf_token', csrfToken, cookieOptions);
      return res.status(200).json({ csrfToken });
    },

    async register(req, res) {
      const result = await authService.register(req.validated.body);
      setNoStoreHeaders(res);
      setAuthCookies(res, result);
      return res.status(201).json({
        user: result.user,
        csrfToken: result.csrfToken,
      });
    },

    async adminRegister(req, res) {
      const result = await authService.registerAdminRequest(req.validated.body);
      setNoStoreHeaders(res);
      return res.status(201).json({
        message: 'Admin access request submitted. Pending Master Admin approval.',
        user: result.user,
      });
    },

    async login(req, res) {
      const result = await authService.login(req.validated.body);
      setNoStoreHeaders(res);
      setAuthCookies(res, result);
      return res.status(200).json({
        user: result.user,
        csrfToken: result.csrfToken,
      });
    },

    async adminLogin(req, res) {
      const result = await authService.loginAdmin(req.validated.body);
      setNoStoreHeaders(res);
      setAuthCookies(res, result);
      return res.status(200).json({
        user: result.user,
        csrfToken: result.csrfToken,
      });
    },

    me(req, res) {
      const existingCsrf = req.cookies?.csrf_token;
      const csrfToken = verifySignedCsrfToken(existingCsrf, env.CSRF_SECRET)
        ? existingCsrf
        : authService.issueCsrfToken();

      setNoStoreHeaders(res);
      res.cookie('csrf_token', csrfToken, cookieOptions);
      return res.status(200).json({
        user: req.user,
        csrfToken,
      });
    },

    async logout(req, res) {
      await authService.logout(req.user.id);
      clearAuthCookies(res);
      return res.status(200).json({ message: 'Logged out successfully' });
    },
  };
}
