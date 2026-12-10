import { NEWSLETTER_FEED } from '../../constants';

export type Newsletter = {
	title: string;
	/** ISO date it was sent */
	sentAt: string;
	/** The issue's public page on Mailchimp */
	link: string;
	/** The full email, as Mailchimp sent it */
	html: string;
};

/*
 * The newest issue from Mailchimp's public archive feed. Read at build time,
 * and the site rebuilds hourly, so a new issue shows up within the hour of
 * sending. No Mailchimp login or key is involved.
 */
export async function load() {
	try {
		const response = await fetch(NEWSLETTER_FEED);
		if (!response.ok) throw new Error(`Newsletter feed returned ${response.status}`);
		return { latest: latestIssue(await response.text()) };
	} catch (error) {
		console.error('Error fetching the newsletter:', error);
		return { latest: null as Newsletter | null };
	}
}

/** The feed is simple RSS; the first <item> is the newest issue */
function latestIssue(xml: string): Newsletter | null {
	const item = xml.match(/<item>([\s\S]*?)<\/item>/)?.[1];
	if (!item) return null;
	const field = (tag: string) => {
		const raw = item.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '';
		return raw.replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1').trim();
	};
	const html = field('content:encoded') || field('description');
	const sent = new Date(field('pubDate'));
	if (!html) return null;
	return {
		title: field('title'),
		sentAt: Number.isNaN(sent.getTime()) ? '' : sent.toISOString(),
		link: field('link').replace(/&amp;/g, '&'),
		html
	};
}
