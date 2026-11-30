/**
 * Shared, browser-safe helpers for church calendar events. The fetching lives
 * in calendar.server.ts, which needs the private API key.
 */

export const CHURCH_TIME_ZONE = 'America/Los_Angeles';

export type CalendarEvent = {
	id: string;
	summary: string;
	/** ISO date-time, or YYYY-MM-DD for all-day events */
	start: string;
	end: string;
	allDay: boolean;
	location: string;
	/** Description as Google stores it (may contain HTML) */
	descriptionHtml: string;
	/** Google Drive file ID of the first attachment, used as the event poster */
	posterFileId: string | null;
	/**
	 * Featured events get the big cards on /events and the homepage. Stored on
	 * the event itself (extendedProperties.shared.featured = "true"), so the
	 * admin page can set it; the old separate featured calendar is retired.
	 */
	featured: boolean;
	/** Shared by every instance of a repeating event */
	recurringId: string | null;
};

const WEEKDAY_FMT = new Intl.DateTimeFormat('en-US', {
	timeZone: CHURCH_TIME_ZONE,
	weekday: 'short'
});
const ALL_DAY_WEEKDAY_FMT = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });

/** "Sun", "Mon", ... in church time */
export const weekdayOf = (e: Pick<CalendarEvent, 'start' | 'allDay'>) =>
	e.allDay
		? ALL_DAY_WEEKDAY_FMT.format(new Date(`${e.start}T00:00:00Z`))
		: WEEKDAY_FMT.format(new Date(e.start));

type SeriesInfo = Pick<CalendarEvent, 'start' | 'allDay' | 'featured' | 'recurringId'>;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const WEEKDAY_PLURALS: Record<string, string> = {
	Sun: 'Sundays',
	Mon: 'Mondays',
	Tue: 'Tuesdays',
	Wed: 'Wednesdays',
	Thu: 'Thursdays',
	Fri: 'Fridays',
	Sat: 'Saturdays'
};

/** "Sundays", "Wednesdays", ... in church time */
export const weekdaysOf = (e: Pick<CalendarEvent, 'start' | 'allDay'>) =>
	WEEKDAY_PLURALS[weekdayOf(e)] ?? weekdayOf(e);

/**
 * Weekly regulars: repeating events (Sunday services, Bible study, ...) that
 * happen 3+ times in the list, always on the same weekday, with at least two
 * dates a week apart, so monthly or every-other-week events don't count.
 * Featured events are never treated as regulars.
 */
export function findRegularIds(events: SeriesInfo[]) {
	const series = new Map<string, SeriesInfo[]>();
	for (const e of events) {
		if (!e.recurringId || e.featured) continue;
		series.set(e.recurringId, [...(series.get(e.recurringId) ?? []), e]);
	}
	const ids = new Set<string>();
	for (const [id, list] of series) {
		if (list.length < 3) continue;
		const day = weekdayOf(list[0]);
		if (!list.every((e) => weekdayOf(e) === day)) continue;
		const times = list.map((e) => new Date(e.start).getTime());
		// within an hour of a week, to allow for daylight saving changes
		const weekly = times.some((t, i) => i > 0 && Math.abs(t - times[i - 1] - WEEK_MS) <= HOUR_MS);
		if (weekly) ids.add(id);
	}
	return ids;
}

/** Description with tags stripped, for places that show plain text */
export function toPlainText(html: string) {
	return html
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/(p|div|li)>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}
