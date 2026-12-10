import { dev } from '$app/env';

// Sunday service start times. Both services move to 10:00am from Dec 7, 2026;
// dev shows the new times early. (Static builds pick this up on the first
// daily rebuild after the date.)
const NEW_SERVICE_TIMES_FROM = new Date('2026-12-07T00:00:00-08:00');
export const SERVICE_TIMES =
	dev || Date.now() >= NEW_SERVICE_TIMES_FROM.getTime()
		? { japanese: '10:00', english: '10:00' }
		: { japanese: '9:00', english: '10:45' };

export const ENGLISH_ZOOM_LINK = 'https://us06web.zoom.us/j/82465688368';
export const GOOGLE_MAPS_LINK = 'https://maps.app.goo.gl/ttgJf9wqB37656627';
export const YOUTUBE_LINK = 'https://www.youtube.com/@sturgechurch';
export const STURGE_CHANNEL_ID = 'UCAAKEN_t0O0DA2OToKlpljg';

/**
 * Google sign-in for the events admin page: the "Sturge Events admin" client in
 * the sturge-website Google Cloud project (owned by tech@sturge.org). Public by
 * design; it only works from https://sturge.org and http://localhost:5173.
 * The project stays in Google's testing mode, so only the listed test users
 * (the calendar's editors) can sign in. Add new editors there, under Google
 * Auth Platform > Audience > Test users.
 */
export const GOOGLE_CLIENT_ID =
	'257878962549-6kefes19r79un5hgc0e5v4cmg2c21sbm.apps.googleusercontent.com';

export const ALL_CALENDAR_ID =
	'c_a123bcb9a3eb6e25dd22b13613e4fe2441c3c0b3d61504a36a0e4001610d8cd0@group.calendar.google.com';
export const ALL_CALENDAR_LINK =
	'https://calendar.google.com/calendar/embed?src=c_a123bcb9a3eb6e25dd22b13613e4fe2441c3c0b3d61504a36a0e4001610d8cd0%40group.calendar.google.com&ctz=America%2FLos_Angeles';

export const ZOOM_LINK =
	'https://us06web.zoom.us/j/89550742275?pwd=WU1QcUZJQldaZkxEZ2U3SzloN0c5Zz09';
export const PRAYER_LIST_LINK =
	'https://docs.google.com/document/d/1MsceafilrpLkJPyXO4Nlit0FR99zLKPiNNpJvf3fsy4/edit?tab=t.0';
/** Mailchimp "Sturge & Friends" newsletter: the public archive, and its RSS feed (newest first) */
export const NEWSLETTER_ARCHIVE_LINK =
	'https://us16.campaign-archive.com/home/?u=4c40eb1bbbd3c13cf90fcd5f4&id=d5c2c48969';
export const NEWSLETTER_FEED =
	'https://us16.campaign-archive.com/feed?u=4c40eb1bbbd3c13cf90fcd5f4&id=d5c2c48969';
export const GIVE_LINK = 'https://secure.myvanco.com/L-ZWJ1';

const DEV_EMAIL_KEY = 'b7687713-373a-47bc-aead-650d3987eb01';
const STURGE_EMAIL_KEY = '8975add1-d113-4d78-b23a-d0134e8a4af5';
export const EMAIL_ACCESS_KEY = dev ? DEV_EMAIL_KEY : STURGE_EMAIL_KEY;
