import { fetchChurchEvents } from '#lib/calendar.server.ts';
import type { CalendarEvent } from '#lib/calendar.ts';

/*
 * Stub: the real admin page will sign in with Google in the browser and read
 * and write the calendar live. Until then it shows the events from the last
 * build so the layout can be reviewed.
 */
export async function load() {
	try {
		const events = await fetchChurchEvents({ days: 35 });
		return { events, fetchedAt: new Date().toISOString() };
	} catch (error) {
		console.error('Error fetching events for admin preview:', error);
		return { events: [] as CalendarEvent[], fetchedAt: new Date().toISOString() };
	}
}
