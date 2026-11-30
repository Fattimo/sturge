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
 * Google sign-in for the events admin page. Client IDs are public by design;
 * each only works from its listed site.
 * - Live site: "Sturge Events admin (sturge.org)" in the sturge-events-admin
 *   project, allowed only from https://sturge.org, with a per-user request cap.
 * - Development: "Sturge Events admin (local development only)" in the
 *   sturge-website project, allowed only from http://localhost:5173. That
 *   project stays in testing, so only its listed test users can sign in.
 */
const SITE_CLIENT_ID = '941678538455-l6d71archi2gdbbj16ivfsm4rma6jijq.apps.googleusercontent.com';
const DEV_CLIENT_ID = '257878962549-6kefes19r79un5hgc0e5v4cmg2c21sbm.apps.googleusercontent.com';
export const GOOGLE_CLIENT_ID = dev ? DEV_CLIENT_ID : SITE_CLIENT_ID;

export const ALL_CALENDAR_ID =
	'c_a123bcb9a3eb6e25dd22b13613e4fe2441c3c0b3d61504a36a0e4001610d8cd0@group.calendar.google.com';
export const ALL_CALENDAR_LINK =
	'https://calendar.google.com/calendar/embed?src=c_a123bcb9a3eb6e25dd22b13613e4fe2441c3c0b3d61504a36a0e4001610d8cd0%40group.calendar.google.com&ctz=America%2FLos_Angeles';

export const ZOOM_LINK =
	'https://us06web.zoom.us/j/89550742275?pwd=WU1QcUZJQldaZkxEZ2U3SzloN0c5Zz09';
export const PRAYER_LIST_LINK =
	'https://docs.google.com/document/d/1MsceafilrpLkJPyXO4Nlit0FR99zLKPiNNpJvf3fsy4/edit?tab=t.0';
export const GIVE_LINK = 'https://secure.myvanco.com/L-ZWJ1';

const DEV_EMAIL_KEY = 'b7687713-373a-47bc-aead-650d3987eb01';
const STURGE_EMAIL_KEY = '8975add1-d113-4d78-b23a-d0134e8a4af5';
export const EMAIL_ACCESS_KEY = dev ? DEV_EMAIL_KEY : STURGE_EMAIL_KEY;
