/**
 * "Sign in with Google" for the events admin page, entirely in the browser
 * (Google Identity Services token model). We get a short-lived access token
 * (about an hour) and keep it in memory only; nothing is stored, and there is
 * no client secret.
 */

const GIS_SRC = 'https://accounts.google.com/gsi/client';

/** Calendar events (sensitive), files this app creates (for posters), and who's signed in */
export const ADMIN_SCOPES = [
	'https://www.googleapis.com/auth/calendar.events',
	'https://www.googleapis.com/auth/drive.file',
	'openid',
	'email',
	'profile'
].join(' ');

type TokenResponse = {
	access_token?: string;
	expires_in?: number;
	scope?: string;
	error?: string;
	error_description?: string;
};

type TokenClient = {
	requestAccessToken: (overrides?: { prompt?: string; login_hint?: string }) => void;
};

type GoogleOAuth2 = {
	initTokenClient: (config: {
		client_id: string;
		scope: string;
		callback: (response: TokenResponse) => void;
		error_callback?: (error: { type: string; message?: string }) => void;
	}) => TokenClient;
	revoke: (token: string, done?: () => void) => void;
	hasGrantedAllScopes: (response: TokenResponse, ...scopes: string[]) => boolean;
};

declare global {
	interface Window {
		google?: { accounts: { oauth2: GoogleOAuth2 } };
	}
}

let loading: Promise<GoogleOAuth2> | undefined;

/** Load Google's sign-in script once */
export function loadGoogleSignIn(): Promise<GoogleOAuth2> {
	if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
	loading ??= new Promise((resolve, reject) => {
		const script = document.createElement('script');
		script.src = GIS_SRC;
		script.async = true;
		script.onload = () =>
			window.google?.accounts?.oauth2
				? resolve(window.google.accounts.oauth2)
				: reject(new Error('Google sign-in did not load'));
		script.onerror = () => {
			loading = undefined;
			reject(new Error('Could not reach Google sign-in. Check your internet connection.'));
		};
		document.head.appendChild(script);
	});
	return loading;
}

export type GoogleSession = { token: string; expiresAt: number; email: string; name: string };

export class SignInError extends Error {}

/**
 * Show Google's sign-in and permission prompt, and resolve with a session.
 */
export async function signIn(
	clientId: string,
	opts: { hint?: string; chooseAccount?: boolean } = {}
): Promise<GoogleSession> {
	const oauth2 = await loadGoogleSignIn();
	const response = await new Promise<TokenResponse>((resolve, reject) => {
		const client = oauth2.initTokenClient({
			client_id: clientId,
			scope: ADMIN_SCOPES,
			callback: resolve,
			error_callback: (e) =>
				reject(
					new SignInError(
						e.type === 'popup_closed'
							? 'Sign-in was closed before it finished.'
							: e.type === 'popup_failed_to_open'
								? 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.'
								: 'Sign-in did not finish. Please try again.'
					)
				)
		});
		// With a hint and no prompt, Google can finish without asking anything
		client.requestAccessToken({
			prompt: opts.chooseAccount ? 'select_account' : '',
			login_hint: opts.chooseAccount ? undefined : opts.hint
		});
	});

	if (response.error || !response.access_token) {
		throw new SignInError(
			response.error_description || 'Sign-in did not finish. Please try again.'
		);
	}
	if (
		!oauth2.hasGrantedAllScopes(
			response,
			'https://www.googleapis.com/auth/calendar.events',
			'https://www.googleapis.com/auth/drive.file'
		)
	) {
		throw new SignInError(
			'To edit events, please allow access to Google Calendar and Drive when Google asks.'
		);
	}

	const profile = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
		headers: { Authorization: `Bearer ${response.access_token}` }
	}).then((r): Promise<{ email?: string; given_name?: string; name?: string }> =>
		r.ok ? r.json() : Promise.resolve({})
	);

	return {
		token: response.access_token,
		expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000,
		email: profile.email ?? '',
		name: profile.given_name ?? profile.name ?? ''
	};
}

/*
 * Signing out just forgets the token (it expires within the hour anyway).
 * We don't revoke the grant: revoking would make Google show the permission
 * screen again next time, which is more confusing than helpful here.
 */

// ---- remembering the sign-in in this browser ----
//
// Google's access token lasts about an hour, and getting a longer-lived one
// needs a server. So we keep the token until it expires (reloads and new tabs
// stay signed in), and remember which account it was so renewing is one click.

const SESSION_KEY = 'sturge-admin-session';
const ACCOUNT_KEY = 'sturge-admin-account';

export type RememberedAccount = { email: string; name: string };

function read<T>(key: string): T | null {
	try {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		return null;
	}
}

function write(key: string, value: unknown) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// storage blocked (private window etc.): just don't remember
	}
}

/** Keep the session (until it expires) and the account (for "Continue as") */
export function rememberSession(session: GoogleSession) {
	write(SESSION_KEY, session);
	write(ACCOUNT_KEY, { email: session.email, name: session.name } satisfies RememberedAccount);
}

/** The saved session, if it has at least a minute left */
export function savedSession(): GoogleSession | null {
	const session = read<GoogleSession>(SESSION_KEY);
	if (!session || Date.now() > session.expiresAt - 60_000) {
		write(SESSION_KEY, null);
		return null;
	}
	return session;
}

export const rememberedAccount = () => read<RememberedAccount>(ACCOUNT_KEY);

/** Drop the saved token (Google rejected it) but keep the account for "Continue as" */
export const dropSavedSession = () => write(SESSION_KEY, null);

/** Signing out forgets both, so the next person on this computer starts fresh */
export function forgetSession() {
	write(SESSION_KEY, null);
	write(ACCOUNT_KEY, null);
}
