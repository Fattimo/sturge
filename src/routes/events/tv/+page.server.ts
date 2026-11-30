import { dev } from '$app/env';
import QRCode from 'qrcode';
import type { CalendarEvent } from '#lib/calendar.ts';
import { toPlainText } from '#lib/calendar.ts';
import { fetchChurchEvents } from '#lib/calendar.server.ts';

export type TvEvent = Omit<CalendarEvent, 'descriptionHtml'> & {
	/** Plain-text description (tags stripped) for the big screen */
	description: string;
};

/** How far ahead the agenda looks (five rolling weeks) */
const AGENDA_DAYS = 35;

// Same dev cache as the homepage: hot reloads shouldn't burn API quota
const DEV_CACHE_TTL_MS = 15 * 60 * 1000;
type TvData = Awaited<ReturnType<typeof fetchTvData>>;
const devCache = globalThis as typeof globalThis & {
	__sturgeEventsData?: { data: TvData; fetchedAt: number };
};

export async function load() {
	// sturge.org/calendar redirects to the Google Calendar, so the code stays
	// short and keeps working if the calendar changes
	const qrSvg = await QRCode.toString('https://sturge.org/calendar', {
		type: 'svg',
		margin: 0,
		color: { dark: '#3a1946', light: '#00000000' }
	});

	try {
		if (!dev) return { ...(await fetchTvData()), qrSvg };

		const cached = devCache.__sturgeEventsData;
		if (cached && Date.now() - cached.fetchedAt < DEV_CACHE_TTL_MS)
			return { ...cached.data, qrSvg };

		const data = await fetchTvData();
		devCache.__sturgeEventsData = { data, fetchedAt: Date.now() };
		return { ...data, qrSvg };
	} catch (error) {
		console.error('Error fetching events:', error);
		return { events: [] as TvEvent[], fetchedAt: new Date().toISOString(), qrSvg };
	}
}

async function fetchTvData() {
	const events: TvEvent[] = (await fetchChurchEvents({ days: AGENDA_DAYS })).map(
		({ descriptionHtml, ...event }) => ({ ...event, description: toPlainText(descriptionHtml) })
	);
	return { events, fetchedAt: new Date().toISOString() };
}
