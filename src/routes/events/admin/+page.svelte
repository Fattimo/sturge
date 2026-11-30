<script lang="ts">
	import type { PageProps } from './$types';
	import { CHURCH_TIME_ZONE, findRegularIds, weekdayOf } from '#lib/calendar.ts';
	import { processLink } from '#lib/utils.ts';

	const { data }: PageProps = $props();

	/*
	 * Stub of the event admin page. Nothing here saves yet: sign-in and editing
	 * arrive once the church's Google Cloud project is set up. Featured status
	 * will be saved on each event as extendedProperties.shared.featured.
	 */

	const regularIds = $derived(findRegularIds(data.events));
	const oneOffs = $derived(
		data.events.filter((e) => !e.recurringId || !regularIds.has(e.recurringId))
	);
	const regulars = $derived(
		[...regularIds].map((id) => data.events.find((e) => e.recurringId === id)!)
	);

	const dateFmt = (e: (typeof data.events)[number]) =>
		new Intl.DateTimeFormat('en-US', {
			timeZone: e.allDay ? 'UTC' : CHURCH_TIME_ZONE,
			weekday: 'short',
			month: 'short',
			day: 'numeric'
		}).format(new Date(e.allDay ? `${e.start}T00:00:00Z` : e.start));
	const timeFmt = new Intl.DateTimeFormat('en-US', {
		timeZone: CHURCH_TIME_ZONE,
		hour: 'numeric',
		minute: '2-digit'
	});
	const time = (e: (typeof data.events)[number]) =>
		e.allDay ? 'All day' : timeFmt.format(new Date(e.start));
</script>

<svelte:head>
	<title>Manage Events - Sturge Presbyterian Church</title>
	<!-- keep this page out of search results (robots.txt also blocks crawling it) -->
	<meta name="robots" content="noindex, nofollow, noarchive" />
</svelte:head>

<section class="admin">
	<header class="admin-head">
		<div>
			<h1>manage events</h1>
			<p class="lede">Add events to the church calendar and choose which ones are featured.</p>
		</div>
		<a class="back" href={processLink('/events')}>← Back to events</a>
	</header>

	<div class="notice" role="status">
		<b>Preview only.</b> Signing in and saving changes aren't connected yet, so nothing on this page can
		change the calendar.
	</div>

	<div class="sign-in">
		<div>
			<h2>Sign in</h2>
			<p>
				Use your church Google account. Only people the events calendar is shared with can edit.
			</p>
		</div>
		<button type="button" class="button primary" disabled>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"
					fill="#4285F4"
				/>
				<path
					d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
					fill="#34A853"
				/>
				<path
					d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"
					fill="#FBBC05"
				/>
				<path
					d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6Z"
					fill="#EA4335"
				/>
			</svg>
			Sign in with Google
		</button>
	</div>

	<div class="toolbar">
		<h2>Upcoming events</h2>
		<button type="button" class="button primary" disabled>+ New event</button>
	</div>

	{#if oneOffs.length}
		<ul class="event-list">
			{#each oneOffs as event (event.id)}
				<li>
					<div class="when">
						<span class="date">{dateFmt(event)}</span>
						<span class="time">{time(event)}</span>
					</div>
					<div class="what">
						<span class="name">{event.summary}</span>
						{#if event.recurringId}<span class="tag">Repeats</span>{/if}
					</div>
					<label class="featured-toggle">
						<input type="checkbox" checked={event.featured} disabled />
						<span>Featured</span>
					</label>
					<button type="button" class="button" disabled>Edit</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty">No upcoming events in the next five weeks.</p>
	{/if}

	{#if regulars.length}
		<h2 class="regulars-title">Every week</h2>
		<p class="hint">These repeat weekly, so they're listed once.</p>
		<ul class="event-list">
			{#each regulars as event (event.recurringId)}
				<li>
					<div class="when">
						<span class="date">{weekdayOf(event)}s</span>
						<span class="time">{time(event)}</span>
					</div>
					<div class="what"><span class="name">{event.summary}</span></div>
					<label class="featured-toggle">
						<input type="checkbox" checked={event.featured} disabled />
						<span>Featured</span>
					</label>
					<button type="button" class="button" disabled>Edit</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	/* Larger type and targets than the rest of the site: this page is for
	   volunteers who may not use computers often */
	.admin {
		max-width: 52rem;
		margin: 0 auto;
		padding: 2rem 1rem 4rem;
		font-size: 1.125rem;
		color: var(--gray);
		box-sizing: content-box;

		@media (min-width: 700px) {
			padding: 3rem 2rem 5rem;
		}
	}

	.admin-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;

		h1 {
			margin: 0;
			font-size: 2.5rem;
			text-transform: lowercase;
			color: var(--deep-purple);
		}
		.lede {
			margin: 0.25rem 0 0;
		}
	}

	.back {
		color: var(--deep-purple);
		font-weight: 600;
	}

	h2 {
		margin: 0;
		font-size: 1.4rem;
		color: var(--deeper-purple);
	}

	.notice {
		padding: 1rem 1.25rem;
		border-radius: var(--radius-md);
		background: color-mix(in oklch, var(--sand), transparent 80%);
		border: 1px solid var(--sand);
		margin-bottom: 1.5rem;
	}

	.sign-in {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem 2rem;
		padding: 1.5rem;
		border-radius: var(--radius-md);
		background: var(--light-cream);
		margin-bottom: 2.5rem;

		p {
			margin: 0.25rem 0 0;
		}
	}

	.button {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 2.75rem;
		padding: 0.5rem 1.25rem;
		border: 1px solid var(--deep-purple);
		border-radius: var(--radius-pill);
		background: transparent;
		color: var(--deep-purple);
		font: inherit;
		font-weight: 600;
		cursor: pointer;

		&.primary {
			background: var(--deep-purple);
			color: white;
		}

		&:disabled {
			cursor: not-allowed;
			opacity: 0.55;
		}

		svg {
			width: 1.25rem;
			height: 1.25rem;
			background: white;
			border-radius: 50%;
			padding: 0.1rem;
		}
	}

	.toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.event-list {
		list-style: none;
		margin: 0;
		padding: 0;
		border-top: 1px solid color-mix(in oklch, var(--gray), transparent 85%);

		li {
			display: grid;
			grid-template-columns: 7.5rem minmax(0, 1fr) auto auto;
			align-items: center;
			gap: 0.5rem 1.25rem;
			padding: 0.9rem 0;
			border-bottom: 1px solid color-mix(in oklch, var(--gray), transparent 85%);

			@media (max-width: 600px) {
				grid-template-columns: minmax(0, 1fr) auto;

				.when,
				.what {
					grid-column: 1 / -1;
				}
			}
		}
	}

	.when {
		display: flex;
		flex-direction: column;

		.date {
			font-weight: 600;
			color: var(--deep-purple);
		}
		.time {
			font-size: 0.95rem;
		}
	}

	.what {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;

		.name {
			font-weight: 600;
			overflow-wrap: anywhere;
		}
	}

	.tag {
		flex-shrink: 0;
		font-size: 0.8rem;
		padding: 0.1rem 0.5rem;
		border-radius: var(--radius-pill);
		background: var(--light-cream);
	}

	.featured-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		cursor: not-allowed;

		input {
			width: 1.35rem;
			height: 1.35rem;
			accent-color: var(--deep-purple);
		}
	}

	.regulars-title {
		margin-top: 2.5rem;
	}

	.hint,
	.empty {
		margin: 0.25rem 0 1rem;
		color: color-mix(in oklch, var(--gray), transparent 30%);
	}
</style>
