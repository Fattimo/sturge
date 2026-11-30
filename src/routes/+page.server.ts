import { dev } from '$app/env';
import { GOOGLE_API_KEY } from '$app/env/private';
import { FEATURED_CALENDAR_ID, STURGE_CHANNEL_ID } from '../constants';

// In dev, `load` runs on every page load and hot reload, and each YouTube
// search costs 100 of the API key's 10,000 daily quota units. Cache successful
// responses on globalThis so they survive Vite reloading this module.
const DEV_CACHE_TTL_MS = 15 * 60 * 1000;
type HomeData = Awaited<ReturnType<typeof fetchHomeData>>;
const devCache = globalThis as typeof globalThis & {
	__sturgeHomeData?: { data: HomeData; fetchedAt: number };
};

export type GcalEvent = {
	summary: string;
	start: string;
	end: string;
	description: string;
	location: string;
	attachments: {
		fileId: string;
	}[];
};

export async function load() {
	try {
		if (!dev) return await fetchHomeData();

		const cached = devCache.__sturgeHomeData;
		if (cached && Date.now() - cached.fetchedAt < DEV_CACHE_TTL_MS) return cached.data;

		const data = await fetchHomeData();
		devCache.__sturgeHomeData = { data, fetchedAt: Date.now() };
		return data;
	} catch (error) {
		console.error('Error fetching calendar events:', error);
		return {
			events: [] as GcalEvent[],
			firstVideo: null
		};
	}
}

async function fetchHomeData() {
	//gcal
	const gcalResponse = await fetch(
		`https://www.googleapis.com/calendar/v3/calendars/${FEATURED_CALENDAR_ID}/events?` +
			new URLSearchParams({
				key: GOOGLE_API_KEY,
				timeMin: new Date().toISOString(),
				maxResults: `${3}`,
				singleEvents: 'true',
				orderBy: 'startTime'
			})
	);

	if (!gcalResponse.ok) {
		throw new Error('Failed to fetch events');
	}

	const gcalData = await gcalResponse.json();

	const events: GcalEvent[] = (gcalData.items || []).map(
		(
			// trust google lol
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			event: any
		) => ({
			summary: event.summary,
			start: event.start?.dateTime || event.start?.date,
			end: event.end?.dateTime || event.end?.date,
			description: event.description,
			location: event.location,
			attachments: event.attachments || []
		})
	);

	// youtube
	const youtubeResponse = await fetch(
		`https://www.googleapis.com/youtube/v3/search?` +
			`key=${GOOGLE_API_KEY}&channelId=${STURGE_CHANNEL_ID}&part=snippet,id&order=date&maxResults=1`
	);
	if (!youtubeResponse.ok) {
		return {
			events,
			firstVideo: null
		};
	}
	const youtubeData = await youtubeResponse.json();
	const firstVideo = youtubeData.items[0];

	return {
		events,
		firstVideo: {
			id: firstVideo.id.videoId as string,
			description: firstVideo.snippet.description as string
		}
	};
}
