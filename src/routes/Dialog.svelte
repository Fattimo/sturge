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
	 * Close the dialog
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
			dialog.close();
		}
	}

	/**
	 * Handle escape key (native behavior, but we can add custom logic if needed)
	 */
	function handleClose() {
		// You can add custom close logic here if needed
	}
</script>

<dialog
	bind:this={dialog}
	onclick={handleBackdropClick}
	onclose={handleClose}
	class="dialog"
	tabindex="-1"
>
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

	/* Closed state */
	.dialog:not([open]) {
		opacity: 0;
	}

	/* Open state */
	.dialog[open] {
		opacity: 1;
	}

	/* Starting style for animation from display: none */
	@starting-style {
		.dialog[open] {
			opacity: 0;
		}
	}

	/* Dialog base styles */
	.dialog {
		padding: 0;
		border: none;
		border-radius: 12px;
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

	/* Backdrop closed state */
	.dialog:not([open])::backdrop {
		opacity: 0;
		backdrop-filter: blur(0px);
	}

	/* Backdrop open state */
	.dialog[open]::backdrop {
		opacity: 0.35;
		backdrop-filter: blur(4px);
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
