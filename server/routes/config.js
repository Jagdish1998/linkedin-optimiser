import { Router } from 'express';
import { isOAuthConfigured, missingConfig } from '../lib/env.js';
import { SCOPES } from '../lib/oidc.js';

/**
 * `GET /api/config` — the endpoint that lets the frontend hide, rather than
 * break, features this server cannot provide.
 *
 * The old build always showed a "Connect with LinkedIn" button. With no backend
 * deployed it did nothing; with a half-configured one it failed after the
 * redirect. Publishing capability up front means the UI only ever offers what
 * actually works.
 */
export const configRouter = Router();

configRouter.get('/config', (_req, res) => {
  const configured = isOAuthConfigured();
  res.json({
    oauthEnabled: configured,
    scopes: configured ? SCOPES : [],
    /** Present only when something is missing, to help whoever deployed it. */
    missing: configured ? undefined : missingConfig(),
    /**
     * Stated in the API as well as the UI, because it is the single most
     * misunderstood thing about this integration.
     */
    note: 'LinkedIn OIDC returns name, picture, and email only. It cannot read your headline, About, or experience.',
  });
});
