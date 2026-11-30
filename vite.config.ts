import { paraglideVitePlugin } from '@inlang/paraglide-js';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const BASE_PATH: '' | `/${string}` =
	process.argv.includes('dev') || !process.env.REPO_NAME ? '' : `/${process.env.REPO_NAME}`;

export default defineConfig({
	plugins: [
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter(),
			paths: {
				base: BASE_PATH
			}
		}),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			strategy: ['url', 'cookie', 'baseLocale'],
			urlPatterns: [
				{
					pattern: `${BASE_PATH}/:path(.*)?`,
					localized: [
						['jp', `${BASE_PATH}/jp/:path(.*)?`],
						['en', `${BASE_PATH}/:path(.*)?`]
					]
				},
				{
					pattern: '/:path(.*)?',
					localized: [
						['jp', '/jp/:path(.*)?'],
						['en', '/:path(.*)?']
					]
				}
			]
		})
	]
});
