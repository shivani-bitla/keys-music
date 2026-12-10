/**
 * Google Identity Services token model: the page gets a short-lived access token
 * directly, with no client secret and no backend.
 * https://developers.google.com/identity/oauth2/web/guides/use-token-model
 */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const GIS_SRC = 'https://accounts.google.com/gsi/client';
/** Refresh when less than this much lifetime is left. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}
interface TokenClient {
  callback: (response: TokenResponse) => void;
  error_callback?: (error: { type: string; message?: string }) => void;
  requestAccessToken(overrides?: { prompt?: string }): void;
}
interface GoogleOAuth2 {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type: string; message?: string }) => void;
  }): TokenClient;
  revoke(token: string, done?: () => void): void;
}
declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleOAuth2 } };
  }
}

export const clientId: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
export const isDriveConfigured = clientId.trim().length > 0;

let scriptPromise: Promise<GoogleOAuth2> | null = null;

function loadGis(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () =>
      window.google?.accounts?.oauth2
        ? resolve(window.google.accounts.oauth2)
        : reject(new Error('Google sign-in failed to load.'));
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Could not reach Google sign-in. Check your connection.'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

type Listener = (token: string | null) => void;

class GoogleAuth {
  private client: TokenClient | null = null;
  private token: string | null = null;
  private expiresAt = 0;
  private inFlight: Promise<string> | null = null;
  private listeners = new Set<Listener>();

  get isSignedIn(): boolean {
    return this.token !== null;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Interactive sign-in. Must be called from a click handler (popup). */
  signIn(): Promise<string> {
    return this.request('');
  }

  /** A valid token, refreshed silently if it is close to expiring. */
  async getToken(): Promise<string> {
    if (this.token && Date.now() < this.expiresAt - REFRESH_MARGIN_MS) return this.token;
    if (!this.token) throw new Error('Not signed in.');
    return this.request('');
  }

  /** Drop the cached token so the next getToken() refreshes (after a 401). */
  invalidate(): void {
    this.expiresAt = 0;
  }

  signOut(): void {
    const token = this.token;
    this.setToken(null, 0);
    if (token) window.google?.accounts.oauth2.revoke(token);
  }

  private async request(prompt: string): Promise<string> {
    if (!isDriveConfigured) throw new Error('Google Drive is not configured (VITE_GOOGLE_CLIENT_ID).');
    if (this.inFlight) return this.inFlight;
    const oauth2 = await loadGis();
    this.inFlight = new Promise<string>((resolve, reject) => {
      const done = (fn: () => void) => {
        this.inFlight = null;
        fn();
      };
      const onResponse = (response: TokenResponse) => {
        if (response.error || !response.access_token) {
          done(() => reject(new Error(response.error_description ?? response.error ?? 'Sign-in failed.')));
          return;
        }
        const seconds = Number(response.expires_in ?? 3600);
        this.setToken(response.access_token, Date.now() + seconds * 1000);
        done(() => resolve(response.access_token!));
      };
      const onError = (error: { type: string; message?: string }) =>
        done(() =>
          reject(new Error(error.type === 'popup_closed' ? 'Sign-in was cancelled.' : (error.message ?? 'Sign-in failed.'))),
        );
      this.client ??= oauth2.initTokenClient({ client_id: clientId, scope: DRIVE_SCOPE, callback: onResponse });
      this.client.callback = onResponse;
      this.client.error_callback = onError;
      this.client.requestAccessToken({ prompt });
    });
    return this.inFlight;
  }

  private setToken(token: string | null, expiresAt: number): void {
    this.token = token;
    this.expiresAt = expiresAt;
    for (const listener of this.listeners) listener(token);
  }
}

export const googleAuth = new GoogleAuth();
