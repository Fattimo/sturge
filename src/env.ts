import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	GOOGLE_API_KEY: {
		static: true,
		description: 'Google API key used to fetch calendar events and YouTube videos at build time'
	}
});
