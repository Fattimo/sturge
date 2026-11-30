<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { PageProps } from './$types';
	import type { CalendarEvent } from '#lib/calendar.ts';
	import { weekdaysOf } from '#lib/calendar.ts';
	import {
		agendaOf,
		atChurch,
		dayLabel,
		highlightsOf,
		kicker,
		longDate,
		notOver,
		place,
		posterUrl,
		regularsOf,
		shortTime,
		timeRange
	} from '#lib/agenda.ts';
	import { processLink } from '#lib/utils.ts';
	import { rememberedAccount } from '#lib/google-auth.ts';
	import type { GcalEvent } from '../+page.server';
	import ColorInheritLogo from '../ColorInheritLogo.svelte';
	import Dialog from '../Dialog.svelte';
	import EventDialogContent from '../EventDialogContent.svelte';
	import PillButton from '../PillButton.svelte';
	import { ALL_CALENDAR_LINK } from '../../constants';

	const { data }: PageProps = $props();

	// Start from the build time so the prerendered HTML and the first render in
	// the browser agree, then switch to the real time
	// svelte-ignore state_referenced_locally
	let now = $state(new Date(data.fetchedAt));
	// Editors who have signed in to the admin page on this browser get links to it.
	// Checked after the page loads, so the published page (and visitors) never show them.
	let isEditor = $state(false);

	onMount(() => {
		now = new Date();
		isEditor = !!rememberedAccount();
	});

	// Same rules as the TV board (#lib/agenda.ts)
	const upcoming = $derived(notOver(data.events, now));
	const regularInfo = $derived(regularsOf(data.events));
	const highlights = $derived(highlightsOf(upcoming, regularInfo.ids, 8));
	const agenda = $derived(agendaOf(upcoming, regularInfo.ids, now));

	// ---- event details pop-up (the same one the homepage uses) ----
	let dialogRef: Dialog;
	let selected = $state<CalendarEvent | null>(null);
	const toDialogEvent = (e: CalendarEvent): GcalEvent => ({
		summary: e.summary,
		start: e.start,
		end: e.end,
		description: e.descriptionHtml,
		location: e.location,
		attachments: e.posterFileId ? [{ fileId: e.posterFileId }] : []
	});
	function openEvent(e: CalendarEvent) {
		selected = e;
		dialogRef.open();
	}

	// Posters that fail to load show the flower placeholder instead of a black box
	const brokenPosters = new SvelteSet<string>();

	// Arrow buttons for the featured row on wider screens (phones swipe)
	let row = $state<HTMLElement>();
	const scrollRow = (direction: 1 | -1) =>
		row?.scrollBy({ left: direction * (row?.clientWidth ?? 0) * 0.8, behavior: 'smooth' });
</script>

<svelte:head>
	<title>Sturge Presbyterian Church - Events</title>
	<meta
		name="description"
		content="Upcoming events, weekly gatherings and Sunday worship at Sturge Presbyterian Church in San Mateo."
	/>
</svelte:head>

<section class="hero">
	<div class="hero-inner">
		<div class="hero-top">
			<h1>upcoming events</h1>
			<div class="hero-actions">
				{#if isEditor}
					<PillButton href={processLink('/events/admin')}>Admin</PillButton>
				{/if}
				<PillButton href={ALL_CALENDAR_LINK}>Full calendar</PillButton>
			</div>
		</div>
		<div class="hero-head">
			<h2>{highlights.featured ? 'featured' : 'coming up next'}</h2>
			<div class="arrows">
				<button type="button" aria-label="Previous events" onclick={() => scrollRow(-1)}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" /></svg>
				</button>
				<button type="button" aria-label="More events" onclick={() => scrollRow(1)}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" /></svg>
				</button>
			</div>
		</div>
	</div>

	{#if highlights.events.length}
		<!-- swipe on phones; CSS scroll snapping, nothing moves on its own -->
		<ul class="featured-row" bind:this={row}>
			{#each highlights.events as event (event.id)}
				<li>
					<button type="button" class="feature-card" onclick={() => openEvent(event)}>
						{#if event.posterFileId && !brokenPosters.has(event.posterFileId)}
							<div class="media">
								<img
									src={posterUrl(event.posterFileId)}
									alt=""
									referrerpolicy="no-referrer"
									onerror={() => brokenPosters.add(event.posterFileId!)}
								/>
							</div>
						{:else}
							<div class="media placeholder"><ColorInheritLogo /></div>
						{/if}
						<div class="card-body">
							<span class="kicker" data-kicker={kicker(event, now).toLowerCase().replace(' ', '-')}>
								{kicker(event, now)}
							</span>
							<h3>{event.summary}</h3>
							<span class="card-date">{longDate(event)}</span>
							<span class="card-time">{timeRange(event)}</span>
							{#if event.location}
								<span class="card-where">{place(event.location)}</span>
							{/if}
						</div>
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="hero-empty">Nothing on the calendar yet. Check back soon!</p>
	{/if}
</section>

<div class="color-splash" aria-hidden="true">
	<div class="yellow"></div>
	<div class="green"></div>
</div>

<div class="lists">
	<section class="agenda" aria-labelledby="agenda-title">
		<h2 id="agenda-title">this week &amp; beyond</h2>

		{#each agenda as week (week.label)}
			<section class="week">
				<h3 class="week-label">{week.label}</h3>
				{#each week.days as day (day.key)}
					<h4 class="day">{dayLabel(day.key, now)}</h4>
					<ul class="rows">
						{#each day.events as event (event.id)}
							<li>
								<button
									type="button"
									class="row"
									class:featured={event.featured}
									onclick={() => openEvent(event)}
								>
									<span class="t">{shortTime(event)}</span>
									<span class="star" aria-hidden={!event.featured}>
										{#if event.featured}<span aria-label="Featured">★</span>{/if}
									</span>
									<span class="name">
										{event.summary}
										<!-- most events are at the church; only say where when it's elsewhere -->
										{#if event.location && !atChurch(event.location)}<small>
												{place(event.location)}
											</small>{/if}
									</span>
									<span class="chevron" aria-hidden="true">›</span>
								</button>
							</li>
						{/each}
					</ul>
				{/each}
			</section>
		{:else}
			<p class="quiet">Nothing else on the calendar for the next few weeks.</p>
		{/each}

		<a class="cal-link" href={processLink('/calendar')} target="_blank" rel="noopener noreferrer">
			See everything on our Google Calendar <span aria-hidden="true">→</span>
		</a>
	</section>

	{#if regularInfo.list.length}
		<section class="weekly" aria-labelledby="weekly-title">
			<h2 id="weekly-title">every week</h2>
			<ul class="weekly-list">
				{#each regularInfo.list as event (event.recurringId)}
					<li>
						<button type="button" class="weekly-card" onclick={() => openEvent(event)}>
							<span class="weekly-when">
								{weekdaysOf(event)} · {shortTime(event)}
							</span>
							<span class="weekly-name">{event.summary}</span>
							{#if event.location}
								<span class="weekly-where">{place(event.location)}</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<p class="tv-link">
	Showing events on a TV in the church? <a href={processLink('/events/tv')}>Open TV mode</a>
	{#if isEditor}
		<span aria-hidden="true">·</span>
		<a href={processLink('/events/admin')}>Admin center</a>
	{/if}
</p>

<Dialog bind:this={dialogRef}>
	{#if selected}
		{#key selected.id}
			<EventDialogContent event={toDialogEvent(selected)} />
		{/key}
	{/if}
</Dialog>

<style>
	/* Phone-first: everything below is the phone layout; wider screens add to it */

	/* ---- featured hero ---- */
	.hero {
		background: var(--deeper-purple);
		color: white;
		padding: 2rem 0 1.75rem;

		@media (min-width: 700px) {
			padding: 3rem 0 2.5rem;
		}
	}

	.hero-inner {
		max-width: 1000px;
		margin: 0 auto;
		padding: 0 1rem;
		box-sizing: content-box;

		@media (min-width: 700px) {
			padding: 0 2rem;
		}

		h1 {
			margin: 0;
			font-size: 2.25rem;
			line-height: 1.1;
			text-transform: lowercase;

			@media (min-width: 700px) {
				font-size: 3rem;
			}
		}
	}

	/* title with the calendar link; the link drops below the title on narrow phones */
	.hero-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		color: white;
	}

	.hero-actions {
		display: flex;
		gap: 0.5rem;
	}

	.hero-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		/* 0.5rem less below, matching the row's new top padding */
		margin: 0.75rem 0 0.5rem;

		h2 {
			margin: 0;
			font-size: 1rem;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.12em;
			color: var(--khaki);
		}
	}

	/* Arrows only when there are more featured events than fit (4+, wide screens) */
	.arrows {
		display: none;
		gap: 0.5rem;

		button {
			width: 2.75rem;
			height: 2.75rem;
			border-radius: 50%;
			border: 1px solid currentColor;
			background: transparent;
			color: white;
			padding: 0;
			display: grid;
			place-items: center;
			cursor: pointer;

			svg {
				width: 1.25rem;
				height: 1.25rem;
				fill: none;
				stroke: currentColor;
				stroke-width: 2.25;
				stroke-linecap: round;
				stroke-linejoin: round;
			}

			&:hover,
			&:focus-visible {
				background: color-mix(in oklch, white, transparent 85%);
			}
		}
	}

	@media (min-width: 700px) {
		.hero:has(.featured-row > li:nth-child(4)) .arrows {
			display: flex;
		}
	}

	.featured-row {
		list-style: none;
		margin: 0 auto;
		/* room above and below inside the scroll area, so a card lifting on hover
		   (and its focus ring) isn't clipped */
		padding: 0.5rem 1rem 0.75rem;
		display: grid;
		grid-auto-flow: column;
		/* the next card peeks in from the right, so it's clear you can swipe */
		grid-auto-columns: min(82%, 21rem);
		gap: 1rem;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scroll-padding-inline: 1rem;
		scrollbar-width: none;

		&::-webkit-scrollbar {
			display: none;
		}

		> li {
			display: flex;
			scroll-snap-align: start;
		}

		/* a single event gets the full width */
		&:has(> li:only-child) {
			grid-auto-columns: 100%;
		}

		@media (min-width: 700px) {
			max-width: 1000px;
			box-sizing: content-box;
			padding-inline: 2rem;
			scroll-padding-inline: 2rem;
			gap: 1.5rem;
			/* three across; two side by side when there are only two */
			grid-auto-columns: calc((100% - 3rem) / 3);

			&:has(> li:nth-child(2):last-child) {
				grid-auto-columns: calc((100% - 1.5rem) / 2);
			}
		}
	}

	.feature-card {
		display: flex;
		flex-direction: column;
		width: 100%;
		padding: 0;
		border: none;
		border-radius: var(--radius-md);
		overflow: hidden;
		/* no background of its own: a cream layer under the poster would show
		   as a light fringe on the anti-aliased corners. The text area has it. */
		background: transparent;
		color: var(--gray);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition: transform 0.2s ease;

		&:hover {
			transform: translateY(-2px);
		}

		&:focus-visible {
			outline: 3px solid var(--sand);
			outline-offset: 3px;
		}
	}

	/* Every card's picture area is poster-shaped (letter size, 8.5 × 11), so cards
	   line up whether or not they have a poster */
	.media {
		aspect-ratio: 8.5 / 11;
		background: var(--deep-purple);

		img {
			width: 100%;
			height: 100%;
			object-fit: cover;
			object-position: top;
		}

		&.placeholder {
			display: grid;
			place-items: center;
			background: var(--deep-purple);
			color: var(--light-cream);

			:global(svg) {
				width: 30%;
			}
		}
	}

	/* One featured event on a wide screen: poster beside the details */
	@media (min-width: 700px) {
		.featured-row > li:only-child .feature-card {
			flex-direction: row;

			.media {
				width: 40%;
				flex-shrink: 0;
				aspect-ratio: auto;
				min-height: 18rem;
			}

			.card-body {
				justify-content: center;
				padding: 2rem 2.5rem;
			}

			h3 {
				font-size: 2.25rem;
			}
		}
	}

	.card-body {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.15rem;
		padding: 1rem 1.25rem 1.25rem;
		flex: 1;
		background: var(--light-cream);

		h3 {
			margin: 0.6rem 0 0.35rem;
			font-size: 1.4rem;
			line-height: 1.15;
			color: var(--deeper-purple);
			text-wrap: balance;
		}
	}

	/* Same outlined pill as the site's buttons; "Today" is filled */
	.kicker {
		border: 1px solid currentColor;
		border-radius: var(--radius-pill);
		padding: 0.15rem 0.7rem;
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.1em;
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

	.card-date {
		font-weight: 600;
		color: var(--deep-purple);
	}

	.card-where {
		margin-top: 0.35rem;
		padding-left: 0.6rem;
		border-left: 3px solid var(--deep-purple);
		font-size: 0.9rem;
	}

	.hero-empty {
		max-width: 1000px;
		margin: 0 auto;
		padding: 0 1rem;
	}

	/*
	 * Elsewhere the header's soft fade reaches 3rem below it and blurs what's
	 * underneath. Here the week labels stick flush under the header, so the
	 * fade stops at the header's edge to keep them sharp.
	 */
	:global(html:has(.lists) header::before) {
		inset: 0;
	}

	/* the site's sand + green stripes */
	.color-splash {
		.yellow {
			height: 10px;
			background: color-mix(in oklch, var(--sand), transparent 10%);
		}
		.green {
			height: 20px;
			background: color-mix(in oklch, var(--green), transparent 10%);
		}
	}

	/* ---- lists: stacked on phones, side by side on wide screens ---- */
	.lists {
		max-width: 1000px;
		margin: 0 auto;
		padding: 2rem 1rem 1rem;
		box-sizing: content-box;
		display: grid;
		gap: 3rem;

		@media (min-width: 700px) {
			padding: 3rem 2rem 1rem;
		}

		@media (min-width: 900px) {
			grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
			align-items: start;
		}

		h2 {
			margin: 0 0 1rem;
			font-size: 1.75rem;
			text-transform: lowercase;
			color: var(--deep-purple);
		}
	}

	/* Week names stay in view while scrolling through that week (below the site header) */
	/*
	 * Week names stick right under the site header while you scroll through
	 * that week, level with "every week" beside them. Once a label is stuck, a cream band behind the header
	 * covers the strip above it so rows don't show through. "Stuck" is detected
	 * without JS: each week has a view timeline, and the band fades in when the
	 * week's top scrolls past that line.
	 */
	.week {
		--stick-top: 68px;
		view-timeline: --week block;
		view-timeline-inset: var(--stick-top) 0;
	}
	.week + .week {
		margin-top: 1.75rem;
	}

	.week-label {
		position: sticky;
		top: var(--stick-top);
		/* below the site header (z-index 100), above the rows */
		z-index: 2;
		margin: 0;
		padding: 0.5rem 0;
		background: var(--cream);
		/* widen the cream past the sides to cover the rows' hover tint */
		box-shadow:
			-0.75rem 0 0 var(--cream),
			0.75rem 0 0 var(--cream);
		font-size: 1.15rem;
		color: var(--deeper-purple);
		border-bottom: 2px solid var(--deep-purple);

		&::before,
		&::after {
			content: '';
			position: absolute;
			left: -0.75rem;
			right: -0.75rem;
			pointer-events: none;
		}

		/* the band above: hidden until the label is stuck */
		&::before {
			bottom: 100%;
			height: var(--stick-top);
			background: var(--cream);
			opacity: 0;
		}

		/* a short fade below so rows slide under softly */
		&::after {
			top: calc(100% + 2px);
			height: 0.75rem;
			background: linear-gradient(var(--cream), transparent);
		}
	}

	/*
	 * The cover only shows on a label that's stuck (each week's own timeline),
	 * and fades in quickly as the section scrolls: clear until "this week &
	 * beyond" has mostly gone under the header, fully in 80px later.
	 */
	@supports (animation-timeline: view()) {
		.agenda {
			view-timeline: --agenda block;
			view-timeline-inset: 68px 0;
		}
		.week-label::before {
			animation:
				show-when-stuck linear both,
				fade-in-cover linear both;
			animation-timeline: --week, --agenda;
			animation-range:
				exit-crossing 0% exit-crossing 100%,
				exit-crossing 20px exit-crossing 100px;
		}
	}

	@keyframes show-when-stuck {
		0% {
			visibility: hidden;
		}
		0.5%,
		100% {
			visibility: visible;
		}
	}

	@keyframes fade-in-cover {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.day {
		margin: 1rem 0 0.25rem;
		font-size: 0.8rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		/* purple, so day headings stand apart from the gray times under them */
		color: var(--deep-purple);
	}

	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	/* each row is a full-width button, at least 48px tall for easy tapping */
	.row {
		display: grid;
		grid-template-columns: 4.75rem 1rem minmax(0, 1fr) auto;
		align-items: baseline;
		align-content: center;
		gap: 0.25rem;
		/* reaches 0.5rem past the text on each side so the hover tint has room */
		width: calc(100% + 1rem);
		min-height: 3rem;
		padding: 0.5rem;
		margin-inline: -0.5rem;
		box-sizing: border-box;
		border: none;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--gray);
		font: inherit;
		text-align: left;
		cursor: pointer;

		&:hover,
		&:focus-visible {
			background: color-mix(in oklch, var(--deep-purple), transparent 92%);
		}

		&:focus-visible {
			outline: 2px solid var(--deep-purple);
		}

		.t {
			font-variant-numeric: tabular-nums;
			white-space: nowrap;
			color: color-mix(in oklch, var(--gray), transparent 25%);
		}

		.star {
			color: var(--sand);
			text-align: center;
		}

		.name {
			font-weight: 600;
			overflow-wrap: break-word;

			small {
				display: block;
				font-weight: 400;
				font-size: 0.85rem;
				color: color-mix(in oklch, var(--gray), transparent 30%);
			}
		}

		&.featured .name {
			font-weight: 700;
			color: var(--deeper-purple);
		}

		.chevron {
			align-self: center;
			color: var(--light-gray);
			font-size: 1.25rem;
			line-height: 1;
		}
	}

	.quiet {
		margin: 0;
	}

	.cal-link {
		display: inline-block;
		margin-top: 1.5rem;
		font-weight: 600;
		color: var(--deep-purple);
	}

	/* ---- every week ---- */
	.weekly {
		@media (min-width: 900px) {
			position: sticky;
			top: 68px;
		}
	}

	.weekly-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}

	.weekly-card {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		width: 100%;
		padding: 0.9rem 1rem;
		border: none;
		border-left: 4px solid var(--deep-purple);
		border-radius: var(--radius-sm);
		background: var(--light-cream);
		color: var(--gray);
		font: inherit;
		text-align: left;
		cursor: pointer;

		transition:
			background-color 0.15s ease,
			box-shadow 0.15s ease;

		/* brighter and lifted, rather than tinted: a darker tint lands right on
		   the page's own cream and the card disappears */
		&:hover,
		&:focus-visible {
			/* a step lighter than the card's cream, keeping its warmth */
			background: oklch(0.982 0.012 72);
			box-shadow: 0 0.25rem 0.75rem rgb(93 72 60 / 0.12);
		}

		&:focus-visible {
			outline: 2px solid var(--deep-purple);
		}
	}

	.weekly-when {
		font-size: 0.8rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--deep-purple);
	}

	.weekly-name {
		font-weight: 600;
		font-size: 1.05rem;
	}

	.weekly-where {
		font-size: 0.85rem;
		color: color-mix(in oklch, var(--gray), transparent 30%);
	}

	.tv-link {
		max-width: 1000px;
		margin: 1rem auto 3rem;
		padding: 0 1rem;
		box-sizing: content-box;
		font-size: 0.85rem;
		color: color-mix(in oklch, var(--gray), transparent 30%);

		@media (min-width: 700px) {
			padding: 0 2rem;
		}

		a {
			color: var(--deep-purple);
		}
	}
</style>
