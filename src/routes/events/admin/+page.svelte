<script lang="ts">
	import type { PageProps } from './$types';
	import { CHURCH_TIME_ZONE, findRegularIds, weekdaysOf } from '#lib/calendar.ts';
	import {
		ApiError,
		changesFromDraft,
		createEvent,
		deleteEvent,
		draftFromEvent,
		emptyDraft,
		eventFromDraft,
		getEvent,
		listEvents,
		patchEvent,
		setFeatured,
		uploadPoster,
		type ApiEvent,
		type EventDraft
	} from '#lib/calendar-api.ts';
	import {
		dropSavedSession,
		forgetSession,
		rememberedAccount,
		rememberSession,
		savedSession,
		signIn,
		SignInError,
		type GoogleSession,
		type RememberedAccount
	} from '#lib/google-auth.ts';
	import { onMount } from 'svelte';
	import { processLink } from '#lib/utils.ts';
	import { GOOGLE_CLIENT_ID } from '../../../constants';
	import Dialog from '../../Dialog.svelte';
	import EventForm, { type SaveScope } from './EventForm.svelte';

	const { data }: PageProps = $props();

	/*
	 * Sign in with Google, then edit the church calendar directly as yourself.
	 * Google decides who may edit: anyone the calendar is shared with for
	 * editing. Featured status is saved on each event (extendedProperties).
	 * The public site picks up changes at its next hourly rebuild.
	 */

	type Phase = 'signed-out' | 'signing-in' | 'loading' | 'ready' | 'no-access';
	let phase = $state<Phase>('signed-out');
	let session = $state<GoogleSession | null>(null);
	let liveEvents = $state<ApiEvent[]>([]);
	let notice = $state<{ kind: 'ok' | 'error'; text: string } | null>(null);

	// ---- one list shape for both the signed-out preview and live events ----
	type Row = {
		id: string;
		summary: string;
		start: string;
		allDay: boolean;
		featured: boolean;
		recurringId: string | null;
		source?: ApiEvent;
	};
	const rowFromApi = (e: ApiEvent): Row => ({
		id: e.id,
		summary: e.summary ?? '(no name)',
		start: e.start.dateTime ?? e.start.date!,
		allDay: !e.start.dateTime,
		featured: e.extendedProperties?.shared?.featured === 'true',
		recurringId: e.recurringEventId ?? null,
		source: e
	});
	const rows = $derived<Row[]>(phase === 'ready' ? liveEvents.map(rowFromApi) : data.events);

	const regularIds = $derived(findRegularIds(rows));
	const oneOffs = $derived(rows.filter((e) => !e.recurringId || !regularIds.has(e.recurringId)));
	const regulars = $derived([...regularIds].map((id) => rows.find((e) => e.recurringId === id)!));

	const dateFmt = (e: Row) =>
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
	const time = (e: Row) => (e.allDay ? 'All day' : timeFmt.format(new Date(e.start)));

	const canEdit = $derived(phase === 'ready');

	// ---- signing in ----
	// Who last signed in on this browser, for the one-click "Continue as"
	let lastAccount = $state<RememberedAccount | null>(null);

	// Pick up a sign-in from earlier in this browser, if it hasn't expired
	onMount(() => {
		lastAccount = rememberedAccount();
		const saved = savedSession();
		if (saved) {
			session = saved;
			refresh().catch((e) => {
				notice = { kind: 'error', text: e instanceof Error ? e.message : String(e) };
			});
		}
	});

	async function startSignIn(opts: { chooseAccount?: boolean } = {}) {
		notice = null;
		phase = 'signing-in';
		try {
			session = await signIn(GOOGLE_CLIENT_ID, {
				hint: lastAccount?.email,
				chooseAccount: opts.chooseAccount
			});
			rememberSession(session);
			lastAccount = { email: session.email, name: session.name };
			await refresh();
		} catch (e) {
			session = null;
			phase = 'signed-out';
			notice = { kind: 'error', text: e instanceof SignInError ? e.message : String(e) };
		}
	}

	function signOutNow() {
		forgetSession();
		lastAccount = null;
		session = null;
		liveEvents = [];
		phase = 'signed-out';
		notice = { kind: 'ok', text: "You're signed out." };
	}

	async function refresh() {
		if (!session) return;
		phase = 'loading';
		const list = await withSession((token) => listEvents(token));
		if (!list) return;
		liveEvents = list.events;
		phase = list.canEdit ? 'ready' : 'no-access';
	}

	/** Run a Calendar call; an expired sign-in sends them back to the sign-in button */
	async function withSession<T>(call: (token: string) => Promise<T>): Promise<T | undefined> {
		if (!session || Date.now() > session.expiresAt - 30_000) {
			session = null;
			phase = 'signed-out';
			notice = {
				kind: 'error',
				text: 'Google sign-ins last about an hour, and yours has run out. Click Continue to keep going.'
			};
			return;
		}
		try {
			return await call(session.token);
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) {
				dropSavedSession();
				session = null;
				phase = 'signed-out';
			}
			throw e;
		}
	}

	// ---- featured toggle in the list ----
	async function toggleFeatured(row: Row, featured: boolean, wholeSeries = false) {
		notice = null;
		try {
			await withSession((t) => setFeatured(t, wholeSeries ? row.recurringId! : row.id, featured));
			await refresh();
			notice = {
				kind: 'ok',
				text: `${row.summary} is ${featured ? 'now featured' : 'no longer featured'}. The website updates within the hour.`
			};
		} catch (e) {
			notice = { kind: 'error', text: e instanceof Error ? e.message : String(e) };
		}
	}

	// ---- add / edit form ----
	let formDialog: Dialog;
	let formKey = $state(0);
	let formMode = $state<'new' | 'edit'>('new');
	let formInitial = $state<EventDraft>(emptyDraft());
	let editing = $state<{ event: ApiEvent; series?: ApiEvent } | null>(null);
	let saving = $state(false);
	let formError = $state<string | null>(null);

	function openForm() {
		formKey += 1; // a fresh form each time
		formError = null;
		formDialog.open();
	}

	function newEvent() {
		formMode = 'new';
		editing = null;
		formInitial = emptyDraft();
		openForm();
	}

	async function editEvent(row: Row) {
		if (!row.source) return;
		notice = null;
		try {
			const series = row.recurringId
				? await withSession((t) => getEvent(t, row.recurringId!))
				: undefined;
			formMode = 'edit';
			editing = { event: row.source, series };
			formInitial = draftFromEvent(row.source, series);
			openForm();
		} catch (e) {
			notice = { kind: 'error', text: e instanceof Error ? e.message : String(e) };
		}
	}

	async function save(
		draft: EventDraft,
		{ poster, scope }: { poster: File | null; scope: SaveScope }
	) {
		saving = true;
		formError = null;
		try {
			await withSession(async (token) => {
				const attachment = poster
					? await uploadPoster(token, poster, { title: draft.title, date: draft.date })
					: null;
				const attachments = attachment ? { attachments: [attachment] } : {};

				if (!editing) {
					await createEvent(token, { ...eventFromDraft(draft), ...attachments });
					return;
				}

				const { event, series } = editing;
				const wholeSeries = scope === 'all' && !!series;
				const changes = changesFromDraft(formInitial, draft, {
					keepDate: wholeSeries
						? (series!.start.date ?? series!.start.dateTime!.slice(0, 10))
						: undefined
				});
				// Repeating can be turned on or off for a one-off event, or for the whole series
				if (
					(!event.recurringEventId || wholeSeries) &&
					draft.repeatsWeekly !== formInitial.repeatsWeekly
				)
					changes.recurrence = draft.repeatsWeekly ? ['RRULE:FREQ=WEEKLY'] : [];
				Object.assign(changes, attachments);
				if (Object.keys(changes).length)
					await patchEvent(token, wholeSeries ? series!.id : event.id, changes);
			});
			formDialog.close();
			await refresh();
			notice = {
				kind: 'ok',
				text: `Saved "${draft.title.trim()}". The website updates within the hour.`
			};
		} catch (e) {
			formError = e instanceof Error ? e.message : String(e);
		} finally {
			saving = false;
		}
	}

	async function remove(scope: SaveScope) {
		if (!editing) return;
		saving = true;
		formError = null;
		const { event, series } = editing;
		try {
			await withSession((t) => deleteEvent(t, scope === 'all' && series ? series.id : event.id));
			formDialog.close();
			await refresh();
			notice = { kind: 'ok', text: `Deleted "${event.summary ?? 'event'}".` };
		} catch (e) {
			formError = e instanceof Error ? e.message : String(e);
		} finally {
			saving = false;
		}
	}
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

	{#if notice}
		<div class="notice" class:error={notice.kind === 'error'} role="status">{notice.text}</div>
	{/if}

	{#if session && phase !== 'signed-out'}
		<div class="account">
			<span>Signed in as <b>{session.email || session.name}</b></span>
			<button type="button" class="link" onclick={signOutNow}>Sign out</button>
		</div>
	{/if}

	{#if phase === 'signed-out' || phase === 'signing-in'}
		<div class="sign-in">
			<div>
				{#if lastAccount}
					<h2>Welcome back</h2>
					<p>
						Continue as <b>{lastAccount.email}</b>, or
						<button
							type="button"
							class="link"
							onclick={() => startSignIn({ chooseAccount: true })}
							disabled={phase === 'signing-in'}
						>
							use a different account
						</button>.
					</p>
				{:else}
					<h2>Sign in</h2>
					<p>
						Use the Google account the church calendar is shared with. Only people who can edit the
						calendar can make changes here.
					</p>
				{/if}
			</div>
			<button
				type="button"
				class="button primary"
				onclick={() => startSignIn()}
				disabled={phase === 'signing-in'}
			>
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
				{phase === 'signing-in' ? 'Signing in…' : lastAccount ? 'Continue' : 'Sign in with Google'}
			</button>
		</div>
	{:else if phase === 'no-access'}
		<div class="sign-in">
			<div>
				<h2>You can't edit the calendar yet</h2>
				<p>
					This Google account can see the church calendar but can't change it. Ask the church office
					to share the "Sturge All Events" calendar with you, with "Make changes to events".
				</p>
			</div>
			<button type="button" class="button" onclick={refresh}>Check again</button>
		</div>
	{/if}

	<div class="toolbar">
		<h2>Upcoming events</h2>
		{#if canEdit}
			<button type="button" class="button primary" onclick={newEvent}>+ New event</button>
		{/if}
	</div>

	{#if phase === 'loading'}
		<p class="empty">Loading the calendar…</p>
	{:else}
		{#if !canEdit}
			<p class="hint">Sign in to make changes. This list is from the website's last update.</p>
		{/if}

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
						<label class="featured-toggle" class:locked={!canEdit}>
							<input
								type="checkbox"
								checked={event.featured}
								disabled={!canEdit}
								onchange={(e) => toggleFeatured(event, e.currentTarget.checked)}
							/>
							<span>Featured</span>
						</label>
						<button
							type="button"
							class="button"
							disabled={!canEdit}
							onclick={() => editEvent(event)}
						>
							Edit
						</button>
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
							<span class="date">{weekdaysOf(event)}</span>
							<span class="time">{time(event)}</span>
						</div>
						<div class="what"><span class="name">{event.summary}</span></div>
						<label class="featured-toggle" class:locked={!canEdit}>
							<input
								type="checkbox"
								checked={event.featured}
								disabled={!canEdit}
								onchange={(e) => toggleFeatured(event, e.currentTarget.checked, true)}
							/>
							<span>Featured</span>
						</label>
						<button
							type="button"
							class="button"
							disabled={!canEdit}
							onclick={() => editEvent(event)}
						>
							Edit
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<Dialog bind:this={formDialog}>
	{#key formKey}
		<EventForm
			mode={formMode}
			initial={formInitial}
			recurring={!!editing?.series}
			currentPoster={editing?.event.attachments?.[0]?.title ?? null}
			{saving}
			error={formError}
			onSave={save}
			onDelete={formMode === 'edit' ? remove : undefined}
			onCancel={() => formDialog.close()}
		/>
	{/key}
</Dialog>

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
	.notice.error {
		background: color-mix(in oklch, var(--pink), transparent 88%);
		border-color: var(--pink);
	}

	.account {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin-bottom: 1.5rem;
	}

	.link {
		padding: 0;
		border: none;
		background: none;
		color: var(--deep-purple);
		font: inherit;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}

	.featured-toggle:not(.locked) {
		cursor: pointer;
	}
</style>
