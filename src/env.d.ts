/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the optional OAuth backend. Empty/unset means same origin. */
  readonly VITE_API_URL?: string;
  /**
   * Public base path, set by the GitHub Pages workflow to `/<repo-name>/`.
   * Consumed by `vite.config.ts`, not by app code.
   */
  readonly VITE_BASE_URL?: string;
  /** Overrides the repository link in the nav and footer. */
  readonly VITE_REPO_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/**
 * Vite's `?url` suffix resolves an asset to its final hashed URL. Declared here
 * because the pdf.js worker is loaded that way — hardcoding a path would break
 * under a GitHub Pages base path and on every pdf.js upgrade.
 */
declare module '*?url' {
  const url: string;
  export default url;
}
