import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { config, isOAuthConfigured, missingConfig } from './lib/env.js';
import { authRouter } from './routes/auth.js';
import { configRouter } from './routes/config.js';

/**
 * The optional OAuth backend.
 *
 * Read this first: **the app does not need this server.** Analysis, import,
 * export, and sharing are all client-side. This exists solely to demonstrate a
 * correct LinkedIn OpenID Connect flow, and it is deployed separately (see
 * `render.yaml`) or not at all.
 *
 * Three things the previous single-file version got wrong, fixed here:
 *   - `cors()` with no arguments let any origin call it. Now the allow-list is
 *     exactly `FRONTEND_URL`.
 *   - no `helmet` and no rate limiting on the auth routes.
 *   - CSRF state held in a process-local `Set`. See `lib/state.js`.
 */

const app = express();

// Behind Render's proxy, so `secure` cookies and the client IPs that the rate
// limiter buckets on both depend on trusting one hop of `X-Forwarded-For`.
app.set('trust proxy', 1);

app.use(helmet());
app.use(cookieParser());

app.use(
  cors({
    // A single known origin, not `*`. Credentials are enabled, and the two are
    // mutually exclusive in the CORS spec anyway.
    origin: config.frontendUrl,
    credentials: true,
    methods: ['GET'],
  })
);

// Generous enough never to inconvenience a real user; tight enough that the
// token endpoint cannot be hammered through us.
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'rate_limited', message: 'Too many sign-in attempts. Try again shortly.' },
  })
);

app.use('/api', configRouter);
app.use('/api', authRouter);

app.get('/healthz', (_req, res) => res.json({ ok: true, oauthEnabled: isOAuthConfigured() }));

app.use((_req, res) => res.status(404).json({ error: 'not_found' }));

// Express 5 forwards rejected promises here, so an upstream failure returns JSON
// rather than an HTML stack trace.
app.use((error, _req, res, _next) => {
  console.error('[server] Unhandled error:', error);
  res.status(500).json({ error: 'internal_error' });
});

app.listen(config.port, () => {
  console.log(`[server] Listening on http://localhost:${config.port}`);
  console.log(`[server] Allowing origin: ${config.frontendUrl}`);
  if (isOAuthConfigured()) {
    console.log('[server] LinkedIn sign-in: enabled');
  } else {
    // Not a warning. An unconfigured server is a supported, documented state.
    console.log(
      `[server] LinkedIn sign-in: disabled (missing ${missingConfig().join(', ')}). ` +
        'The analyser works fully without it.'
    );
  }
});
