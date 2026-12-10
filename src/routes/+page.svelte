<script lang="ts">
	import PhotoNode from './PhotoNode.svelte';

	import PillButton from './PillButton.svelte';
	import { processLink } from '#lib/utils.ts';
	import type { PageProps } from './$types';
	import LogoOnly from './LogoOnly.svelte';
	import ColorInheritLogo from './ColorInheritLogo.svelte';
	import Dialog from './Dialog.svelte';
	import EventCard from './EventCard.svelte';
	import EventDialogContent from './EventDialogContent.svelte';
	import { browser } from '$app/env';
	import {
		ENGLISH_ZOOM_LINK,
		ALL_CALENDAR_LINK,
		GOOGLE_MAPS_LINK,
		YOUTUBE_LINK,
		EMAIL_ACCESS_KEY,
		SERVICE_TIMES
	} from '../constants';
	import { asset } from '$app/paths';
	import { formatEventDate } from '#lib/agenda.ts';

	const { data }: PageProps = $props();
	const { events, hasFeatured, firstVideo } = data;
	// The banner and its pop-up only announce featured events
	const firstEvent = hasFeatured ? events[0] : undefined;

	let dialogRef: Dialog;

	const eventId = firstEvent ? `${firstEvent.summary}-${firstEvent.start}` : null;
	let shouldOpenDialog = false;
	if (browser && eventId) {
		const lastPoppedEvent = localStorage.getItem('lastPoppedEvent');

		shouldOpenDialog = lastPoppedEvent !== eventId;
		// Only show dialog if this is a different event than the last one shown
		if (shouldOpenDialog) {
			// Store this event as the last popped event
			localStorage.setItem('lastPoppedEvent', eventId);
		}
	}
</script>

<svelte:head>
	<title>Sturge Presbyterian Church - Home</title>
	<meta name="description" content="Sturge Presbyterian Church Home Page" />
</svelte:head>

<section>
	{#if firstEvent}
		<div class="banner">
			<div class="multiply-layer"></div>

			<div class="banner-content">
				Save the date: {formatEventDate(firstEvent.start, {
					year: 'numeric',
					month: 'long',
					day: 'numeric'
				})}: {firstEvent.summary}
				<PillButton
					size="responsive"
					onclick={() => {
						dialogRef.open();
					}}
				>
					Learn more
				</PillButton>
				<Dialog bind:this={dialogRef} defaultOpen={shouldOpenDialog}>
					<EventDialogContent event={firstEvent} />
				</Dialog>
			</div>
		</div>
	{/if}
	<section class="hero">
		<div class="hero-text">
			<h2>connect. grow. worship.</h2>
			<span>together in christ jesus.</span>
			<div class="zoom-button">
				<PillButton href={ENGLISH_ZOOM_LINK}>ENGLISH ZOOM</PillButton>
			</div>
		</div>
	</section>
	<section class="worship-times">
		<div class="worship-times-content">
			<h1>Sturge Presbyterian Church</h1>
			Join us for worship services on Sundays at<br />
			{SERVICE_TIMES.japanese}am Japanese &bull; {SERVICE_TIMES.english}am English
		</div>
		<div class="multiply-layer"></div>
	</section>
	<div class="cream-background">
		<section class="photo-nodes">
			<PhotoNode title="connect with us">
				{#snippet description()}
					<h4>ALL CHURCH EVENTS</h4>
					Come fellowship with us and celebrate our faith, cultures, history, and food!
				{/snippet}
				{#snippet img()}
					<img src={asset('images/connect.png')} alt="connect with us" width="3148" height="2204" />
				{/snippet}
			</PhotoNode>
			<PhotoNode title="grow with us" imgSide="right">
				{#snippet description()}
					<h4>MISSIONS + OUTREACH PROGRAMS</h4>
					Join us as we serve our local and global communities
					<div class="missions-button">
						<PillButton href={ALL_CALENDAR_LINK}>CALENDAR</PillButton>
					</div>
				{/snippet}
				{#snippet img()}
					<img src={asset('images/grow.png')} alt="grow with us" width="3404" height="2484" />
				{/snippet}
			</PhotoNode>
			<PhotoNode title="worship with us">
				{#snippet description()}
					<!-- same shape as the other sections: a short heading, then one sentence -->
					{#if SERVICE_TIMES.japanese === SERVICE_TIMES.english}
						<h4>SUNDAYS AT {SERVICE_TIMES.english} AM</h4>
						Join us each week for Japanese and English services.
					{:else}
						<h4>SUNDAY WORSHIP</h4>
						Join us each week for the {SERVICE_TIMES.japanese} AM Japanese service and the
						{SERVICE_TIMES.english} AM English service.
					{/if}
					<div class="service-buttons">
						<PillButton href={ENGLISH_ZOOM_LINK}>ENGLISH ZOOM</PillButton>
						<PillButton href={GOOGLE_MAPS_LINK}>DIRECTIONS</PillButton>
					</div>
				{/snippet}
				{#snippet img()}
					<img src={asset('images/worship.png')} alt="worship with us" width="3173" height="2157" />
				{/snippet}
			</PhotoNode>
		</section>
		<div class="bg-flower">
			<ColorInheritLogo />
		</div>
		<div class="color-splash">
			<div class="yellow"></div>
			<div class="green"></div>
		</div>
		<section class="upcoming-events">
			<div>
				<h1>{hasFeatured ? 'Featured Events' : 'Upcoming Events'}</h1>
				<PillButton href={processLink('/events')}>All Events</PillButton>
			</div>
			<ul>
				{#each events as event (`${event.summary}-${event.start}`)}
					<li>
						<EventCard {event} />
					</li>
				{/each}
			</ul>
		</section>
	</div>
	<section class="sermons">
		<div>
			<div class="sermon-header">
				<h1>Latest Sermon</h1>
				<PillButton href={YOUTUBE_LINK}>All sermons</PillButton>
			</div>
			<div class="sermon-video">
				<iframe
					width="100%"
					height="100%"
					src={`https://www.youtube.com/embed/${firstVideo?.id || 'Hbz8Slq6N5s'}`}
					title={firstVideo?.title ?? 'Latest sermon'}
					frameborder="0"
					allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
					allowfullscreen
				>
				</iframe>
				{#if firstVideo?.title}<span>{firstVideo.title}</span>{/if}
			</div>
		</div>
	</section>
	<section class="contact-us">
		<div class="contents">
			<div>
				<h1 id="contact-success">contact us</h1>
				<p>We'd love to hear from you!</p>
			</div>
			<form action="https://api.web3forms.com/submit" method="POST">
				<input placeholder="Name*" name="name" required />
				<input placeholder="Email*" name="email" required type="email" />
				<input placeholder="Phone*" name="phone" required type="tel" />
				<textarea placeholder="Questions" name="questions"></textarea>

				<input type="hidden" name="access_key" value={EMAIL_ACCESS_KEY} />
				<input type="hidden" name="subject" value="[sturge.com] Contact Request" />
				<input type="hidden" name="redirect" value={processLink('#contact-success')} />

				<button type="submit">Submit</button>
			</form>
			<div class="success">request received!</div>
		</div>
	</section>

	<section class="mission">
		<div class="mission-content">
			<div class="logo">
				<LogoOnly />
			</div>
			<div class="divider"></div>
			<div>
				<h2>our mission statement</h2>
				Bringing Asian believers together, while welcoming all into our family, to provide hope, support
				and service to local and global communities, in the name of Jesus Christ.
			</div>
		</div>
	</section>
</section>

<style lang="css">
	.banner {
		padding: 0.5rem 1rem;
		display: flex;
		align-items: center;
		justify-content: center;

		font-size: 0.7rem;

		@media (min-width: 700px) {
			font-size: 1rem;
			padding: 0.5rem 2rem;
		}

		background-color: var(--deep-purple);
		text-transform: uppercase;
		font-weight: 600;
		letter-spacing: 0.8px;
		color: white;

		position: relative;

		.multiply-layer {
			height: 130%;
			width: 100%;
			background-color: color-mix(in oklch, var(--deep-purple), transparent 40%);
			top: 0;
			position: absolute;
			pointer-events: none;
			left: 0;
			z-index: 1;
		}

		.banner-content {
			z-index: 2;
			display: flex;
			justify-content: center;
			align-items: center;
			gap: 0.5rem;
			position: relative;
		}
	}

	.hero {
		position: relative;
		background-image: url('../lib/images/bg-hero.png');
		background-size: cover;
		background-position: center;

		align-content: center;

		aspect-ratio: 3 / 2;
		@media (min-width: 700px) {
			aspect-ratio: 6 / 2;
		}

		/* in the flow under the tagline until the hero is tall enough (about
		   900px wide) for it to sit near the bottom without overlapping */
		.zoom-button {
			margin-top: 0.75rem;

			@media (min-width: 900px) {
				position: absolute;
				bottom: 3rem;
				margin-top: 0;
			}
		}

		.hero-text {
			--padding-x: 1rem;

			backdrop-filter: contrast(70%) blur(1px);
			width: 100%;
			height: 100%;

			padding: 0 var(--padding-x);

			display: flex;
			gap: 0.2rem;
			justify-content: center;
			align-items: center;
			flex-direction: column;

			color: white;

			h2 {
				font-size: 1.8rem;
				line-height: 1.5;
				margin: 0;

				@media (min-width: 700px) {
					font-size: 3rem;
				}
			}

			span {
				text-transform: uppercase;
				align-self: flex-start;
				align-self: auto;
			}
		}
	}

	.worship-times {
		position: relative;
		padding: 1rem;
		font-size: 0.8rem;

		.worship-times-content {
			position: relative;
			z-index: 1;
		}

		@media (min-width: 700px) {
			padding: 2rem;
			font-size: 1rem;

			br {
				display: none;
			}
		}

		h1 {
			margin: 0 0 0.3rem;

			font-size: 1.2rem;

			@media (min-width: 700px) {
				font-size: 1.6rem;
			}
		}

		background-color: var(--sand);
		color: white;
		text-align: center;

		a {
			color: currentColor;

			&:focus-visible,
			&:hover {
				text-decoration-thickness: 2px;
			}
		}

		.multiply-layer {
			width: 100%;
			background-color: color-mix(in oklch, var(--sand), transparent 40%);
			position: absolute;
			bottom: -2px;
			left: 0;
			height: 120%;
			z-index: 0;
			pointer-events: none;
		}
	}

	.cream-background {
		background-color: var(--cream);
		overflow: hidden;
		position: relative;

		.bg-flower {
			width: 90%;
			position: absolute;
			right: 0;
			transform: translate(150px, -50%);

			color: var(--light-cream);
		}
	}

	.color-splash {
		position: relative;
		z-index: 1;

		.green {
			background: color-mix(in oklch, var(--green), transparent 10%);
			width: 100%;
			height: 30px;
		}

		.yellow {
			background: color-mix(in oklch, var(--sand), transparent 10%);
			width: 100%;
			height: 15px;
		}
	}

	.photo-nodes {
		padding: 2rem 1rem;

		@media (min-width: 700px) {
			padding: 3rem 2rem;
		}
		justify-items: center;

		position: relative;
		z-index: 1;

		/* width/height attributes give the shape, so the space is held before the
		   photo loads; height: auto lets it scale to the column */
		img {
			width: 100%;
			height: auto;
		}
	}

	.missions-button {
		margin-top: 0.5rem;
		display: none;

		@media (min-width: 700px) {
			display: block;
		}
	}

	.upcoming-events {
		position: relative;
		z-index: 1;

		padding: 2rem;
		margin: 0 auto;
		max-width: 1000px;
		/* 1000px is the content width; padding sits outside it */
		box-sizing: content-box;

		> div:first-child {
			display: flex;
			align-items: center;
			width: 100%;
			justify-content: space-between;
			margin-bottom: 1.5rem;
		}

		h1 {
			margin: 0;
			font-size: 2rem;

			text-transform: lowercase;
		}

		ul {
			padding: 0;
			margin: 0;
			list-style: none;
			display: grid;
			justify-content: center;

			grid-template-columns: repeat(2, 1fr);
			gap: 1.5rem;

			@media (min-width: 700px) {
				gap: 3rem;
				grid-template-columns: repeat(3, 1fr);
			}
		}
	}

	.sermons {
		background: var(--khaki);
		position: relative;
		z-index: 1;

		.sermon-header {
			display: flex;
			justify-content: space-between;
			align-items: center;
			margin-bottom: 1.5rem;
		}

		.sermon-video {
			display: flex;
			flex-direction: column;
			align-items: center;

			aspect-ratio: 16 / 9;

			> span {
				margin-top: 0.5rem;
			}
		}

		> div {
			margin: 0 auto;
			padding: 1rem;
			max-width: 1000px;
			/* 1000px is the content width; padding sits outside it */
			box-sizing: content-box;

			@media (min-width: 700px) {
				padding: 2rem;
			}
		}

		h1 {
			margin: 0;
			font-size: 1.5rem;
			text-transform: lowercase;
			color: var(--deep-purple);
		}
	}

	.contact-us {
		background: var(--gray);

		.success {
			margin-top: 0.5rem;
			display: none;
		}

		&:has(#contact-success:target) {
			.success {
				display: block;
			}
		}

		.contents {
			margin: 0 auto;
			padding: 1rem;
			max-width: 1000px;
			/* 1000px is the content width; padding sits outside it */
			box-sizing: content-box;
			color: white;

			display: grid;
			align-items: center;
			gap: 0 3rem;

			@media (min-width: 700px) {
				padding: 2rem;
				grid-template-columns: 1fr auto;

				> div:first-child {
					grid-column: 2 / 3;
				}

				> form {
					margin-top: 0;
					grid-column: 1 / 2;
					grid-row: 1 / 2;
				}
			}
		}

		h1 {
			margin: 0;
			font-size: 3rem;
		}

		p {
			margin: 0.3rem 0;
			text-transform: uppercase;
			letter-spacing: 0.1rem;
			font-size: 0.7rem;
		}

		form {
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
			margin-top: 1rem;

			textarea,
			input {
				padding: 0.4rem;
				background-color: var(--light-gray);
				margin: 0;
				border: 0;
				border-radius: var(--radius-sm);
				resize: vertical;

				&::placeholder {
					font-size: 0.6rem;
					font-family: Lexend;
					color: black;
					text-transform: uppercase;
					font-weight: 700;
					transform: translateY(-0.25rem);
				}
			}

			button {
				background-color: var(--orange);
				padding: 0.5rem;
				border: none;
				border-radius: var(--radius-sm);
				color: white;

				font-size: 0.7rem;
				text-transform: uppercase;
				font-weight: 500;
				letter-spacing: 0.08rem;
			}
		}
	}

	@media (min-width: 700px) {
		.mission {
			text-align: left;

			.mission-content {
				flex-direction: row;
				gap: 3rem;
			}

			.divider {
				height: 7rem;
				border-right: 1px solid var(--deep-purple);
				border-bottom: none;
				width: 0px;
			}
		}
	}

	.mission {
		background: var(--light-cream);

		.mission-content {
			max-width: 1000px;
			/* 1000px is the content width; padding sits outside it */
			box-sizing: content-box;
			margin: 0 auto;
			padding: 2rem 1rem;

			display: flex;
			align-items: center;
			gap: 1rem;
		}

		@media (min-width: 700px) {
			padding: 2rem;
		}

		.logo {
			height: 5rem;
			width: 5rem;
			flex-shrink: 0;

			@media (min-width: 700px) {
				height: 7rem;
				width: 7rem;
			}
		}

		.divider {
			display: none;
		}

		.divider {
			height: 7rem;
			width: 0;
			max-width: 100%;
			border-right: 1px solid var(--deep-purple);
		}

		h2 {
			font-size: 1.5rem;
			margin: 0 0 0.25rem;
		}
	}

	h4 {
		margin: 0;
	}

	.service-buttons {
		display: none;
	}

	@media (min-width: 700px) {
		.service-buttons {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
			margin-top: 0.5rem;
		}
	}
</style>
