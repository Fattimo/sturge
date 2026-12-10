<script lang="ts">
	import { page } from '$app/state';
	import { processLink } from '#lib/utils.ts';
	import { GIVE_LINK } from '../constants';
	import HeaderLogo from './HeaderLogo.svelte';
	import PillButton from './PillButton.svelte';

	const PHASE_2 = false;
</script>

<header>
	<nav>
		<ul>
			<li aria-current={page.url.pathname === '/' ? 'page' : undefined}>
				<a href={processLink('/')}><HeaderLogo /></a>
			</li>
			{#if PHASE_2}
				<li aria-current={page.url.pathname === '/' ? 'page' : undefined}>
					<a href={processLink('/')}>Worship</a>
				</li>
				<li aria-current={page.url.pathname === '/about' ? 'page' : undefined}>
					<a href={processLink('/about')}>Ministries</a>
				</li>
				<li aria-current={page.url.pathname.startsWith('/paraglide') ? 'page' : undefined}>
					<a href={processLink('/paraglide')}>About</a>
				</li>
				<li aria-current={page.url.pathname.startsWith('/counter') ? 'page' : undefined}>
					<a href={processLink('/counter')}>Contact Us</a>
				</li>
				<li>
					<a href={processLink(page.url.pathname, { locale: 'en' })} data-sveltekit-reload>
						English
					</a>
				</li>
				<li>
					<a href={processLink(page.url.pathname, { locale: 'jp' })} data-sveltekit-reload>
						Japanese
					</a>
				</li>
			{/if}
			<li class="events-link">
				<PillButton size="responsive" href={processLink('/events')}>Events</PillButton>
			</li>
			<li class="newsletter-link">
				<PillButton size="responsive" href={processLink('/newsletter')}>Newsletter</PillButton>
			</li>
			<li class="give">
				<PillButton size="responsive" href={GIVE_LINK}>Give</PillButton>
			</li>
		</ul>
	</nav>
</header>

<style>
	header {
		height: 68px;
		position: sticky;
		top: 0;
		z-index: 100;
	}

	/*
	 * Soft cream fade behind the header once the page scrolls, so the logo and
	 * buttons stay legible over content. Driven by a scroll timeline (no JS):
	 * it fades in over the first 80px of scrolling.
	 */
	@supports (animation-timeline: scroll()) {
		header::before {
			content: '';
			position: absolute;
			inset: 0 0 -3rem;
			z-index: -1;
			pointer-events: none;

			/* One mask fades both the tint and the blur together, so there's a single
			   soft edge rather than the tint and blur ending at different points */
			background: color-mix(in oklch, var(--cream) 80%, transparent);
			backdrop-filter: blur(3px);
			-webkit-backdrop-filter: blur(3px);
			mask-image: linear-gradient(
				to bottom,
				black 35%,
				rgb(0 0 0 / 0.75) 55%,
				rgb(0 0 0 / 0.35) 75%,
				transparent
			);

			opacity: 0;
			animation: header-fade-in linear both;
			animation-timeline: scroll(root);
			animation-range: 0 80px;
		}
	}

	@keyframes header-fade-in {
		to {
			opacity: 1;
		}
	}

	nav {
		display: contents;
	}

	ul {
		--margin-x: 1rem;

		@media (min-width: 700px) {
			--margin-x: 2rem;
		}

		padding: 0;
		margin: 0 var(--margin-x);

		height: 100%;
		width: calc(100% - 2 * var(--margin-x));

		display: flex;
		align-items: center;
		list-style: none;
		background-size: contain;

		> li:first-child {
			margin-right: auto;
		}

		> li:nth-child(2) {
			color: var(--sand);
			/* color: var(--deep-purple); */
		}
		> li:nth-child(3) {
			color: var(--moss);
		}
		> li:nth-child(4) {
			color: var(--slate-blue);
		}
		> li:nth-child(5) {
			color: var(--pink);
		}
		> li:nth-child(6) {
			color: var(--orange);
		}
		> li:nth-child(7) {
			color: var(--brown);
		}
		> li:nth-child(8) {
			color: var(--sand);
		}

		/* keep Give sand-colored wherever it lands in the list */
		> li.give {
			color: var(--sand);
		}

		> li.events-link,
		> li.newsletter-link {
			color: var(--deep-purple);
			margin-right: 0.5rem;
		}

		/* its own color from the site palette, so the three pills read apart */
		> li.newsletter-link {
			color: var(--slate-blue);
		}
	}

	/* Small phones: a smaller logo and tighter pills, so logo + three pills fit in 320px */
	@media (max-width: 400px) {
		ul {
			--margin-x: 0.75rem;
		}

		ul > li.events-link,
		ul > li.newsletter-link {
			margin-right: 0.3rem;
		}

		ul > li:first-child :global(svg) {
			height: 28px;
			width: auto;
		}
	}

	li {
		position: relative;
		height: 100%;
		display: flex;
		justify-content: center;
		align-items: center;
	}

	nav a {
		display: flex;
		height: 100%;
		align-items: center;
		padding: 0 0.5rem;
		color: var(--color-text);
		font-weight: 700;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		text-decoration: none;
		transition: color 0.2s linear;
	}

	a:hover {
		color: cornflowerblue;
	}
</style>
