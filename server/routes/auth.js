import { Router } from 'express';
import { clearStateCookieOptions, stateCookieOptions } from '../lib/cookies.js';
import { config, isOAuthConfigured, missingConfig } from '../lib/env.js';
import { buildAuthorizeUrl, exchangeCodeForToken, fetchUserInfo } from '../lib/oidc.js';
import { STATE_COOKIE, issueState, verifyState } from '../lib/state.js';

export const authRouter = Router();

/**
 * Refuses politely and usefully when the server is not configured.
 *
 * 501 rather than 500: this is "not implemented here", not "we crashed". The body
 * names the exact variables that are missing, because the person who sees this is
 * almost always the person who can fix it.
 */
function requireConfigured(_req, res, next) {
  if (isOAuthConfigured()) return next();
  res.status(501).json({
    error: 'oauth_not_configured',
    message:
      'This deployment has no LinkedIn OAuth credentials, so sign-in is switched off. The analyser works fully without it.',
    missing: missingConfig(),
    docs: 'See README.md → "Optional: LinkedIn sign-in".',
  });
}

/** Sends the browser back to the app with a message in the fragment. */
function backToApp(res, params) {
  // A fragment, never a query string: fragments are not sent to servers, so
  // nothing here lands in an access log, a proxy log, or a `Referer` header.
  const fragment = new URLSearchParams(params).toString();
  res.redirect(`${config.frontendUrl}/#${fragment}`);
}

/* ------------------------------------------------------------------ start --- */

authRouter.get('/auth/linkedin', requireConfigured, (_req, res) => {
  const state = issueState();
  res.cookie(STATE_COOKIE, state, stateCookieOptions());
  res.redirect(buildAuthorizeUrl(state));
});

/* --------------------------------------------------------------- callback --- */

authRouter.get('/auth/linkedin/callback', requireConfigured, async (req, res) => {
  const { code, state, error, error_description: description } = req.query;

  // Whatever happens next, this state is spent. Clearing it first means an error
  // path cannot leave a reusable token behind.
  res.clearCookie(STATE_COOKIE, clearStateCookieOptions());

  if (error) {
    // The commonest case by far is the user pressing "Cancel", which is not an
    // error worth alarming anyone about.
    return backToApp(res, {
      auth_error: error === 'user_cancelled_login' ? 'cancelled' : String(error),
      auth_message: String(description ?? 'Sign-in was not completed.'),
    });
  }

  const verified = verifyState(state, req.cookies?.[STATE_COOKIE]);
  if (!verified.ok) {
    return backToApp(res, { auth_error: 'state', auth_message: verified.reason });
  }

  if (!code) {
    return backToApp(res, {
      auth_error: 'no_code',
      auth_message: 'LinkedIn did not return a code.',
    });
  }

  try {
    const profile = await fetchUserInfo(await exchangeCodeForToken(String(code)));
    return backToApp(res, {
      linkedin: Buffer.from(JSON.stringify(profile), 'utf8').toString('base64url'),
    });
  } catch (cause) {
    // Logged in full for whoever runs the server; summarised for the browser,
    // since the upstream body can contain request identifiers.
    console.error('[auth] LinkedIn sign-in failed:', cause);
    return backToApp(res, {
      auth_error: 'exchange_failed',
      auth_message: 'Could not complete sign-in with LinkedIn. Please try again.',
    });
  }
});
