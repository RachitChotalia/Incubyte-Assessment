import { verifySignedCsrfToken } from '../../middleware/csrf.js';

function getCookieOptions(env) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

export function createAuthController({ env, authService }) {
  const cookieOptions = getCookieOptions(env);

  function setAuthCookies(res, { accessToken, csrfToken }) {
    res.cookie('access_token', accessToken, cookieOptions);
    res.cookie('csrf_token', csrfToken, cookieOptions);
  }

  function clearAuthCookies(res) {
    res.clearCookie('access_token', cookieOptions);
    res.clearCookie('csrf_token', cookieOptions);
  }

  return {
    getCsrf(_req, res) {
      const csrfToken = authService.issueCsrfToken();
      res.cookie('csrf_token', csrfToken, cookieOptions);
      return res.status(200).json({ csrfToken });
    },

    async register(req, res) {
      const result = await authService.register(req.validated.body);
      setAuthCookies(res, result);
      return res.status(201).json({
        user: result.user,
        csrfToken: result.csrfToken,
      });
    },

    async login(req, res) {
      const result = await authService.login(req.validated.body);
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
