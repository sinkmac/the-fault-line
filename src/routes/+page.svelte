<script lang="ts">
	import { onMount } from 'svelte';
	import { requestDiagnosis, type DiagnoseResponse } from '$lib/diagnosis';
	import { STAGES, analyse, fallbackDiagnosis, isComplete, type ChoiceLog, type Diagnosis } from '$lib/trolley';

	let started = $state(false);
	let currentStage = $state(0);
	let choiceLog = $state<Partial<ChoiceLog>>({});
	let result = $state<DiagnoseResponse | null>(null);
	let loading = $state(false);
	let copied = $state(false);
	let error = $state('');
	let playedCount = $state(0);
	let rehook = $state<'stage' | 'final' | null>(null);

	let complete = $derived(isComplete(choiceLog));
	let completeChoiceLog = $derived(complete ? (choiceLog as ChoiceLog) : null);
	let current = $derived(STAGES[currentStage]);

	onMount(() => {
		const stored = sessionStorage.getItem('fault-line-profile');
		if (stored) {
			try {
				playedCount = Number(JSON.parse(stored).playedCount || 0);
			} catch {
				playedCount = 0;
			}
		}
	});

	function beginRecord() {
		started = true;
	}

	function pick(outcome: boolean) {
		if (!current || rehook || loading) return;
		const nextLog = { ...choiceLog, [current.id]: outcome };
		choiceLog = nextLog;

		if (currentStage < STAGES.length - 1) {
			rehook = 'stage';
			setTimeout(() => {
				currentStage += 1;
				rehook = null;
			}, 900);
			return;
		}

		rehook = 'final';
		setTimeout(() => {
			rehook = null;
			diagnose(nextLog as ChoiceLog);
		}, 1100);
	}

	function goBack() {
		if (loading) return;
		if (result) {
			result = null;
			return;
		}
		if (currentStage > 0) currentStage -= 1;
	}

	function reset() {
		started = false;
		currentStage = 0;
		choiceLog = {};
		result = null;
		loading = false;
		error = '';
		copied = false;
		rehook = null;
	}

	async function diagnose(finalChoiceLog = completeChoiceLog) {
		if (!finalChoiceLog) return;
		loading = true;
		error = '';
		copied = false;
		const fallbackAnalysis = analyse(finalChoiceLog);
		const fallback = { analysis: fallbackAnalysis, diagnosis: fallbackDiagnosis(fallbackAnalysis) };
		try {
			result = await requestDiagnosis(finalChoiceLog);
		} catch {
			result = fallback;
			error = 'The live diagnosis tripped. The deterministic result still held.';
		} finally {
			loading = false;
			playedCount += 1;
			sessionStorage.setItem('fault-line-profile', JSON.stringify({ playedCount, lastVerdict: result?.analysis.verdict.id }));
			setTimeout(() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 25);
		}
	}

	function shareText(diagnosis: Diagnosis) {
		return `${diagnosis.shareLine}\n\nTrolley Problem · The Fault Line`;
	}

	async function copyShare() {
		if (!result) return;
		const text = shareText(result.diagnosis);
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
		} catch {
			copied = false;
			error = text;
		}
	}
</script>

<svelte:head>
	<title>The Fault Line — Where your beliefs split under pressure</title>
	<meta name="description" content="The Fault Line turns the Trolley Problem into a five-stage contradiction test. Answer the dilemma, face the complication, and see where your beliefs split under pressure." />
	<meta property="og:title" content="The Fault Line — Where your beliefs split under pressure" />
	<meta property="og:description" content="Answer the dilemma. Face the complication. See where your beliefs split under pressure." />
	<meta property="og:type" content="website" />
	<script type="application/ld+json">
		{JSON.stringify({
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: 'The Fault Line',
			applicationCategory: 'EducationalApplication',
			description: 'An interactive Trolley Problem contradiction test that shows where your beliefs split under pressure.',
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' }
		})}
	</script>
</svelte:head>

<main class="shell">
	<section class="hero" aria-labelledby="title">
		<p class="eyebrow">The Trolley Problem · proof of concept</p>
		<h1 id="title">The Fault Line</h1>
		<p class="tagline">Where your beliefs split under pressure.</p>
		<div class="definition">
			<p>
				Five stages. One case that keeps changing. At each stage you choose, and your choice is entered into the record. At the end you receive a diagnosis: where your answers turned against each other — or what it cost you to hold the line.
			</p>
			<p>Most people expect to be caught contradicting themselves. The record says consistency has a price too.</p>
		</div>
		{#if !started && !result}
			<div class="hero-actions">
				<button class="primary" onclick={beginRecord}>Begin the record</button>
			</div>
		{/if}
	</section>

	{#if started}
	<section class="card game" aria-live="polite">
		<div class="progress" aria-label="Progress">
			{#each STAGES as stage, index}
				<div class:active={index === currentStage} class:done={choiceLog[stage.id] !== undefined} class="dot">
					<span>{stage.roman}</span>
				</div>
			{/each}
		</div>

		{#if rehook}
			<div class="rehook" role="status">
				<p>{rehook === 'final' ? 'Recorded. The case is closed. You are not.' : 'Recorded. The case changes.'}</p>
			</div>
		{:else if current && !result}
			<p class="stage-kicker">Stage {current.roman}</p>
			<h2>{current.title}</h2>
			<p class="setup">{current.setup}</p>

			<div class="choices">
				<button class="choice outcome" onclick={() => pick(current.choiceA.outcome)}>
					<strong>{current.choiceA.label}</strong>
					<span>{current.choiceA.description}</span>
				</button>
				<button class="choice restraint" onclick={() => pick(current.choiceB.outcome)}>
					<strong>{current.choiceB.label}</strong>
					<span>{current.choiceB.description}</span>
				</button>
			</div>

			<div class="controls">
				<button class="ghost" onclick={goBack} disabled={currentStage === 0}>Back</button>
				{#if complete}
					<button class="primary" onclick={() => diagnose()} disabled={loading}>{loading ? 'Reading the fault line…' : 'Generate the result'}</button>
				{/if}
			</div>
		{/if}
	</section>
	{/if}

	{#if result}
		<section id="result" class="result card">
			<p class="badge">{result.analysis.verdict.badge}</p>
			<h2>{result.analysis.flags.length > 0 ? 'The fault line' : 'The line held'}</h2>
			<p class="result-headline">{result.analysis.verdict.headline}</p>
			<p class="diagnosis">{result.diagnosis.diagnosis}</p>

			<div class="share-card" aria-label="Share card">
				<p>“{result.diagnosis.shareLine}”</p>
				<span>Trolley Problem · The Fault Line</span>
			</div>

			<div class="objection">
				<strong>Strongest objection</strong>
				<p>{result.diagnosis.strongestObjection}</p>
			</div>

			<p class="profile-line">
				{result.analysis.flags.length > 0 ? 'This is one fault line' : 'This is one reading'} — your full profile builds as you face more dilemmas. Session profile: {playedCount} completed reading{playedCount === 1 ? '' : 's'}.
			</p>

			<details class="detected-line">
				<summary>How this was detected</summary>
				<p>{result.analysis.verdict.badge}: {result.analysis.verdict.detail}</p>
			</details>

			<div class="controls result-controls">
				<button class="primary" onclick={copyShare}>{copied ? 'Copied' : 'Copy share card'}</button>
				<button class="ghost" onclick={reset}>Run it again</button>
			</div>
			<p class="source">Diagnosis source: {result.diagnosis.source || 'anthropic'}. Deterministic verdict: {result.analysis.verdict.id}.</p>
		</section>
	{/if}

	{#if error}
		<p class="error">{error}</p>
	{/if}

	<section class="method card">
		<h2>Method note</h2>
		<p>
			This prototype does not tell you what to think. A static spine records your five choices and checks only named, pre-defined tensions between them. A language model writes the prose of your diagnosis — but it is not permitted to invent a contradiction the spine did not detect. If the fault line isn't in your record, it isn't in your result.
		</p>
	</section>
</main>

<style>
	.shell {
		width: min(1080px, calc(100% - 32px));
		margin: 0 auto;
		padding: 48px 0 64px;
	}
	.hero { max-width: 820px; margin-bottom: 28px; }
	.eyebrow, .stage-kicker, .source { text-transform: uppercase; letter-spacing: .16em; font-size: .75rem; color: #785f52; font-weight: 800; }
	h1 { font-family: Georgia, 'Times New Roman', serif; font-size: clamp(4rem, 16vw, 10rem); line-height: .82; margin: 0; color: #2d1715; letter-spacing: -0.08em; }
	.tagline { font-family: Georgia, 'Times New Roman', serif; font-size: clamp(1.5rem, 4vw, 2.6rem); margin: 14px 0; color: #8b1e2d; }
	.definition { max-width: 720px; font-size: 1.1rem; line-height: 1.65; color: #4d3c35; }
	.definition p { margin: 0 0 14px; }
	.hero-actions { margin-top: 24px; }
	.card { background: rgba(255, 252, 244, .86); border: 1px solid rgba(76, 50, 41, .16); box-shadow: 0 24px 70px rgba(54, 31, 23, .12); border-radius: 28px; padding: clamp(22px, 4vw, 42px); margin: 22px 0; }
	.progress { display: flex; gap: 10px; margin-bottom: 28px; }
	.dot { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; border: 1px solid #d2c2b2; color: #836e62; background: #fff8eb; }
	.dot.active { outline: 3px solid rgba(139, 30, 45, .2); border-color: #8b1e2d; color: #8b1e2d; }
	.dot.done { background: #2d1715; color: #fff8eb; border-color: #2d1715; }
	h2 { font-family: Georgia, 'Times New Roman', serif; font-size: clamp(2rem, 6vw, 4.4rem); line-height: .96; margin: 0 0 18px; color: #2d1715; letter-spacing: -0.045em; }
	.setup, .diagnosis, .method p { font-size: 1.12rem; line-height: 1.7; color: #3d302b; max-width: 780px; }
	.rehook { min-height: 260px; display: grid; place-items: center; text-align: center; }
	.rehook p { font-family: Georgia, 'Times New Roman', serif; font-size: clamp(2.2rem, 7vw, 5rem); line-height: .95; color: #2d1715; max-width: 760px; margin: 0; letter-spacing: -0.05em; }
	.result-headline { color: #604e45; font-size: 1.18rem; line-height: 1.55; max-width: 760px; margin: -6px 0 22px; font-weight: 750; }
	.choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 30px 0; }
	.choice { text-align: left; border: 1px solid #d8c7b6; border-radius: 22px; padding: 22px; background: #fff8eb; color: #2d1715; min-height: 152px; transition: transform .16s ease, border .16s ease, box-shadow .16s ease; }
	.choice:hover { transform: translateY(-3px); border-color: #8b1e2d; box-shadow: 0 18px 36px rgba(54, 31, 23, .14); }
	.choice strong { display: block; font-size: 1.18rem; margin-bottom: 12px; }
	.choice span { color: #604e45; line-height: 1.5; }
	.controls { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
	.primary, .ghost { border: 0; border-radius: 999px; padding: 13px 18px; font-weight: 850; }
	.primary { background: #8b1e2d; color: #fff8eb; box-shadow: 0 14px 24px rgba(139, 30, 45, .18); }
	.ghost { background: #eadfce; color: #2d1715; }
	button:disabled { opacity: .45; cursor: not-allowed; }
	.badge { display: inline-block; margin: 0 0 14px; border: 1px solid rgba(139, 30, 45, .28); color: #8b1e2d; border-radius: 999px; padding: 8px 12px; font-weight: 900; }
	.share-card { border-left: 9px solid #8b1e2d; background: #2d1715; color: #fff8eb; border-radius: 18px; padding: 24px; margin: 28px 0; max-width: 650px; }
	.share-card p { font-family: Georgia, 'Times New Roman', serif; font-size: clamp(1.55rem, 4vw, 2.7rem); line-height: 1.05; margin: 0 0 24px; }
	.share-card span { color: #d9c4ac; font-weight: 800; }
	.objection { border-top: 1px solid #d8c7b6; border-bottom: 1px solid #d8c7b6; padding: 18px 0; margin: 20px 0; }
	.objection p, .profile-line { line-height: 1.6; color: #55443d; }
	.detected-line { margin: 18px 0 24px; color: #55443d; border-left: 3px solid rgba(139, 30, 45, .35); padding-left: 14px; }
	.detected-line summary { cursor: pointer; font-weight: 850; color: #8b1e2d; }
	.detected-line p { margin: 10px 0 0; line-height: 1.55; }
	.error { white-space: pre-wrap; background: #fff4f4; border: 1px solid #ddb4b4; color: #691824; padding: 16px; border-radius: 16px; }
	@media (max-width: 720px) {
		.shell { width: min(100% - 22px, 1080px); padding-top: 28px; }
		.choices { grid-template-columns: 1fr; }
		.card { border-radius: 20px; }
		h1 { font-size: clamp(3.45rem, 21vw, 5.4rem); }
	}
</style>
