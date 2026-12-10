<script lang="ts">
	import type { PageProps } from './$types';
	import { formatEventDate } from '#lib/agenda.ts';
	import { NEWSLETTER_ARCHIVE_LINK } from '../../constants';
	import PillButton from '../PillButton.svelte';

	const { data }: PageProps = $props();
	const latest = $derived(data.latest);

	const sentOn = $derived(
		latest?.sentAt
			? formatEventDate(latest.sentAt, { month: 'long', day: 'numeric', year: 'numeric' })
			: ''
	);

	/*
	 * The email is shown in a locked-down frame: no scripts run in it, and its
	 * links open in a new tab. The frame grows to the email's full height, so
	 * the page scrolls as one instead of the email scrolling in a box.
	 */
	const emailDocument = $derived(
		latest
			? `<!DOCTYPE html><base target="_blank"><style>html,body{overflow-x:hidden}</style>${latest.html}`
			: ''
	);

	function fitToContent(frame: HTMLIFrameElement) {
		let observer: ResizeObserver | undefined;
		let queued: ReturnType<typeof setTimeout> | undefined;

		/*
		 * The email's real height. Mailchimp emails stretch their outer page to
		 * fill the frame (height: 100%), so the page's own scroll height never
		 * drops below the frame's current height. Measure to the bottom of the
		 * email itself (Mailchimp's .templateContainer) instead, so the frame
		 * can shrink as well as grow.
		 */
		const contentHeight = (doc: Document) => {
			const email = doc.querySelector('.templateContainer') ?? doc.body?.firstElementChild;
			if (!email) return doc.documentElement.scrollHeight;
			const win = doc.defaultView!;
			const cell = email.closest('td');
			const below = cell ? parseFloat(win.getComputedStyle(cell).paddingBottom) || 0 : 0;
			return Math.ceil(email.getBoundingClientRect().bottom + win.scrollY + below);
		};

		const fit = () => {
			// a short timer, not an animation frame: those pause in background tabs
			clearTimeout(queued);
			queued = setTimeout(() => {
				const doc = frame.contentDocument;
				if (!doc?.documentElement) return;
				const height = contentHeight(doc);
				// only when it really changed, so resizing the frame can't feed back on itself
				if (Math.abs(frame.offsetHeight - height) > 1) frame.style.height = `${height}px`;
			}, 30);
		};

		const onLoad = () => {
			fit();
			const doc = frame.contentDocument;
			if (!doc) return;
			// images arriving later, and the email adapting to the width, change its height
			observer?.disconnect();
			observer = new ResizeObserver(fit);
			const email = doc.querySelector('.templateContainer');
			if (email) observer.observe(email);
			doc.querySelectorAll('img').forEach((img) => img.addEventListener('load', fit));
		};

		frame.addEventListener('load', onLoad);
		window.addEventListener('resize', fit);
		// the email may have finished loading before this ran
		const doc = frame.contentDocument;
		if (doc?.URL === 'about:srcdoc' && doc.readyState === 'complete') onLoad();
		return () => {
			clearTimeout(queued);
			frame.removeEventListener('load', onLoad);
			window.removeEventListener('resize', fit);
			observer?.disconnect();
		};
	}
</script>

<svelte:head>
	<title>Sturge Presbyterian Church - Newsletter</title>
	<meta
		name="description"
		content="This week's newsletter from Sturge Presbyterian Church in San Mateo."
	/>
</svelte:head>

<section class="hero">
	<div class="hero-inner">
		<div class="hero-top">
			<h1>latest newsletter</h1>
			<PillButton href={NEWSLETTER_ARCHIVE_LINK}>See all</PillButton>
		</div>
		{#if latest}
			<p class="issue">
				<span class="issue-title">{latest.title}</span>
				{#if sentOn}<span class="issue-date">Sent {sentOn}</span>{/if}
			</p>
		{/if}
	</div>
</section>

<div class="color-splash" aria-hidden="true">
	<div class="yellow"></div>
	<div class="green"></div>
</div>

<section class="email">
	{#if latest}
		<iframe
			title={latest.title}
			srcdoc={emailDocument}
			sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
			{@attach fitToContent}
		></iframe>
	{:else}
		<p class="empty">
			The newsletter couldn't be loaded right now.
			<a href={NEWSLETTER_ARCHIVE_LINK} target="_blank" rel="noopener noreferrer">
				See all newsletters
			</a>.
		</p>
	{/if}
</section>

<style>
	/* Same header band as /events */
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

	.hero-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
	}

	.issue {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1rem;
		margin: 0.75rem 0 0;

		.issue-title {
			font-size: 1rem;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.12em;
			color: var(--khaki);
		}

		.issue-date {
			font-size: 0.95rem;
			color: color-mix(in oklch, white, transparent 25%);
		}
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

	.email {
		/* full width up to 720px (in the layout's flex column, auto margins alone
		   would shrink it to the frame's default 300px) */
		width: 100%;
		max-width: 720px;
		margin: 0 auto;
		padding: 1.5rem 0 3rem;

		@media (min-width: 700px) {
			padding: 2.5rem 1rem 4rem;
		}

		iframe {
			display: block;
			width: 100%;
			/* replaced by the email's real height once it loads */
			height: 80vh;
			border: none;
			background: white;

			@media (min-width: 700px) {
				border-radius: var(--radius-md);
				box-shadow: 0 0.5rem 1.5rem rgb(93 72 60 / 0.12);
			}
		}
	}

	.empty {
		margin: 0;
		padding: 0 1rem;

		a {
			color: var(--deep-purple);
			font-weight: 600;
		}
	}
</style>
