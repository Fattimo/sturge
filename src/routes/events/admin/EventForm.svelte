<script lang="ts">
	/*
	 * Add or edit an event. Kept to what a volunteer needs; everything else
	 * stays at Google Calendar's defaults. The page does the saving: this form
	 * hands back what was entered.
	 */
	import { CHURCH_ADDRESS, type EventDraft } from '#lib/calendar-api.ts';

	export type SaveScope = 'one' | 'all';
	type Props = {
		mode: 'new' | 'edit';
		initial: EventDraft;
		/** editing one date of a repeating event */
		recurring?: boolean;
		/** name of the poster already attached, if any */
		currentPoster?: string | null;
		saving?: boolean;
		error?: string | null;
		onSave: (draft: EventDraft, extras: { poster: File | null; scope: SaveScope }) => void;
		onDelete?: (scope: SaveScope) => void;
		onCancel: () => void;
	};
	const {
		mode,
		initial,
		recurring = false,
		currentPoster = null,
		saving = false,
		error = null,
		onSave,
		onDelete,
		onCancel
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	const draft = $state<EventDraft>({ ...initial });
	let scope = $state<SaveScope>('one');
	let poster = $state<File | null>(null);
	let posterUrl = $state<string | null>(null);
	let confirmingDelete = $state(false);
	let problem = $state<string | null>(null);

	// Editing every date of a repeating event keeps each date; only times etc. change
	const datesLocked = $derived(recurring && scope === 'all');

	function choosePoster(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		if (posterUrl) URL.revokeObjectURL(posterUrl);
		poster = file;
		posterUrl = file ? URL.createObjectURL(file) : null;
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		problem = null;
		if (!draft.title.trim()) problem = 'Please give the event a name.';
		else if (!draft.date) problem = 'Please choose a date.';
		else if (!draft.allDay && draft.endTime <= draft.startTime)
			problem = 'The end time needs to be after the start time.';
		else if (!draft.atChurch && !draft.location.trim())
			problem = 'Please say where it is, or choose "At the church".';
		if (problem) return;
		onSave($state.snapshot(draft), { poster, scope });
	}
</script>

<!--
	Header and footer stay put; only the fields in between scroll. The dialog
	itself never scrolls, so there's one scrollbar and the corners stay round.
	(The dialog's own ✕ button sits in the header's top-right corner.)
-->
<form class="event-form" onsubmit={submit} novalidate>
	<header class="form-head">
		<h2>{mode === 'new' ? 'New event' : 'Edit event'}</h2>
	</header>

	<div class="form-body">
		{#if recurring}
			<fieldset class="field scope">
				<legend>This event repeats. Change…</legend>
				<label class="check">
					<input type="radio" name="scope" value="one" bind:group={scope} />
					<span>Just this date</span>
				</label>
				<label class="check">
					<input type="radio" name="scope" value="all" bind:group={scope} />
					<span>Every week</span>
				</label>
			</fieldset>
		{/if}

		<label class="field">
			<span>Event name</span>
			<input bind:value={draft.title} placeholder="e.g. Christmas Eve Service" required />
		</label>

		<label class="check featured">
			<input type="checkbox" bind:checked={draft.featured} />
			<span>
				<b>Featured</b>
				<small>Show it big on the homepage, the events page and the church TV</small>
			</span>
		</label>

		<div class="row-2">
			<label class="field">
				<span>Date</span>
				<input type="date" bind:value={draft.date} required disabled={datesLocked} />
			</label>
			<label class="check">
				<input type="checkbox" bind:checked={draft.allDay} />
				<span>All day</span>
			</label>
		</div>
		{#if datesLocked}
			<p class="hint">Each week keeps its own date. To move one date, choose "Just this date".</p>
		{/if}

		{#if !draft.allDay}
			<div class="row-2">
				<label class="field">
					<span>Starts</span>
					<input type="time" bind:value={draft.startTime} step="900" />
				</label>
				<label class="field">
					<span>Ends</span>
					<input type="time" bind:value={draft.endTime} step="900" />
				</label>
			</div>
		{/if}

		{#if !recurring || scope === 'all'}
			<label class="field">
				<span>Repeats</span>
				<select
					value={draft.repeatsWeekly ? 'weekly' : 'none'}
					onchange={(e) => (draft.repeatsWeekly = e.currentTarget.value === 'weekly')}
				>
					<option value="none">Does not repeat</option>
					<option value="weekly">Every week</option>
				</select>
			</label>
		{/if}

		<label class="field">
			<span>Poster <small>(optional)</small></span>
			{#if currentPoster && !poster}
				<p class="hint">Current poster: {currentPoster}. Choose a file to replace it.</p>
			{/if}
			<input type="file" accept="image/*" onchange={choosePoster} />
			{#if posterUrl}
				<img class="poster-preview" src={posterUrl} alt="Poster preview" />
			{/if}
		</label>

		<label class="field">
			<span>Description <small>(optional)</small></span>
			<textarea bind:value={draft.description} rows="4" placeholder="What should people know?"
			></textarea>
		</label>

		<fieldset class="field">
			<legend>Where</legend>
			<label class="check">
				<input
					type="radio"
					name="where"
					checked={draft.atChurch}
					onchange={() => (draft.atChurch = true)}
				/>
				<span>At the church</span>
			</label>
			<label class="check">
				<input
					type="radio"
					name="where"
					checked={!draft.atChurch}
					onchange={() => (draft.atChurch = false)}
				/>
				<span>Somewhere else, or online</span>
			</label>
			{#if draft.atChurch}
				<p class="hint">Sturge Presbyterian Church, {CHURCH_ADDRESS}</p>
			{:else}
				<input bind:value={draft.location} placeholder="Address, or a Zoom link" />
			{/if}
		</fieldset>
	</div>

	<footer class="form-foot">
		{#if problem || error}
			<p class="error" role="alert">{problem ?? error}</p>
		{/if}

		{#if confirmingDelete && onDelete}
			<p class="confirm">
				Delete {recurring && scope === 'all' ? 'every date of this event' : 'this event'}? It stays
				in Google Calendar's trash for 30 days.
			</p>
			<div class="buttons">
				<button type="button" class="button" onclick={() => (confirmingDelete = false)}>
					Keep it
				</button>
				<button
					type="button"
					class="button danger"
					disabled={saving}
					onclick={() => onDelete(scope)}
				>
					Yes, delete
				</button>
			</div>
		{:else}
			{#if mode === 'edit' && onDelete}
				<button
					type="button"
					class="link-danger"
					disabled={saving}
					onclick={() => (confirmingDelete = true)}
				>
					Delete
				</button>
			{/if}
			<div class="buttons">
				<button type="button" class="button" onclick={onCancel} disabled={saving}>Cancel</button>
				<button type="submit" class="button primary" disabled={saving}>
					{saving ? 'Saving…' : 'Save event'}
				</button>
			</div>
		{/if}
	</footer>
</form>

<style>
	.event-form {
		display: flex;
		flex-direction: column;
		width: min(36rem, 90vw);
		/* the dialog's own height limit, so the dialog never needs to scroll */
		max-height: 90vh;
		max-height: 90dvh;
		font-size: 1.125rem;
		color: var(--gray);
	}

	.form-head {
		flex-shrink: 0;
		/* lines the title up with the dialog's ✕ (2.5rem button, 0.75rem from the top) */
		padding: 0.75rem 4rem 0.75rem 1.5rem;
		border-bottom: 1px solid color-mix(in oklch, var(--gray), transparent 85%);

		h2 {
			margin: 0;
			font-size: 1.5rem;
			line-height: 2.5rem;
			color: var(--deeper-purple);
		}
	}

	.form-body {
		flex: 1;
		min-height: 0;
		overflow-x: hidden;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		padding: 1.25rem 1.5rem 1.5rem;

		/* fields keep their size; the area scrolls instead of squashing them */
		> * {
			flex-shrink: 0;
		}
	}

	.form-foot {
		flex-shrink: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding: 0.9rem 1.5rem;
		border-top: 1px solid color-mix(in oklch, var(--gray), transparent 85%);

		.buttons {
			display: flex;
			gap: 0.75rem;
			margin-left: auto;
		}
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		margin: 0;
		padding: 0;
		border: none;
		flex: 1;

		> span,
		legend {
			padding: 0;
			font-weight: 600;
		}

		small {
			font-weight: 400;
			color: color-mix(in oklch, var(--gray), transparent 30%);
		}
	}

	input:not([type='checkbox'], [type='radio'], [type='file']),
	select,
	textarea {
		min-height: 2.75rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid color-mix(in oklch, var(--gray), transparent 65%);
		border-radius: var(--radius-sm);
		background: white;
		color: inherit;
		font: inherit;
		box-sizing: border-box;
		width: 100%;

		&:focus-visible {
			outline: 2px solid var(--deep-purple);
			outline-offset: 1px;
		}
	}

	.row-2 {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 1rem;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 2.75rem;
		cursor: pointer;

		input {
			width: 1.35rem;
			height: 1.35rem;
			margin: 0;
			accent-color: var(--deep-purple);
			flex-shrink: 0;
		}
	}

	.featured {
		align-items: flex-start;
		padding: 0.9rem 1rem;
		border-radius: var(--radius-sm);
		background: var(--light-cream);

		span {
			display: flex;
			flex-direction: column;
		}

		small {
			font-size: 0.9rem;
			color: color-mix(in oklch, var(--gray), transparent 25%);
		}
	}

	.hint {
		margin: 0;
		font-size: 0.95rem;
		color: color-mix(in oklch, var(--gray), transparent 25%);
	}

	.poster-preview {
		max-width: 10rem;
		border-radius: var(--radius-sm);
	}

	.button {
		display: inline-flex;
		align-items: center;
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
	}
	.scope {
		padding: 0.75rem 1rem;
		border-radius: var(--radius-sm);
		background: var(--light-cream);
	}

	input:disabled {
		opacity: 0.6;
	}

	.error,
	.confirm {
		flex-basis: 100%;
		margin: 0;
		font-size: 0.95rem;
	}

	.error {
		color: var(--pink);
		font-weight: 600;
	}

	.link-danger {
		padding: 0.5rem 0;
		border: none;
		background: none;
		color: var(--pink);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	.button.danger {
		border-color: var(--pink);
		background: var(--pink);
		color: white;
	}
</style>
