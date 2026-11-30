import { fetchChurchEvents } from '#lib/calendar.server.ts';
import type { CalendarEvent } from '#lib/calendar.ts';

/** How far ahead the page looks (five rolling weeks, same as the TV board) */
const AGENDA_DAYS = 35;

export async function load() {
	try {
		const events = await fetchChurchEvents({ days: AGENDA_DAYS });
		return { events, fetchedAt: new Date().toISOString() };
	} catch (error) {
		console.error('Error fetching events:', error);
		return { events: [] as CalendarEvent[], fetchedAt: new Date().toISOString() };
	}
}
