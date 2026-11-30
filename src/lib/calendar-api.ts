/**
 * Reading and writing the church calendar from the admin page, as the
 * signed-in volunteer (their access token). Google decides what they may do:
 * only people the calendar is shared with for editing can change events.
 */
import { ALL_CALENDAR_ID } from '../constants.ts';
import { CHURCH_TIME_ZONE as TZ } from './calendar.ts';

const CAL = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(ALL_CALENDAR_ID)}`;

/** The church's street address, as existing events use it */
export const CHURCH_ADDRESS = '25 S Humboldt St, San Mateo, CA 94401';

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

async function api<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
	const response = await fetch(url, {
		...init,
		headers: {
			Authorization: `Bearer ${token}`,
			...(init.body && !(init.body instanceof FormData) && typeof init.body === 'string'
				? { 'Content-Type': 'application/json' }
				: {}),
			...init.headers
		}
	});
	if (!response.ok) {
		let detail = '';
		try {
			detail = (await response.json())?.error?.message ?? '';
		} catch {
			// no JSON body
		}
		throw new ApiError(friendlyError(response.status, detail), response.status);
	}
	return response.status === 204 ? (undefined as T) : response.json();
}

function friendlyError(status: number, detail: string) {
	if (status === 401) return 'Your sign-in has expired. Please sign in again.';
	if (status === 403)
		return "You don't have permission to change this calendar. Ask the church office to share it with you.";
	if (status === 404) return 'That event no longer exists. It may have been deleted.';
	return `Google Calendar didn't accept that${detail ? `: ${detail}` : ''}. Please try again.`;
}

// ---- Google's event shape (the parts we use) ----

type When = { date?: string; dateTime?: string; timeZone?: string };
export type ApiEvent = {
	id: string;
	summary?: string;
	description?: string;
	location?: string;
	start: When;
	end: When;
	recurrence?: string[];
	recurringEventId?: string;
	extendedProperties?: { shared?: Record<string, string> };
	attachments?: { fileId?: string; fileUrl: string; title?: string; mimeType?: string }[];
};

export type EventList = { events: ApiEvent[]; canEdit: boolean };

/**
 * Upcoming events (repeating ones expanded into dates), plus whether the
 * signed-in person can edit, which Google reports as their access role.
 */
export async function listEvents(token: string, days = 35): Promise<EventList> {
	const now = new Date();
	const params = new URLSearchParams({
		timeMin: now.toISOString(),
		timeMax: new Date(now.getTime() + days * 86_400_000).toISOString(),
		singleEvents: 'true',
		orderBy: 'startTime',
		maxResults: '250'
	});
	const data = await api<{ items?: ApiEvent[]; accessRole?: string }>(
		token,
		`${CAL}/events?${params}`
	);
	return {
		events: data.items ?? [],
		canEdit: data.accessRole === 'writer' || data.accessRole === 'owner'
	};
}

export const getEvent = (token: string, id: string) =>
	api<ApiEvent>(token, `${CAL}/events/${encodeURIComponent(id)}`);

export const createEvent = (token: string, body: Partial<ApiEvent>) =>
	api<ApiEvent>(token, `${CAL}/events?supportsAttachments=true`, {
		method: 'POST',
		body: JSON.stringify(body)
	});

export const patchEvent = (token: string, id: string, body: Partial<ApiEvent>) =>
	api<ApiEvent>(token, `${CAL}/events/${encodeURIComponent(id)}?supportsAttachments=true`, {
		method: 'PATCH',
		body: JSON.stringify(body)
	});

export const deleteEvent = (token: string, id: string) =>
	api<void>(token, `${CAL}/events/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** Set or clear the featured flag the website reads */
export const setFeatured = (token: string, id: string, featured: boolean) =>
	patchEvent(token, id, featuredPatch(featured));

const featuredPatch = (featured: boolean): Partial<ApiEvent> => ({
	// a null value removes the property
	extendedProperties: { shared: { featured: featured ? 'true' : (null as unknown as string) } }
});

const DRIVE = 'https://www.googleapis.com/drive/v3';
const POSTER_FOLDER = 'Sturge event posters';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';

/**
 * The volunteer's "Sturge event posters" folder in their Drive, made the first
 * time they upload. (With the limited Drive permission the app only sees files
 * and folders it created itself, so this finds the folder it made before.)
 */
async function posterFolderId(token: string) {
	const q = `name = '${POSTER_FOLDER}' and mimeType = '${FOLDER_TYPE}' and trashed = false`;
	const found = await api<{ files: { id: string }[] }>(
		token,
		`${DRIVE}/files?${new URLSearchParams({ q, fields: 'files(id)', pageSize: '1' })}`
	);
	if (found.files[0]) return found.files[0].id;
	const created = await api<{ id: string }>(token, `${DRIVE}/files?fields=id`, {
		method: 'POST',
		body: JSON.stringify({ name: POSTER_FOLDER, mimeType: FOLDER_TYPE })
	});
	return created.id;
}

/** "Christmas Eve Service - 2026-12-24.jpg" (characters Drive dislikes removed) */
const posterName = (file: File, event: { title: string; date: string }) => {
	const ext = file.name.match(/\.[A-Za-z0-9]+$/)?.[0] ?? '';
	const title =
		event.title
			.replace(/[\\/:*?"<>|]+/g, ' ')
			.replace(/\s+/g, ' ')
			.trim() || 'Event';
	return `${title} - ${event.date}${ext.toLowerCase()}`;
};

/**
 * Upload a poster into the volunteer's "Sturge event posters" folder, named
 * after the event and its date, make it viewable by anyone with the link (so
 * the website can show it), and return it as an event attachment.
 */
export async function uploadPoster(
	token: string,
	file: File,
	event: { title: string; date: string }
) {
	const folder = await posterFolderId(token);
	const form = new FormData();
	form.append(
		'metadata',
		new Blob(
			[JSON.stringify({ name: posterName(file, event), mimeType: file.type, parents: [folder] })],
			{ type: 'application/json' }
		)
	);
	form.append('file', file);
	const uploaded = await api<{ id: string; name: string; mimeType: string; webViewLink: string }>(
		token,
		'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink',
		{ method: 'POST', body: form }
	);
	await api(token, `${DRIVE}/files/${uploaded.id}/permissions`, {
		method: 'POST',
		body: JSON.stringify({ role: 'reader', type: 'anyone' })
	});
	return {
		fileId: uploaded.id,
		fileUrl: uploaded.webViewLink,
		title: uploaded.name,
		mimeType: uploaded.mimeType
	};
}

// ---- the admin form's shape, and converting to and from Google's ----

export type EventDraft = {
	title: string;
	date: string; // YYYY-MM-DD
	allDay: boolean;
	startTime: string; // HH:MM, church time
	endTime: string;
	repeatsWeekly: boolean;
	atChurch: boolean;
	location: string;
	description: string;
	featured: boolean;
};

export const emptyDraft = (): EventDraft => ({
	title: '',
	date: '',
	allDay: false,
	startTime: '10:00',
	endTime: '11:00',
	repeatsWeekly: false,
	atChurch: true,
	location: '',
	description: '',
	featured: false
});

const hhmm = new Intl.DateTimeFormat('en-GB', {
	timeZone: TZ,
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});
const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });

/** Plain text for the description box (Google may store simple HTML) */
export function descriptionToText(html: string) {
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
		.trim();
}

export function draftFromEvent(e: ApiEvent, series?: ApiEvent): EventDraft {
	const allDay = !!e.start.date;
	const location = e.location ?? '';
	const atChurch =
		!location || /^\s*(Sturge Presbyterian Church,\s*)?25 S\.? Humboldt/i.test(location);
	return {
		title: e.summary ?? '',
		date: allDay ? e.start.date! : ymd.format(new Date(e.start.dateTime!)),
		allDay,
		startTime: allDay ? '10:00' : hhmm.format(new Date(e.start.dateTime!)),
		endTime: allDay ? '11:00' : hhmm.format(new Date(e.end.dateTime!)),
		repeatsWeekly: !!(series ?? e).recurrence?.some((r) => r.includes('FREQ=WEEKLY')),
		atChurch,
		location: atChurch ? '' : location,
		description: descriptionToText(e.description ?? ''),
		featured: e.extendedProperties?.shared?.featured === 'true'
	};
}

const nextDay = (date: string) => {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + 1);
	return d.toISOString().slice(0, 10);
};

function whenFrom(d: EventDraft): Pick<ApiEvent, 'start' | 'end'> {
	if (d.allDay) return { start: { date: d.date }, end: { date: nextDay(d.date) } };
	return {
		start: { dateTime: `${d.date}T${d.startTime}:00`, timeZone: TZ },
		end: { dateTime: `${d.date}T${d.endTime}:00`, timeZone: TZ }
	};
}

/** A new event from the form */
export function eventFromDraft(d: EventDraft): Partial<ApiEvent> {
	return {
		summary: d.title.trim(),
		description: d.description.trim(),
		location: d.atChurch ? CHURCH_ADDRESS : d.location.trim(),
		...whenFrom(d),
		...(d.repeatsWeekly ? { recurrence: ['RRULE:FREQ=WEEKLY'] } : {}),
		...(d.featured ? { extendedProperties: { shared: { featured: 'true' } } } : {})
	};
}

/**
 * Only what changed, so an edit never disturbs fields the form doesn't show
 * (and a description with formatting stays as it was unless it was edited).
 * `keepDate` leaves the date alone, for editing every date of a repeating event.
 */
export function changesFromDraft(
	before: EventDraft,
	after: EventDraft,
	opts: { keepDate?: string } = {}
): Partial<ApiEvent> {
	const patch: Partial<ApiEvent> = {};
	if (after.title.trim() !== before.title) patch.summary = after.title.trim();
	if (after.description.trim() !== before.description) patch.description = after.description.trim();
	if (after.atChurch !== before.atChurch || after.location.trim() !== before.location)
		patch.location = after.atChurch ? CHURCH_ADDRESS : after.location.trim();
	const timeChanged =
		after.date !== before.date ||
		after.allDay !== before.allDay ||
		(!after.allDay && (after.startTime !== before.startTime || after.endTime !== before.endTime));
	if (timeChanged) Object.assign(patch, whenFrom({ ...after, date: opts.keepDate ?? after.date }));
	if (after.featured !== before.featured) Object.assign(patch, featuredPatch(after.featured));
	return patch;
}
