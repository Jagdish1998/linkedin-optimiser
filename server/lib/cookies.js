import { config } from './env.js';

/**
 * Cookie options for the OAuth state cookie.
 *
 * `sameSite: 'lax'` rather than `'strict'`: the callback arrives as a top-level
 * navigation from linkedin.com, and a strict cookie is not sent on a cross-site
 * navigation — the login would fail every time. `lax` still blocks the
 * cross-site *sub-resource* sends that matter for CSRF, and the signature check
 * in `state.js` covers the rest.
 *
 * `secure` is on in production only, so `http://localhost` development works
 * without a certificate.
 */
export function stateCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/api/auth',
    maxAge: 10 * 60 * 1000,
  };
}

/**
 * Options used to clear the cookie.
 *
 * These must match the attributes it was set with — `path` in particular — or
 * the browser keeps the original cookie and the next sign-in reuses a spent
 * state.
 */
export function clearStateCookieOptions() {
  const { httpOnly, sameSite, secure, path } = stateCookieOptions();
  return { httpOnly, sameSite, secure, path };
}
