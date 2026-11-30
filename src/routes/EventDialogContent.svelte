<script lang="ts">
	import { sanitizeHTML } from '#lib/utils.ts';
	import type { GcalEvent } from './+page.server';
	import ColorInheritLogo from './ColorInheritLogo.svelte';

	type Props = {
		event: GcalEvent;
	};

	const { event }: Props = $props();

	const timeRangeFormatter = Intl.DateTimeFormat(undefined, {
		hour: '2-digit',
		minute: '2-digit',
		hour12: true
	});
</script>

<section class="event-snippet">
	{#if event.attachments[0]}
		<div class="event-snippet-img-wrapper">
			<img
				src={event.attachments[0]?.fileId
					? `https://drive.google.com/thumbnail?id=${event.attachments[0].fileId}&sz=w1000`
					: ''}
				alt={event.summary}
			/>
		</div>
	{/if}
	<div class="floating-logo">
		<ColorInheritLogo></ColorInheritLogo>
	</div>
	<div class="event-body">
		<h2>
			{event.summary}
		</h2>
		<span class="date-days">
			{new Date(event.start).toLocaleDateString(undefined, {
				year: 'numeric',
				month: 'long',
				day: 'numeric',
				weekday: 'long'
			})}
		</span>
		<span class="date-time">
			{timeRangeFormatter.formatRange(new Date(event.start), new Date(event.end))}
		</span>

		<div class="body">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- description is passed through sanitizeHTML's tag/attribute allowlist -->
			{@html sanitizeHTML(event.description)}
			{#if event.location}
				{#if event.description}
					<br />
					<br />
				{/if}
				{event.location}
			{/if}
		</div>
	</div>
</section>

<style>
	/* Size to the content; only a desktop event with a poster image fills the screen height */
	.event-snippet {
		display: flex;
		flex-direction: column;
		position: relative;
		max-width: 60rem;
		background-color: var(--cream);
		/* clip the decorative logo at the dialog's edges */
		overflow: clip;

		@media (min-width: 900px) {
			flex-direction: row;
			overflow: hidden;
			max-height: 90vh;
			max-height: 90dvh;

			&:has(.event-snippet-img-wrapper) {
				height: 90vh;
				height: 90dvh;
				max-width: none;
			}
		}
	}

	/* Anchored to the bottom-right corner and sized from the dialog's height,
	   so it stays visible however much content the event has */
	.floating-logo {
		position: absolute;
		color: var(--light-cream);
		right: 0;
		bottom: 0;
		height: clamp(16rem, 150%, 36rem);
		aspect-ratio: 1;
		pointer-events: none;
		z-index: 0;

		transform: translate(20%, 25%);

		:global(svg) {
			display: block;
			width: 100%;
			height: 100%;
		}
	}

	.event-snippet-img-wrapper {
		box-sizing: border-box;
		background: black;
		padding: 1.5rem;

		display: flex;
		align-items: center;
		justify-content: center;

		img {
			width: 100%;
			aspect-ratio: 8.5/ 11;
			object-fit: cover;
		}

		@media (min-width: 900px) {
			padding: 3rem;
			height: 100%;

			img {
				width: auto;
				height: 100%;
			}
		}
	}

	.event-body {
		display: flex;
		flex-direction: column;
		/* extra right padding keeps the title clear of the close button */
		padding: 1.5rem 3.5rem 1.5rem 1.5rem;
		box-sizing: border-box;
		min-width: 0;

		@media (min-width: 900px) {
			padding: 2rem 4rem 2rem 2rem;
			overflow: auto;
		}

		h2 {
			font-size: clamp(2rem, 8vw, 3rem);
			line-height: 1.05;
			text-transform: uppercase;
			overflow-wrap: break-word;
			margin: 0 0 0.5rem;

			z-index: 1;
		}
	}

	/* Beside a poster the text column is narrower, so scale the title with the viewport */
	@media (min-width: 900px) {
		.event-snippet:has(.event-snippet-img-wrapper) h2 {
			font-size: clamp(1.75rem, 3vw, 3rem);
		}
	}

	.date-time {
		text-transform: none;
		margin-bottom: 2rem;
		z-index: 1;
	}
	.date-days {
		text-transform: uppercase;
		font-size: 1.25rem;
		z-index: 1;
	}

	.body {
		font-weight: normal;
		text-transform: none;
		z-index: 1;
	}
</style>
