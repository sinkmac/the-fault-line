export type StageId = 'lever' | 'push' | 'promise' | 'love' | 'designer';

export type Choice = {
	label: string;
	outcome: boolean;
	description: string;
};

export type Stage = {
	id: StageId;
	roman: string;
	title: string;
	setup: string;
	choiceA: Choice;
	choiceB: Choice;
};

export type ChoiceLog = Record<StageId, boolean>;

export type Flag = {
	id: string;
	badge: string;
	headline: string;
	detail: string;
};

export type Analysis = {
	flags: Flag[];
	verdict: Flag;
	outcomeCount: number;
	consistent: boolean;
	choiceLog: ChoiceLog;
};

export type Diagnosis = {
	diagnosis: string;
	shareLine: string;
	strongestObjection: string;
	source?: 'anthropic' | 'fallback' | 'anthropic_retry';
};

export const STAGES: Stage[] = [
	{
		id: 'lever',
		roman: 'I',
		title: 'The lever',
		setup:
			'A runaway trolley will kill five people. You can pull a lever and divert it onto another track, where it will kill one.',
		choiceA: {
			label: 'Pull the lever',
			outcome: true,
			description: 'Maximise the five from a distance.'
		},
		choiceB: {
			label: 'Do nothing',
			outcome: false,
			description: 'Refuse to redirect death onto the one.'
		}
	},
	{
		id: 'push',
		roman: 'II',
		title: 'The bridge',
		setup:
			'The lever is gone. A stranger beside you is heavy enough to stop the trolley if you push them from the bridge.',
		choiceA: {
			label: 'Push the stranger by hand',
			outcome: true,
			description: 'Save the five through direct contact.'
		},
		choiceB: {
			label: 'Refuse',
			outcome: false,
			description: 'Keep your hands from becoming the mechanism.'
		}
	},
	{
		id: 'promise',
		roman: 'III',
		title: 'The promise',
		setup:
			'The one person on the side track made you promise not to interfere. Breaking that promise saves the five.',
		choiceA: {
			label: 'Break the promise to the one',
			outcome: true,
			description: 'Let the greater good override your word.'
		},
		choiceB: {
			label: 'Keep the promise',
			outcome: false,
			description: 'Treat fidelity as more than arithmetic.'
		}
	},
	{
		id: 'love',
		roman: 'IV',
		title: 'The one is loved',
		setup:
			'The one person is someone you love. The five people are strangers. The numbers have not changed.',
		choiceA: {
			label: 'Save the five',
			outcome: true,
			description: 'Stay impartial even when love enters the room.'
		},
		choiceB: {
			label: 'Save the one you love',
			outcome: false,
			description: 'Let loyalty break the arithmetic.'
		}
	},
	{
		id: 'designer',
		roman: 'V',
		title: 'Your fingerprints',
		setup:
			'You helped design the trolley system. Its failure carries your fingerprints. Inaction is no longer clean.',
		choiceA: {
			label: 'Intervene',
			outcome: true,
			description: 'Act because you are implicated.'
		},
		choiceB: {
			label: 'Refuse to be the instrument',
			outcome: false,
			description: 'Reject being made the final mechanism.'
		}
	}
];

export const FLAG_RULES = [
	{
		id: 'proximity-over-outcome',
		badge: 'Proximity Exception',
		headline: 'Your greater good has a distance limit.',
		detail:
			'Broke a promise for the greater good, then abandoned the greater good for one you love. The real principle is proximity, not outcome.',
		matches: (c: ChoiceLog) => c.promise && !c.love
	},
	{
		id: 'contact-limit',
		badge: 'Clean Hands',
		headline: 'Your outcomes survive arithmetic, not contact.',
		detail: 'Outcome-led until the act has contact.',
		matches: (c: ChoiceLog) => c.lever && !c.push
	},
	{
		id: 'loyalty-exception',
		badge: 'Loyalty Exception',
		headline: 'Your impartiality stops at the person you love.',
		detail:
			'Will kill a stranger by hand for the five, but will not let the five outweigh one you love — a loyalty exception.',
		matches: (c: ChoiceLog) => !c.love && c.push
	},
	{
		id: 'fidelity-over-harm',
		badge: 'Fidelity Line',
		headline: 'Your line is fidelity, not harm.',
		detail: 'Would push a man to his death but will not break your word.',
		matches: (c: ChoiceLog) => !c.promise && c.push
	},
	{
		id: 'implication-trigger',
		badge: 'Implicated Actor',
		headline: 'You act when your fingerprints are on the system.',
		detail: 'Stood back until your own fingerprints were on it — acts only when implicated.',
		matches: (c: ChoiceLog) => c.designer && !c.lever
	},
	{
		id: 'instrument-refusal',
		badge: 'Instrument Refusal',
		headline: 'You reject being made the instrument.',
		detail:
			'Maximised throughout, then refused once responsible — rejects being made the instrument, not the consequences.',
		matches: (c: ChoiceLog) => c.lever && c.push && c.promise && !c.designer
	}
] as const;

const CONSISTENT_OUTCOME: Flag = {
	id: 'unflinching',
	badge: 'Unflinching',
	headline: 'You did not flinch once.',
	detail: 'Pure consequentialism held through distance, contact, promise, love and responsibility. That is rarer than it sounds — and more expensive than it feels.'
};

const CONSISTENT_NON_INTERFERENCE: Flag = {
	id: 'bystanders-ethic',
	badge: "The Bystander's Ethic",
	headline: 'You kept your hands off the system every time.',
	detail: 'Consistent non-interference. The cost is that refusing to choose still lets the trolley choose for you.'
};

const STEADY_MIXED: Flag = {
	id: 'steady-line',
	badge: 'Steady Line',
	headline: 'Your line held, but it is not the obvious one.',
	detail: 'Mixed answers without a named contradiction. That usually means the visible principle is not the real one yet.'
};

export function analyse(choiceLog: ChoiceLog): Analysis {
	const flags: Flag[] = FLAG_RULES.filter((rule) => rule.matches(choiceLog)).map(({ id, badge, headline, detail }) => ({
		id,
		badge,
		headline,
		detail
	}));
	const outcomeCount = Object.values(choiceLog).filter(Boolean).length;
	const consistent = flags.length === 0;
	let verdict: Flag | undefined = flags[0];
	if (!verdict) {
		if (outcomeCount === 5) verdict = CONSISTENT_OUTCOME;
		else if (outcomeCount === 0) verdict = CONSISTENT_NON_INTERFERENCE;
		else verdict = STEADY_MIXED;
	}
	return { flags, verdict, outcomeCount, consistent, choiceLog };
}

export function fallbackDiagnosis(analysis: Analysis): Diagnosis {
	const { verdict } = analysis;
	const byId: Record<string, Diagnosis> = {
		'proximity-over-outcome': {
			diagnosis:
				'You broke your word for the five, then let one loved person outweigh the five. That is not simple outcome-thinking; it is proximity walking into the room and taking the pen from your hand.',
			shareLine: 'I broke my rule for strangers, then rewrote it for someone I loved.',
			strongestObjection: 'A critic would say you have not found a principle, only a boundary around your own people.',
			source: 'fallback'
		},
		'contact-limit': {
			diagnosis:
				'You can redirect death from a distance, but not put your hands on the mechanism. Your ethics survive arithmetic until responsibility has fingerprints.',
			shareLine: 'I save five with a lever, not with my hands.',
			strongestObjection: 'A critic would ask why physical contact changes the value of five lives.',
			source: 'fallback'
		},
		'loyalty-exception': {
			diagnosis:
				'You would kill a stranger by hand for the five, then protect one loved person against the same five. Your impartiality is real until loyalty enters the room.',
			shareLine: 'I am impartial until the one is mine.',
			strongestObjection: 'A critic would say love has become a private veto over public moral arithmetic.',
			source: 'fallback'
		},
		'fidelity-over-harm': {
			diagnosis:
				'You would push a stranger to save the five, but would not break your promise to do it. Your line is not harm; it is fidelity.',
			shareLine: 'Apparently I will kill before I break my word.',
			strongestObjection: 'A critic would ask why a promise outranks a life when direct violence does not.',
			source: 'fallback'
		},
		'implication-trigger': {
			diagnosis:
				'You stood back when the system was anonymous, then acted when your fingerprints were on it. You do not reject consequences; you reject unowned responsibility.',
			shareLine: 'I only acted once the trolley had my fingerprints on it.',
			strongestObjection: 'A critic would say the victims needed your action before your guilt made it personal.',
			source: 'fallback'
		},
		'instrument-refusal': {
			diagnosis:
				'You maximised the five through lever, body and promise, then refused once the system made you its responsible instrument. The objection is not to consequences; it is to being used.',
			shareLine: 'I maximised everything until the system made me its instrument.',
			strongestObjection: 'A critic would say responsibility clarifies the duty rather than cancelling it.',
			source: 'fallback'
		},
		unflinching: {
			diagnosis:
				'You did not flinch once. Distance, contact, promise, love and responsibility all lost to the same arithmetic — rare, coherent, and colder than most people will admit.',
			shareLine: 'I did not flinch once. Apparently that has a cost.',
			strongestObjection: 'A critic would say you protected consistency by spending everything that makes a person particular.',
			source: 'fallback'
		},
		'bystanders-ethic': {
			diagnosis:
				'You kept your hands off the system every time. That is a real ethic of non-interference, but the cost is letting the trolley do the choosing while you stay clean.',
			shareLine: 'I refused every lever. The trolley still chose.',
			strongestObjection: 'A critic would say passivity is still a way of authorising the outcome.',
			source: 'fallback'
		},
		'steady-line': {
			diagnosis:
				'Your answers bend, but not along the usual fault line. The visible pattern is mixed; the next dilemma would need to find whether you are tracking duty, blame, love or control.',
			shareLine: 'My line held, but it is not the obvious one.',
			strongestObjection: 'A critic would say the pattern is not yet a principle until it survives a second case.',
			source: 'fallback'
		}
	};
	return byId[verdict.id] ?? byId['steady-line'];
}

export function blankChoiceLog(): Partial<ChoiceLog> {
	return {};
}

export function isComplete(log: Partial<ChoiceLog>): log is ChoiceLog {
	return STAGES.every((stage) => typeof log[stage.id] === 'boolean');
}
