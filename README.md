# LinkedIn Optimiser

A lightweight web app that generates actionable profile improvement suggestions for LinkedIn users, recruiters, and candidates who are open to work.

## What it does

- Accepts a LinkedIn profile URL.
- Lets the user select the profile status: general user, hiring manager, or open to work.
- Generates copy-ready suggestions for headline, summary, experience, and profile actions.
- Provides one-click copy buttons.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run locally:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Deployment

### Frontend: GitHub Pages

1. Update `package.json` homepage with your repo URL:

```json
"homepage": "https://USERNAME.github.io/REPO"
```

2. Push the repo to GitHub on the `main` branch.
3. The workflow in `.github/workflows/deploy-gh-pages.yml` will build and publish the static site to `gh-pages` automatically.

If you want to deploy manually, run:

```bash
npm run deploy
```

> If your GitHub Pages site is a repository page (not a user/organization page), set `VITE_BASE_URL` before building. For example:
>
> ```bash
> VITE_BASE_URL="/REPO/" npm run build
> ```

### Backend: free Node host

GitHub Pages only serves static files, so the LinkedIn OAuth backend must run on a separate host. A free option is Render.com or Railway.app.

Recommended setup:

- Deploy the backend from this repository as a Node web service
- Set these environment variables on the host:
  - `LINKEDIN_CLIENT_ID`
  - `LINKEDIN_CLIENT_SECRET`
  - `LINKEDIN_REDIRECT_URI` (for example: `https://your-backend.onrender.com/api/auth/linkedin/callback`)
  - `FRONTEND_URL` (for example: `https://USERNAME.github.io/REPO`)
  - `PORT` (optional, default `4000`)

For Render, use the existing `start` script:

```json
"start": "node server.js"
```

and point the app’s redirect URI in LinkedIn app settings to the deployed backend callback.

### Database

This app does not require a database. It is stateless: LinkedIn profile data is fetched on demand and not stored.

## LinkedIn OAuth and real profile photo

This repo now includes a backend OAuth flow to fetch the authenticated LinkedIn user's profile picture and name.

### Local setup

1. Copy `.env.example` to `.env`.
2. Create a LinkedIn app at https://www.linkedin.com/developers/apps.
3. Add the OAuth redirect URI:
   ```
   http://localhost:4000/api/auth/linkedin/callback
   ```
4. Fill in `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, and `LINKEDIN_REDIRECT_URI` in `.env`.
5. Install packages:
   ```bash
   npm install
   ```
6. Start frontend and backend together:
   ```bash
   npm run dev
   ```
7. Open `http://localhost:5173`.

### Notes

- The frontend redirects users to `/api/auth/linkedin` to start the OAuth flow.
- The backend exchanges the code for an access token, fetches the LinkedIn profile, and redirects back to the frontend with profile data.
- This works locally using the configured LinkedIn app credentials.

### Deployment

- Frontend is still deployable via GitHub Pages for static content.
- To use LinkedIn OAuth in production, deploy the backend server separately (for example, Render, Railway, or another Node host) and update `FRONTEND_URL` and redirect URIs in LinkedIn app settings.
