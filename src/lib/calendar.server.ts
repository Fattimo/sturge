import { GOOGLE_API_KEY } from '$app/env/private';
import { ALL_CALENDAR_ID } from '../constants.ts';
import type { CalendarEvent } from './calendar.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Upcoming events from the church's single "all events" calendar, with
 * repeating events expanded into their individual dates.
 */
export async function fetchChurchEvents({
	days,
	maxResults = 250
}: {
	days: number;
	maxResults?: number;
}): Promise<CalendarEvent[]> {
	const now = new Date();
	const response = await fetch(
		`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(ALL_CALENDAR_ID)}/events?` +
			new URLSearchParams({
				key: GOOGLE_API_KEY,
				timeMin: now.toISOString(),
				timeMax: new Date(now.getTime() + days * DAY_MS).toISOString(),
				maxResults: `${maxResults}`,
				singleEvents: 'true',
				orderBy: 'startTime'
			})
	);
	if (!response.ok) throw new Error(`Failed to fetch calendar events: ${response.status}`);

	const data = await response.json();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Google's response shape
	return (data.items || []).map((event: any) => ({
		id: event.id,
		summary: event.summary ?? 'Untitled event',
		start: event.start?.dateTime || event.start?.date,
		end: event.end?.dateTime || event.end?.date,
		allDay: !event.start?.dateTime,
		location: event.location ?? '',
		descriptionHtml: event.description ?? '',
		posterFileId: event.attachments?.[0]?.fileId ?? null,
		featured: event.extendedProperties?.shared?.featured === 'true',
		recurringId: event.recurringEventId ?? null
	}));
}
