import { config } from './env.js';

/**
 * LinkedIn OpenID Connect.
 *
 * The previous implementation asked for the `r_liteprofile` scope and called
 * `GET /v2/me?projection=(...)`. Both were retired: new LinkedIn apps get
 * "Sign In with LinkedIn using OpenID Connect", whose scopes are
 * `openid profile email` and whose one profile endpoint is `/v2/userinfo`.
 * Anyone following the old README got a failed login with no explanation.
 *
 * Worth being blunt about what this can and cannot do. `/v2/userinfo` returns
 * `sub`, `name`, `picture`, `email`, and `locale` — and nothing else. There is no
 * scope on a standard app that returns the headline, the About section, or the
 * experience list. **OAuth can therefore never fill in the analyser for you.**
 * It is here as a correct, working reference implementation and an extension
 * point, not as a shortcut around pasting your text.
 */

const AUTHORIZE_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const USERINFO_URL = 'https://api.linkedin.com/v2/userinfo';

/** OIDC scopes. `openid` is what selects the OIDC flow rather than plain OAuth. */
export const SCOPES = ['openid', 'profile', 'email'];

export function buildAuthorizeUrl(state) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.linkedin.clientId,
    redirect_uri: config.linkedin.redirectUri,
    state,
    scope: SCOPES.join(' '),
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

/** Times out rather than hanging a request if LinkedIn is slow or unreachable. */
async function postForm(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    // The body often carries the real cause (`invalid_redirect_uri` is the
    // classic), so it is worth surfacing rather than swallowing.
    const detail = await response.text().catch(() => '');
    throw new Error(`LinkedIn token exchange failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  return response.json();
}

export async function exchangeCodeForToken(code) {
  const token = await postForm(TOKEN_URL, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.linkedin.redirectUri,
    client_id: config.linkedin.clientId,
    client_secret: config.linkedin.clientSecret,
  });
  if (!token?.access_token) throw new Error('LinkedIn returned no access token.');
  return token.access_token;
}

export async function fetchUserInfo(accessToken) {
  const response = await fetch(USERINFO_URL, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`LinkedIn userinfo failed (${response.status}).`);
  }
  const info = await response.json();

  // Only the fields we actually use. Passing the raw response straight through
  // would hand the browser more personal data than the app has any use for.
  return {
    sub: info.sub ?? null,
    name: info.name ?? null,
    picture: info.picture ?? null,
    email: info.email ?? null,
  };
}
