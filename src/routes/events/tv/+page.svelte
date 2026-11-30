<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';
	import type { TvEvent } from './+page.server';
	import HeaderLogo from '../../HeaderLogo.svelte';
	import ColorInheritLogo from '../../ColorInheritLogo.svelte';
	import { processLink } from '#lib/utils.ts';
	import { CHURCH_TIME_ZONE as TZ, weekdayOf as weekday } from '#lib/calendar.ts';
	import {
		agendaOf,
		dayLabel as dayLabelAt,
		highlightsOf,
		kicker as kickerAt,
		longDate,
		notOver,
		place,
		posterUrl,
		regularsOf,
		shortTime,
		timeRange
	} from '#lib/agenda.ts';
	import { SERVICE_TIMES } from '../../../constants';

	const { data }: PageProps = $props();

	const SLIDE_MS = 12_000;
	const MAX_SLIDES = 8;

	// Start from the build time so the prerendered HTML and the first client
	// render agree; the real clock takes over once mounted.
	// svelte-ignore state_referenced_locally
	let now = $state(new Date(data.fetchedAt));
	let index = $state(0);
	// Each slide's time is split in two halves for the agenda panel (see shownPage)
	let half = $state(0);
	let browse = $state(0);

	// The board always fills the screen. The cursor and buttons hide when the
	// mouse is idle, and the screen is kept awake.
	let idle = $state(false);
	let board: HTMLElement;

	const kicker = (e: TvEvent) => kickerAt(e, now);
	const dayLabel = (key: string) => dayLabelAt(key, now);

	// ---- what's on screen (shared rules in #lib/agenda.ts) ----
	const upcoming = $derived(notOver(data.events, now));
	const regularInfo = $derived(regularsOf(data.events));
	const regulars = $derived(regularInfo.list);

	// Big cards: featured events, or the next events if nothing is featured
	const slides = $derived(highlightsOf(upcoming, regularInfo.ids, MAX_SLIDES).events);
	const current = $derived(slides.length ? slides[index % slides.length] : null);

	// Five rolling weeks, one page each, grouped by day
	const agenda = $derived(agendaOf(upcoming, regularInfo.ids, now));

	// The agenda shows one page at a time. For the first half of each slide it
	// shows the week of the event on the big card (so its highlighted row is
	// visible); for the second half it steps through the other weeks.
	const currentPage = $derived(
		agenda.findIndex((p) => p.days.some((d) => d.events.some((e) => e.id === current?.id)))
	);
	// The weekly regulars get their own page at the end of the rotation
	const pageCount = $derived(agenda.length + (regulars.length ? 1 : 0));
	const weeklyPage = $derived(regulars.length ? agenda.length : -1);
	const shownPage = $derived.by(() => {
		if (!pageCount) return -1;
		if (half === 0 && currentPage >= 0) return currentPage;
		const others = Array.from({ length: pageCount }, (_, i) => i).filter(
			(i) => i !== currentPage || pageCount === 1
		);
		return others[browse % others.length];
	});

	const clock = $derived(
		new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(
			now
		)
	);
	const clockDate = $derived(
		new Intl.DateTimeFormat('en-US', {
			timeZone: TZ,
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		}).format(now)
	);

	const poster = (id: string) => posterUrl(id, 1600);

	let advance: ReturnType<typeof setInterval> | undefined;
	const startRotation = () => {
		clearInterval(advance);
		advance = setInterval(() => {
			if (half === 0) {
				half = 1;
				browse += 1;
			} else {
				half = 0;
				index += 1;
			}
		}, SLIDE_MS / 2);
	};
	const goTo = (i: number) => {
		index = i;
		half = 0;
		startRotation();
	};

	const REFRESH_MS = 5 * 60_000;
	const RELOAD_AFTER_MS = 20 * 60 * 60_000;
	const mountedAt = Date.now();

	/**
	 * Re-download this page's prerendered data (events/__data.json, rewritten by
	 * every rebuild) and update the slides in place. If the network is down the
	 * board keeps what it has and tries again next time, instead of a reload
	 * leaving the TV stuck on the browser's offline page.
	 */
	async function refreshData() {
		// The same URL SvelteKit's invalidateAll() requests. Fetching it with
		// cache: 'reload' first checks we're online and replaces the browser's
		// cached copy (GitHub Pages allows 10 minutes), so the refresh below
		// sees the latest build. If SvelteKit ever changes this format, the
		// worst case is a 10-minute delay.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a one-off request URL, not state
		const dataUrl = new URL(location.href);
		dataUrl.pathname = `${dataUrl.pathname.replace(/\/$/, '')}/__data.json`;
		dataUrl.searchParams.append('x-sveltekit-invalidated', '01');
		try {
			const probe = await fetch(dataUrl, { cache: 'reload' });
			if (!probe.ok) return;

			// Once a day, overnight, reload fully to pick up changes to the page itself
			if (Date.now() - mountedAt > RELOAD_AFTER_MS && new Date().getHours() === 3) {
				const page = await fetch(location.href, { cache: 'reload' });
				if (page.ok) location.reload();
				return;
			}

			await invalidateAll();
		} catch {
			// offline or mid-deploy: try again on the next tick
		}
	}

	// Browsers only allow fullscreen after a click, so it's a button
	let fullscreen = $state(false);
	function toggleFullscreen() {
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
		else board.requestFullscreen?.().catch(() => {});
	}

	onMount(() => {
		now = new Date();

		const tick = setInterval(() => (now = new Date()), 10_000);
		startRotation();

		const onFullscreenChange = () => (fullscreen = !!document.fullscreenElement);
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'ArrowRight') goTo(index + 1);
			if (e.key === 'ArrowLeft') goTo(index - 1 + slides.length);
		};
		document.addEventListener('fullscreenchange', onFullscreenChange);
		document.addEventListener('keydown', onKey);

		return () => {
			clearInterval(tick);
			clearInterval(advance);
			document.removeEventListener('fullscreenchange', onFullscreenChange);
			document.removeEventListener('keydown', onKey);
		};
	});

	$effect(() => {
		// Hide the cursor and exit button after a few seconds without movement
		let idleTimer: ReturnType<typeof setTimeout>;
		const wake = () => {
			idle = false;
			clearTimeout(idleTimer);
			idleTimer = setTimeout(() => (idle = true), 3000);
		};
		wake();
		document.addEventListener('pointermove', wake);

		// Keep the screen awake where the browser allows it
		let lock: WakeLockSentinel | undefined;
		const requestLock = () =>
			navigator.wakeLock
				?.request('screen')
				.then((l) => (lock = l))
				.catch(() => {});
		requestLock();
		document.addEventListener('visibilitychange', requestLock);

		// Pick up the latest rebuild of the site without reloading the page
		const refresh = setInterval(refreshData, REFRESH_MS);

		return () => {
			idle = false;
			clearTimeout(idleTimer);
			clearInterval(refresh);
			document.removeEventListener('pointermove', wake);
			document.removeEventListener('visibilitychange', requestLock);
			lock?.release();
		};
	});
</script>

<svelte:head>
	<title>Sturge Presbyterian Church - Events TV</title>
	<!-- the lobby display; /events is the page for search results -->
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="board tv-mode" class:idle bind:this={board}>
	<div class="tv">
		<header>
			<div class="logo"><HeaderLogo /></div>
			<div class="header-end">
				<div class="controls">
					<button type="button" class="tv-button" onclick={toggleFullscreen}>
						{fullscreen ? 'Exit full screen' : 'Full screen'}
					</button>
					<a class="tv-button" href={processLink('/events')}>Exit TV mode</a>
				</div>
				<div class="clock">
					<span class="clock-time">{clock}</span>
					<span class="clock-date">{clockDate}</span>
				</div>
			</div>
		</header>

		<main class="stage">
			<div class="bg-flower" aria-hidden="true"><ColorInheritLogo /></div>

			{#each slides as event, i (event.id)}
				<article
					class="slide"
					class:active={current?.id === event.id}
					aria-hidden={current?.id !== event.id}
				>
					<div class="poster">
						{#if event.posterFileId}
							<img src={poster(event.posterFileId)} alt="" referrerpolicy="no-referrer" />
						{:else}
							<div class="poster-placeholder"><ColorInheritLogo /></div>
						{/if}
					</div>
					<div class="details">
						<span class="kicker" data-kicker={kicker(event).toLowerCase().replace(' ', '-')}>
							{kicker(event)}
						</span>
						<h2 class="title">{event.summary}</h2>
						<div class="when">
							<span class="date">{longDate(event)}</span>
							<span class="time">{timeRange(event)}</span>
						</div>
						{#if event.location}
							<div class="where">{place(event.location)}</div>
						{/if}
						{#if event.description}
							<p class="description">{event.description}</p>
						{/if}
					</div>
					<span class="sr-only">Slide {i + 1} of {slides.length}</span>
				</article>
			{:else}
				<div class="empty">
					<h1>connect. grow. worship.</h1>
					<span>together in christ jesus.</span>
				</div>
			{/each}
		</main>

		<aside>
			<div class="agenda-head">
				<h2 class="week-title">coming up</h2>
				{#if pageCount > 1}
					<span class="pager">{shownPage + 1} / {pageCount}</span>
				{/if}
			</div>

			<div class="pages">
				{#each agenda as page, p (page.label)}
					<section class="agenda-page" class:shown={p === shownPage}>
						<h3 class="page-label">{page.label}</h3>
						<ol class="week">
							{#each page.days as day (day.key)}
								<li>
									<span class="day">{dayLabel(day.key)}</span>
									<ul>
										{#each day.events as event (event.id)}
											<li class:current={current?.id === event.id} class:featured={event.featured}>
												<span class="t">{shortTime(event)}</span>
												<!-- every row keeps this slot so names line up, starred or not -->
												<span class="star">
													{#if event.featured}<span aria-label="Featured">★</span>{/if}
												</span>
												<span class="s">{event.summary}</span>
											</li>
										{/each}
									</ul>
								</li>
							{/each}
						</ol>
					</section>
				{:else}
					{#if !regulars.length}
						<p class="quiet">Nothing else on the calendar yet.</p>
					{/if}
				{/each}

				{#if regulars.length}
					<section class="agenda-page weekly-page" class:shown={shownPage === weeklyPage}>
						<h3 class="page-label">Weekly events</h3>
						<ul>
							{#each regulars as event (event.recurringId)}
								<li>
									<span class="t">{weekday(event)} {shortTime(event)}</span>
									<span class="s">{event.summary}</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</div>

			<div class="qr">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG generated at build time from a fixed URL -->
				<div class="qr-code">{@html data.qrSvg}</div>
				<div class="qr-text">
					<span class="qr-label">Scan for our</span>
					<a
						class="qr-url"
						href={processLink('/calendar')}
						target="_blank"
						rel="noopener noreferrer"
					>
						Google Calendar
					</a>
				</div>
			</div>
		</aside>

		<div class="color-splash" aria-hidden="true">
			<div class="yellow"></div>
			<div class="green"></div>
		</div>

		<footer>
			<span>
				<b>Join us Sundays</b> &nbsp;{SERVICE_TIMES.japanese} AM Japanese &bull; {SERVICE_TIMES.english}
				AM English
			</span>
			<div class="footer-end">
				{#if slides.length > 1}
					<div class="dots">
						{#each slides as event, i (event.id)}
							<button
								type="button"
								class="dot"
								class:active={current?.id === event.id}
								aria-label="Show {event.summary}"
								aria-current={current?.id === event.id}
								onclick={() => goTo(i)}
							>
								{#if current?.id === event.id}
									{#key index}<span class="fill" style:animation-duration="{SLIDE_MS}ms"
										></span>{/key}
								{/if}
							</button>
						{/each}
					</div>
				{/if}
				<span class="site">sturge.org</span>
			</div>
		</footer>
	</div>
</section>

<style>
	/*
	 * The board always fills the screen, covering the site header and footer,
	 * and everything inside is sized from the board itself, so the layout holds
	 * on any screen from 720p to 4K. 1em ≈ 1/54 of the screen height, capped by
	 * its width for narrower windows.
	 */
	.board {
		/* the site's radius tokens, in this board's screen-scaled em units */
		--radius-sm: 0.5em;
		--radius-md: 0.75em;
		container-type: size;
		position: fixed;
		inset: 0;
		z-index: 1000;
	}

	/* nothing behind the board should scroll in TV mode */
	:global(html:has(.board.tv-mode)) {
		overflow: hidden;
		/* drop the scrollbar space the site normally reserves */
		scrollbar-gutter: auto;
	}

	.tv {
		--slide-fade: 0.9s;

		height: 100%;
		font-size: min(1.85cqh, 1.04cqw);
		display: grid;
		grid-template-columns: 1fr 30em;
		grid-template-rows: auto 1fr auto auto;
		grid-template-areas:
			'header header'
			'stage  aside'
			'splash splash'
			'footer footer';
		background: var(--cream);
		color: var(--gray);
		overflow: hidden;
	}

	.tv-mode .tv {
		/* tiny slow drift so nothing sits still long enough to burn in */
		animation: drift 20min ease-in-out infinite alternate;
	}

	.tv-mode.idle {
		cursor: none;

		.controls {
			opacity: 0;
			pointer-events: none;
		}
	}

	@keyframes drift {
		to {
			translate: 0.3em 0.2em;
		}
	}

	header {
		grid-area: header;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1.5em 3em 0.5em;
		position: relative;
		z-index: 2;

		.logo :global(svg) {
			height: 3.75em;
			width: auto;
		}
	}

	.header-end {
		display: flex;
		align-items: center;
		gap: 2em;
	}

	/* shown while the mouse moves, hidden when idle */
	.controls {
		display: flex;
		gap: 0.75em;
		transition: opacity 0.4s;
	}

	/* Outlined pill, like the site's buttons */
	.tv-button {
		display: inline-flex;
		align-items: center;
		gap: 0.5em;
		padding: 0.45em 1.1em;
		border: 1px solid currentColor;
		border-radius: var(--radius-pill);
		background: transparent;
		color: var(--deep-purple);
		font: inherit;
		font-size: 1.05em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		text-decoration: none;
		cursor: pointer;
		transition:
			background-color 0.2s,
			opacity 0.4s;

		&:hover,
		&:focus-visible {
			background: color-mix(in oklch, currentColor, transparent 90%);
		}
	}

	.clock {
		display: flex;
		align-items: baseline;
		gap: 0.75em;
		color: var(--deep-purple);

		.clock-time {
			font-size: 2.4em;
			font-weight: 700;
			font-variant-numeric: tabular-nums;
		}
		.clock-date {
			font-size: 1.2em;
			text-transform: uppercase;
			letter-spacing: 0.08em;
			font-weight: 500;
		}
	}

	/* ---- slides ---- */
	.stage {
		grid-area: stage;
		position: relative;
		/* slides stack in one cell and cross-fade */
		display: grid;
		min-height: 0;
		/* keep the decal inside the slide area */
		overflow: clip;
	}

	.bg-flower {
		position: absolute;
		width: 44em;
		right: -16em;
		bottom: -18em;
		color: var(--light-cream);
		pointer-events: none;
	}

	.slide {
		grid-area: 1 / 1;
		min-height: 0;
		padding: 1.5em 3em 2.5em;
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 3em;
		align-items: center;

		opacity: 0;
		translate: 0 0.75em;
		transition:
			opacity var(--slide-fade) ease,
			translate var(--slide-fade) ease;

		&.active {
			opacity: 1;
			translate: none;
		}
	}

	.poster {
		height: 100%;
		max-height: 44em;
		aspect-ratio: 8.5 / 11;
		border-radius: var(--radius-md);
		overflow: hidden;
		box-shadow: 0 1.5em 3em -1em rgb(58 25 70 / 0.35);

		img {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}

	.poster-placeholder {
		width: 100%;
		height: 100%;
		display: grid;
		place-items: center;
		background: var(--deep-purple);
		color: var(--light-cream);

		:global(svg) {
			width: 60%;
		}
	}

	.details {
		position: relative;
		/* lets the title scale to the width of this column */
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		min-width: 0;
	}

	/* Same outlined pill as the site's buttons */
	.kicker {
		border: 0.1em solid currentColor;
		border-radius: var(--radius-pill);
		padding: 0.3em 1.1em;
		font-size: 1.3em;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--deep-purple);

		&[data-kicker='today'] {
			color: white;
			background: var(--pink);
			border-color: var(--pink);
		}
		&[data-kicker='tomorrow'] {
			color: var(--orange);
		}
	}

	.details .title {
		margin: 0.5em 0 0.2em;
		/* room below the last line so the clamp doesn't clip descenders (g, y, p) */
		padding-bottom: 0.15em;
		/* shrink long words to fit narrower windows instead of overflowing */
		font-size: min(4.6em, 14cqi);
		line-height: 1.08;
		letter-spacing: -0.01em;
		text-wrap: balance;
		overflow-wrap: break-word;
		color: var(--deeper-purple);

		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow: hidden;
	}

	.when {
		display: flex;
		flex-direction: column;
		gap: 0.2em;

		.date {
			text-wrap: balance;
			font-size: 1.9em;
			font-weight: 600;
			color: var(--deep-purple);
		}
		.time {
			font-size: 1.9em;
		}
	}

	.where {
		margin-top: 0.9em;
		font-size: 1.4em;
		padding-left: 0.8em;
		border-left: 0.25em solid var(--deep-purple);
	}

	.description {
		margin: 1.4em 0 0;
		font-size: 1.35em;
		line-height: 1.5;
		max-width: 38em;
		white-space: pre-line;
		color: color-mix(in oklch, var(--gray), transparent 15%);

		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 5;
		line-clamp: 5;
		overflow: hidden;
	}

	.empty {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		text-align: center;
		color: var(--deep-purple);

		h1 {
			font-size: 4.5em;
			margin: 0;
		}
		span {
			font-size: 1.6em;
			text-transform: uppercase;
			letter-spacing: 0.1em;
		}
	}

	/* ---- coming up ---- */
	aside {
		grid-area: aside;
		background: var(--deeper-purple);
		color: white;
		padding: 2.25em 2.25em 2em;
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-top-left-radius: var(--radius-md);
		/* pages through the weeks instead of scrolling */
		overflow: hidden;
	}

	.agenda-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		margin-bottom: 0.6em;

		.week-title {
			margin: 0;
			font-size: 2.2em;
			text-transform: lowercase;
		}

		.pager {
			font-size: 1.05em;
			font-weight: 300;
			font-variant-numeric: tabular-nums;
			color: var(--khaki);
		}
	}

	/* Week labels and the "Every week" heading */
	.page-label {
		margin: 0 0 0.6em;
		font-size: 1.15em;
		font-weight: 700;
		color: var(--sand);
	}

	/*
	 * One week shows at a time, cross-fading between pages. Long weeks are cut
	 * off at the bottom; clipping only top and bottom (not hidden) leaves the
	 * row highlight free to reach past the text at the sides.
	 */
	.pages {
		flex: 1;
		min-height: 0;
		display: grid;
		overflow-x: visible;
		overflow-y: clip;

		.agenda-page {
			grid-area: 1 / 1;
			min-height: 0;
			overflow-x: visible;
			overflow-y: clip;
			opacity: 0;
			transition: opacity 0.35s ease;

			/* fade the old week out before the new one fades in */
			&.shown {
				opacity: 1;
				transition-delay: 0.35s;
			}
		}
	}

	.week {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 1em;

		.day {
			display: block;
			font-size: 1em;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.12em;
			color: var(--khaki);
			margin-bottom: 0.35em;
		}
	}

	.week ul,
	.weekly-page ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.3em;
	}

	.week ul li,
	.weekly-page li {
		display: grid;
		grid-template-columns: 5.8em minmax(0, 1fr);
		align-items: baseline;
		gap: 0.5em;
		font-size: 1.2em;
		padding: 0.15em 0.5em;
		margin-inline: -0.5em;
		border-radius: var(--radius-sm);
		transition: background-color 0.6s ease;

		&.current {
			background: color-mix(in oklch, white, transparent 85%);
		}

		.t {
			font-weight: 300;
			font-variant-numeric: tabular-nums;
			white-space: nowrap;
		}
		.s {
			font-weight: 500;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}

	/* Featured events stand out in the list: sand star, bolder name */
	.week li.featured .s {
		font-weight: 700;
	}
	/* agenda rows: time, a slot for the featured star, then the name */
	.week ul li {
		grid-template-columns: 5.8em 1em minmax(0, 1fr);
		gap: 0.25em;
	}
	.star {
		color: var(--sand);
		text-align: center;
	}

	/* "Weekly events" page: day and time, then the name */
	.weekly-page li {
		grid-template-columns: 7em minmax(0, 1fr);
	}

	.quiet {
		font-size: 1.25em;
		font-weight: 300;
		margin: 0;
	}

	.qr {
		margin-top: 1em;
		display: flex;
		align-items: center;
		gap: 1.1em;
		background: var(--light-cream);
		color: var(--deeper-purple);
		border-radius: var(--radius-md);
		padding: 0.7em;

		.qr-code {
			width: 5.25em;
			flex-shrink: 0;

			:global(svg) {
				display: block;
				width: 100%;
				height: auto;
			}
		}

		.qr-label {
			display: block;
			font-size: 1em;
			text-transform: uppercase;
			letter-spacing: 0.1em;
			font-weight: 500;
		}
		.qr-url {
			display: block;
			color: inherit;
			font-size: 1.45em;
			font-weight: 700;
			/* underline appears on hover or keyboard focus */
			text-decoration: underline 0.08em transparent;
			text-underline-offset: 0.18em;
			transition: text-decoration-color 0.2s ease;

			&:hover,
			&:focus-visible {
				text-decoration-color: currentColor;
			}
		}
	}

	/* ---- the site's sand + green stripes and purple bar ---- */
	.color-splash {
		grid-area: splash;

		.yellow {
			height: 0.6em;
			background: color-mix(in oklch, var(--sand), transparent 10%);
		}
		.green {
			height: 1.1em;
			background: color-mix(in oklch, var(--green), transparent 10%);
		}
	}

	footer {
		grid-area: footer;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1em 3em;
		background: var(--deep-purple);
		color: white;
		font-size: 1.3em;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	.footer-end {
		display: flex;
		align-items: center;
		gap: 2em;
	}

	.site {
		font-weight: 700;
		text-transform: none;
		letter-spacing: 0.02em;
	}

	.dots {
		display: flex;
		gap: 0.5em;
	}

	.dot {
		width: 0.6em;
		height: 0.6em;
		padding: 0;
		border: none;
		cursor: pointer;
		border-radius: var(--radius-pill);
		background: color-mix(in oklch, white, transparent 60%);
		overflow: hidden;
		transition: width 0.4s ease;

		&.active {
			width: 2.5em;
		}

		.fill {
			display: block;
			height: 100%;
			background: white;
			animation: fill linear both;
		}
	}

	@keyframes fill {
		from {
			width: 0;
		}
		to {
			width: 100%;
		}
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	@media (prefers-reduced-motion: reduce) {
		.tv {
			animation: none;
		}
		.slide {
			translate: none;
		}
	}
</style>
