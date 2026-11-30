import type { Handle } from '@sveltejs/kit/hooks';
import { paraglideMiddleware } from '#lib/paraglide/server.js';

// `event.request` is read-only in SvelteKit 3. Locale-prefixed URLs are
// mapped to their routes by the `reroute` hook in `hooks.ts`, so the
// de-localized request from Paraglide isn't needed here.
const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ locale }) =>
		resolve(event, {
			transformPageChunk: ({ html }) => html.replace('%paraglide.lang%', locale)
		})
	);

export const handle: Handle = handleParaglide;
