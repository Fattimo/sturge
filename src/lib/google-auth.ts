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

type TokenClient = { requestAccessToken: (overrides?: { prompt?: string; hint?: string }) => void };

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
	opts: { hint?: string } = {}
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
		client.requestAccessToken({ prompt: '', hint: opts.hint });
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
