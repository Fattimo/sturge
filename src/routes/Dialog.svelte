<!-- Dialog.svelte -->
<script>
	import { onMount } from 'svelte';

	/**
	 * @type {HTMLDialogElement}
	 */
	let dialog;

	/**
	 * Props including defaultOpen and children snippet
	 */
	let { defaultOpen = false, children } = $props();

	onMount(() => {
		if (defaultOpen) open();
	});

	/**
	 * Open the dialog. Focus moves to the dialog itself rather than the close
	 * button, so no focus ring appears until the user presses Tab.
	 */
	export function open() {
		if (!dialog) return;
		dialog.showModal();
		dialog.focus();
	}

	/**
	 * Close the dialog (the exit animation is handled in CSS)
	 */
	export function close() {
		dialog?.close();
	}

	/**
	 * Handle backdrop clicks
	 * @param {MouseEvent} e
	 */
	function handleBackdropClick(e) {
		// The content fills the dialog, so a click whose target is the <dialog> itself
		// landed on the backdrop. (Comparing coordinates breaks for keyboard and
		// VoiceOver activations, which report clientX/clientY as 0.)
		if (e.target === dialog) {
			close();
		}
	}
</script>

<dialog bind:this={dialog} onclick={handleBackdropClick} class="dialog" tabindex="-1">
	<div class="dialog-content">
		<button type="button" class="close-button" aria-label="Close" onclick={close}>
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
				<path
					d="M6 6l12 12M18 6L6 18"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
				/>
			</svg>
		</button>
		{@render children?.()}
	</div>
</dialog>

<style>
	/* Enable discrete animations */
	.dialog {
		/* Transition for open/close states */
		--transition-common: 0.2s ease-in-out;
		transition:
			opacity var(--transition-common),
			transform var(--transition-common),
			overlay var(--transition-common) allow-discrete,
			display var(--transition-common) allow-discrete;
	}

	/* Closed state (the exit animation transitions into this) */
	.dialog:not([open]) {
		opacity: 0;
		transform: translateY(8px) scale(0.98);
	}

	/* Open state */
	.dialog[open] {
		opacity: 1;
		transform: none;
	}

	/* Starting style for animation from display: none */
	@starting-style {
		.dialog[open] {
			opacity: 0;
			transform: translateY(8px) scale(0.98);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dialog,
		.dialog::backdrop {
			transition: none;
		}
	}

	/* Dialog base styles */
	.dialog {
		/*
		 * Chrome keeps a closing dialog in the top layer via the `overlay` transition.
		 * Firefox and Safari don't support `overlay`, so the dialog drops out of the
		 * top layer while it fades; fixed centering keeps it in place instead of
		 * jumping to its spot in the page. (Their ::backdrop still vanishes at once.)
		 */
		position: fixed;
		inset: 0;
		margin: auto;
		z-index: 1000;
		padding: 0;
		border: none;
		border-radius: var(--radius-md);
		box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
		max-width: 90vw;
		/* dvh excludes iOS Safari's toolbars, so the bottom isn't cut off */
		max-height: 90vh;
		max-height: 90dvh;
		background: var(--cream, white);
		overflow: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
	}

	/* The dialog takes focus when opened; don't draw a focus ring around it */
	.dialog:focus,
	.dialog:focus-visible {
		outline: none;
	}

	/* Stop the page behind the dialog from scrolling (notably on iOS) */
	:global(html:has(dialog[open])) {
		overflow: hidden;
		/*
		 * The ::backdrop doesn't cover the reserved scrollbar gutter, which shows
		 * the <html> background while scrolling is locked. Tint it to match the
		 * backdrop over cream: black at 0.5 alpha x 0.35 opacity = 17.5%.
		 */
		background: color-mix(in srgb, var(--cream), black 17.5%);
	}

	/*
	 * Animate the gutter only where the backdrop itself animates (browsers with
	 * `overlay` support, e.g. Chrome). Firefox and Safari show and remove the
	 * backdrop instantly, so the gutter snaps in and out with it.
	 */
	@supports (overlay: auto) {
		:global(html) {
			transition: background-color 0.2s ease-in-out;
		}
	}

	/* Backdrop animation */
	.dialog::backdrop {
		background: rgba(0, 0, 0, 0.5);
		backdrop-filter: blur(4px);
		transition:
			opacity var(--transition-common),
			backdrop-filter var(--transition-common),
			overlay var(--transition-common) allow-discrete,
			display var(--transition-common) allow-discrete;
	}

	/* Backdrop starting style */
	@starting-style {
		.dialog[open]::backdrop {
			opacity: 0;
			backdrop-filter: blur(0px);
		}
	}

	/* Backdrop open state */
	.dialog[open]::backdrop {
		opacity: 0.35;
		backdrop-filter: blur(4px);
	}

	/* Backdrop closed state */
	.dialog:not([open])::backdrop {
		opacity: 0;
		backdrop-filter: blur(0px);
	}

	/* Content container */
	.dialog-content {
		min-width: min(300px, 90vw);
		position: relative;
	}

	.close-button {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0;
		border: none;
		border-radius: 50%;
		/* light chip so it stays visible over a dark event image */
		background: rgba(255, 255, 255, 0.75);
		color: black;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;

		&:hover {
			background: rgba(255, 255, 255, 0.95);
		}
	}
</style>
