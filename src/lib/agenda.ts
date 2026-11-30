/**
 * What's coming up, shared by /events and the /events/tv board so they can't
 * disagree: which events are weekly regulars, which get the big featured
 * spots, how the next few weeks group into an agenda, and how dates read.
 * Everything is in church time (Pacific), whatever the viewer's device says.
 */
import { CHURCH_TIME_ZONE as TZ, findRegularIds, weekdayOf } from './calendar.ts';

export type AgendaEvent = {
	id: string;
	summary: string;
	start: string;
	end: string;
	allDay: boolean;
	location: string;
	featured: boolean;
	recurringId: string | null;
};

export type AgendaDay<T> = { key: string; events: T[] };
export type AgendaWeek<T> = { label: string; days: AgendaDay<T>[] };

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat('en-US', {
	timeZone: TZ,
	hour: 'numeric',
	minute: '2-digit'
});
// "09:00", "10:45": 24-hour so times sort correctly as text
const clock24Fmt = new Intl.DateTimeFormat('en-GB', {
	timeZone: TZ,
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});
const clock24 = (e: Pick<AgendaEvent, 'start' | 'allDay'>) =>
	e.allDay ? '00:00' : clock24Fmt.format(new Date(e.start));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);
const utcDate = (key: string) => new Date(`${key}T00:00:00Z`);

/** The event's date as YYYY-MM-DD in church time */
export const dayKeyOf = (e: Pick<AgendaEvent, 'start' | 'allDay'>) =>
	e.allDay ? e.start : dayKeyFmt.format(new Date(e.start));
/** Today (or `days` from now) as YYYY-MM-DD in church time */
export const dayKeyIn = (now: Date, days = 0) => dayKeyFmt.format(addDays(now, days));

const endOf = (e: Pick<AgendaEvent, 'end' | 'allDay'>) =>
	new Date(e.allDay ? `${e.end}T00:00:00` : e.end);
export const notOver = <T extends AgendaEvent>(events: T[], now: Date) =>
	events.filter((e) => endOf(e) > now);

// ---- formatting ----

/** All-day events come from Google as a bare YYYY-MM-DD date */
const isDateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

/**
 * Format an event's start in church time. A bare date (all-day event) is
 * formatted as that calendar date: read as a time it would be midnight UTC,
 * which is the previous evening in California.
 */
export const formatEventDate = (start: string, options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat('en-US', {
		...options,
		timeZone: isDateOnly(start) ? 'UTC' : TZ
	}).format(isDateOnly(start) ? utcDate(start) : new Date(start));

/** "7:00 – 8:00 PM", or "All day", from start/end strings */
export const formatEventTimes = (start: string, end: string) =>
	isDateOnly(start) ? 'All day' : timeFmt.formatRange(new Date(start), new Date(end));

/** "Wednesday, December 2" */
export const longDate = (e: Pick<AgendaEvent, 'start' | 'allDay'>) =>
	new Intl.DateTimeFormat('en-US', {
		timeZone: e.allDay ? 'UTC' : TZ,
		weekday: 'long',
		month: 'long',
		day: 'numeric'
	}).format(e.allDay ? utcDate(e.start) : new Date(e.start));

/** "7:00 – 8:00 PM", or "All day" */
export const timeRange = (e: Pick<AgendaEvent, 'start' | 'end' | 'allDay'>) =>
	e.allDay ? 'All day' : timeFmt.formatRange(new Date(e.start), new Date(e.end));

/** "7 PM", "11:30 AM", or "All day" */
export const shortTime = (e: Pick<AgendaEvent, 'start' | 'allDay'>) =>
	e.allDay ? 'All day' : timeFmt.format(new Date(e.start)).replace(':00', '');

/** "Today", "Tomorrow", or "Wed, Dec 2" for an agenda day */
export const dayLabel = (key: string, now: Date) => {
	if (key === dayKeyIn(now)) return 'Today';
	if (key === dayKeyIn(now, 1)) return 'Tomorrow';
	return new Intl.DateTimeFormat('en-US', {
		timeZone: 'UTC',
		weekday: 'short',
		month: 'short',
		day: 'numeric'
	}).format(utcDate(key));
};

/** "Today", "Tomorrow", "This week" or "Coming up": the pill on a featured event */
export const kicker = (e: Pick<AgendaEvent, 'start' | 'allDay'>, now: Date) => {
	const k = dayKeyOf(e);
	if (k === dayKeyIn(now)) return 'Today';
	if (k === dayKeyIn(now, 1)) return 'Tomorrow';
	if (k < dayKeyIn(now, 7)) return 'This week';
	return 'Coming up';
};

const CHURCH_ADDRESS = /^\s*25 S\.? Humboldt/i;

/** True when the event is at the church itself (most are) */
export const atChurch = (location: string) => CHURCH_ADDRESS.test(location);

/**
 * How a location reads on screen: a meeting link (Zoom, Meet, ...) is
 * "Online", the church's street address is the church's name, and a trailing
 * ", USA" / ", United States" is dropped.
 */
export const place = (location: string) => {
	const l = location.trim();
	if (/^https?:\/\//i.test(l)) return 'Online';
	if (atChurch(l)) return 'Sturge Presbyterian Church';
	return l.replace(/,\s*(USA|United States)$/i, '');
};

/** Google Drive thumbnail of an event's poster */
/*
 * Google's direct image address, rather than Drive's /thumbnail page: it
 * doesn't depend on the viewer's Google sign-in cookies, which some browsers
 * (and multiple signed-in accounts) trip over. Show these images with
 * referrerpolicy="no-referrer", since Google can refuse hotlinked requests.
 */
export const posterUrl = (fileId: string, width = 1000) =>
	`https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w${width}`;

// ---- grouping ----

/** Weekly regulars (Sunday services, Bible study, ...), one entry per series, Sunday first */
export function regularsOf<T extends AgendaEvent>(events: T[]) {
	const ids = findRegularIds(events);
	return {
		ids,
		list: [...ids]
			.map((id) => events.find((e) => e.recurringId === id)!)
			.sort(
				(a, b) =>
					WEEKDAYS.indexOf(weekdayOf(a)) - WEEKDAYS.indexOf(weekdayOf(b)) ||
					clock24(a).localeCompare(clock24(b))
			)
	};
}

/**
 * The events that get the big spots: featured ones only. If nothing is
 * featured, the next one-off events stand in (then regulars, if that's all).
 */
export function highlightsOf<T extends AgendaEvent>(
	upcoming: T[],
	regularIds: Set<string>,
	max: number
) {
	const featured = upcoming.filter((e) => e.featured);
	if (featured.length) return { featured: true, events: featured.slice(0, max) };
	const isRegular = (e: T) => !!e.recurringId && regularIds.has(e.recurringId);
	return {
		featured: false,
		events: [...upcoming.filter((e) => !isRegular(e)), ...upcoming.filter(isRegular)].slice(0, max)
	};
}

const weekLabel = (w: number, from: string, to: string) => {
	if (w === 0) return 'This week';
	if (w === 1) return 'Next week';
	const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
	const [a, b] = [from, to].map((k) => fmt.format(utcDate(k)));
	// "Dec 14 – 20", or "Dec 27 – Jan 2" across months (no years)
	return a.split(' ')[0] === b.split(' ')[0] ? `${a} – ${b.split(' ')[1]}` : `${a} – ${b}`;
};

/**
 * Rolling weeks starting today, grouped by day. Weekly regulars are left out
 * (they're listed once elsewhere), except today's, so "what's on today" is
 * complete. Weeks with nothing in them are skipped.
 */
export function agendaOf<T extends AgendaEvent>(
	upcoming: T[],
	regularIds: Set<string>,
	now: Date,
	weeks = 5
): AgendaWeek<T>[] {
	const today = dayKeyIn(now);
	const result: AgendaWeek<T>[] = [];
	for (let w = 0; w < weeks; w++) {
		const from = dayKeyIn(now, w * 7);
		const to = dayKeyIn(now, w * 7 + 7);
		const days: AgendaDay<T>[] = [];
		for (const e of upcoming) {
			const k = dayKeyOf(e);
			if (k < from || k >= to) continue;
			if (e.recurringId && regularIds.has(e.recurringId) && k !== today) continue;
			const last = days.at(-1);
			if (last?.key === k) last.events.push(e);
			else days.push({ key: k, events: [e] });
		}
		if (days.length) result.push({ label: weekLabel(w, from, dayKeyIn(now, w * 7 + 6)), days });
	}
	return result;
}
