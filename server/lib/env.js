import 'dotenv/config';
import { createHash } from 'node:crypto';

/**
 * Server configuration, read once at startup.
 *
 * The important property here is that **missing configuration is a normal
 * state, not an error**. This whole server is optional — the app is fully
 * functional without it — so an unconfigured deployment must boot happily,
 * report `oauthEnabled: false` from `/api/config`, and return an actionable 501
 * from the auth routes. The previous version instead started up looking healthy
 * and failed only once a student had clicked "Connect", which is the worst place
 * to discover a missing environment variable.
 */

function required(name) {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

const clientId = required('LINKEDIN_CLIENT_ID');
const clientSecret = required('LINKEDIN_CLIENT_SECRET');
const redirectUri = required('LINKEDIN_REDIRECT_URI');

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProduction: process.env.NODE_ENV === 'production',

  /** Where the browser is sent back to after sign-in. */
  frontendUrl: (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/$/, ''),

  linkedin: { clientId, clientSecret, redirectUri },

  /**
   * Key for signing the OAuth state cookie.
   *
   * Falls back to a hash of the client secret so a deployment does not need a
   * second variable to be secure. It is hashed rather than used directly so the
   * signing key is not literally the credential — if a signature ever leaked,
   * it would not be the secret itself.
   */
  stateSecret:
    required('SESSION_SECRET') ??
    (clientSecret ? createHash('sha256').update(`state:${clientSecret}`).digest('hex') : null),
};

/** True only when every value needed to complete a sign-in is present. */
export function isOAuthConfigured() {
  return Boolean(
    config.linkedin.clientId &&
    config.linkedin.clientSecret &&
    config.linkedin.redirectUri &&
    config.stateSecret
  );
}

/** The variables that are missing, for a genuinely useful error message. */
export function missingConfig() {
  const missing = [];
  if (!config.linkedin.clientId) missing.push('LINKEDIN_CLIENT_ID');
  if (!config.linkedin.clientSecret) missing.push('LINKEDIN_CLIENT_SECRET');
  if (!config.linkedin.redirectUri) missing.push('LINKEDIN_REDIRECT_URI');
  return missing;
}
