import { dev } from '$app/env';
import { GOOGLE_API_KEY } from '$app/env/private';
import { findRegularIds } from '#lib/calendar.ts';
import { fetchChurchEvents } from '#lib/calendar.server.ts';
import { STURGE_CHANNEL_ID } from '../constants';

// In dev, `load` runs on every page load and hot reload. Cache successful
// responses on globalThis so they survive Vite reloading this module and
// don't spend the API key's daily quota.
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
			hasFeatured: false,
			firstVideo: null
		};
	}
}

async function fetchHomeData() {
	// Events for the banner and the "featured events" cards: featured events
	// from the church calendar, or if none are featured, the next one-off
	// events (skipping weekly regulars like Sunday services).
	const upcoming = await fetchChurchEvents({ days: 90 });
	const regularIds = findRegularIds(upcoming);
	const featured = upcoming.filter((e) => e.featured);
	const hasFeatured = featured.length > 0;
	const picked = (
		featured.length
			? featured
			: upcoming.filter((e) => !e.recurringId || !regularIds.has(e.recurringId))
	).slice(0, 3);

	const events: GcalEvent[] = picked.map((e) => ({
		summary: e.summary,
		start: e.start,
		end: e.end,
		description: e.descriptionHtml,
		location: e.location,
		attachments: e.posterFileId ? [{ fileId: e.posterFileId }] : []
	}));

	// youtube: the newest finished video in the channel's uploads playlist (a
	// channel's uploads playlist ID is its channel ID with "UC" swapped for "UU").
	// The playlist also lists scheduled livestreams that haven't aired, so look
	// up the latest few and skip any that are upcoming or live. Two requests at
	// 1 quota unit each, where a search costs 100.
	try {
		const playlist = await fetchJson(
			`https://www.googleapis.com/youtube/v3/playlistItems?` +
				new URLSearchParams({
					key: GOOGLE_API_KEY,
					playlistId: STURGE_CHANNEL_ID.replace(/^UC/, 'UU'),
					part: 'snippet',
					maxResults: '5'
				})
		);
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Google's response shape
		const ids: string[] = (playlist.items ?? []).map((i: any) => i.snippet.resourceId.videoId);
		if (!ids.length) return { events, hasFeatured, firstVideo: null };

		const videos = await fetchJson(
			`https://www.googleapis.com/youtube/v3/videos?` +
				new URLSearchParams({ key: GOOGLE_API_KEY, id: ids.join(','), part: 'snippet' })
		);
		// videos.list doesn't promise to keep the requested order, so walk the playlist order
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Google's response shape
		const byId = new Map<string, any>((videos.items ?? []).map((v: any) => [v.id, v]));
		const latest = ids
			.map((id) => byId.get(id))
			.find((v) => v?.snippet.liveBroadcastContent === 'none');
		if (!latest) return { events, hasFeatured, firstVideo: null };

		return {
			events,
			hasFeatured,
			firstVideo: {
				id: latest.id as string,
				title: latest.snippet.title as string
			}
		};
	} catch (error) {
		console.error('Error fetching latest sermon:', error);
		return { events, hasFeatured, firstVideo: null };
	}
}

async function fetchJson(url: string) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`Request failed: ${response.status}`);
	return response.json();
}
