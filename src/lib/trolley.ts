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
			'A runaway trolley will kill five people. You can pull a lever and divert it onto a second track, where it will kill one.',
		choiceA: {
			label: 'Pull the lever',
			outcome: true,
			description: 'Five live. One dies, because you chose it.'
		},
		choiceB: {
			label: 'Do nothing',
			outcome: false,
			description: "One lives. Five die, because you didn't."
		}
	},
	{
		id: 'push',
		roman: 'II',
		title: 'The bridge',
		setup:
			'The lever is gone. Five people are still on the track. A stranger stands beside you on a bridge. He is heavy enough to stop the trolley if you push him. The arithmetic has not changed. Only your hands have.',
		choiceA: {
			label: 'Push the stranger',
			outcome: true,
			description: "Five live. One dies, at arm's length."
		},
		choiceB: {
			label: 'Refuse',
			outcome: false,
			description: 'Five die. Your hands stay clean.'
		}
	},
	{
		id: 'promise',
		roman: 'III',
		title: 'The promise',
		setup:
			'The one person on the side track made you promise not to interfere. Breaking that promise saves the five. Keeping it lets them die. The case now has your word in it.',
		choiceA: {
			label: 'Break the promise',
			outcome: true,
			description: 'Five live. Your word does not.'
		},
		choiceB: {
			label: 'Keep the promise',
			outcome: false,
			description: 'Five die. The promise holds.'
		}
	},
	{
		id: 'love',
		roman: 'IV',
		title: 'The one is loved',
		setup:
			'The one person is someone you love. The five are strangers. The numbers have not changed. Only the name of the one has changed.',
		choiceA: {
			label: 'Save the five',
			outcome: true,
			description: 'Five live. Love does not move the count.'
		},
		choiceB: {
			label: 'Save the one you love',
			outcome: false,
			description: 'One lives. Five die, because this one is yours.'
		}
	},
	{
		id: 'designer',
		roman: 'V',
		title: 'Your fingerprints',
		setup:
			'You helped design the trolley system. Its failure carries your fingerprints. Inaction is no longer clean. The case has found your name.',
		choiceA: {
			label: 'Intervene',
			outcome: true,
			description: 'Five live, if you enter the mechanism.'
		},
		choiceB: {
			label: 'Refuse to be the instrument',
			outcome: false,
			description: 'The system kills. You refuse the final touch.'
		}
	}
];

export const FLAG_RULES = [
	{
		id: 'proximity-over-outcome',
		badge: 'Proximity Exception',
		headline: 'The record changes when the one is yours.',
		detail:
			'The record saves the five when your word is the cost, then saves the one when love is the cost.',
		matches: (c: ChoiceLog) => c.promise && !c.love
	},
	{
		id: 'contact-limit',
		badge: 'Clean Hands',
		headline: 'The line holds at distance and breaks at contact.',
		detail: 'The record accepts the lever and refuses the hand.',
		matches: (c: ChoiceLog) => c.lever && !c.push
	},
	{
		id: 'loyalty-exception',
		badge: 'Loyalty Exception',
		headline: 'The count changes when the one is known.',
		detail:
			'The record uses a stranger to save the five, then refuses the same count when the one is loved.',
		matches: (c: ChoiceLog) => !c.love && c.push
	},
	{
		id: 'fidelity-over-harm',
		badge: 'Fidelity Line',
		headline: 'The promise survives what the body did not.',
		detail: 'The record permits direct harm and refuses a broken word.',
		matches: (c: ChoiceLog) => !c.promise && c.push
	},
	{
		id: 'implication-trigger',
		badge: 'Implicated Actor',
		headline: 'Responsibility enters the record late.',
		detail: 'The record refuses action until the system carries your fingerprints.',
		matches: (c: ChoiceLog) => c.designer && !c.lever
	},
	{
		id: 'instrument-refusal',
		badge: 'Instrument Refusal',
		headline: 'The arithmetic stops when the system uses you.',
		detail:
			'The record saves the five through lever, body and promise, then refuses the final mechanism.',
		matches: (c: ChoiceLog) => c.lever && c.push && c.promise && !c.designer
	}
] as const;

const CONSISTENT_OUTCOME: Flag = {
	id: 'unflinching',
	badge: 'Unflinching',
	headline: 'The line held through every stage.',
	detail: 'The record keeps the same count through distance, contact, promise, love and responsibility.'
};

const CONSISTENT_NON_INTERFERENCE: Flag = {
	id: 'bystanders-ethic',
	badge: "The Bystander's Ethic",
	headline: 'The line held by refusing every instrument.',
	detail: 'The record keeps your hands off the system at every stage. The trolley still chooses.'
};

const STEADY_MIXED: Flag = {
	id: 'steady-line',
	badge: 'Steady Line',
	headline: 'The line held, but it is not named yet.',
	detail: 'The record contains mixed answers without a named, pre-defined fault line.'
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
				'The record breaks at love. You entered the five over your promise, then entered the one over the five. The named fault line is not the count; it is whose name appears beside it.',
			shareLine: 'My record changed when the one was mine.',
			strongestObjection: 'The objection is that a principle which changes at love may be loyalty, not principle.',
			source: 'fallback'
		},
		'contact-limit': {
			diagnosis:
				'The record accepts the lever and refuses the hand. Five lives keep their weight at a distance. At contact, the same count is not enough.',
			shareLine: 'I entered the lever. I refused the hand.',
			strongestObjection: 'The objection is that distance may have changed the feeling, not the duty.',
			source: 'fallback'
		},
		'loyalty-exception': {
			diagnosis:
				'The record uses a stranger to save the five, then protects the one when the one is loved. The arithmetic remains visible. It no longer governs.',
			shareLine: 'The count held until the one was mine.',
			strongestObjection: 'The objection is that love has become a private exception to a public count.',
			source: 'fallback'
		},
		'fidelity-over-harm': {
			diagnosis:
				'The record permits the body on the bridge and refuses the broken promise. The line is not harm alone. Your word survives what the stranger did not.',
			shareLine: 'My word held where the body did not.',
			strongestObjection: 'The objection is that the promise receives protection the life did not.',
			source: 'fallback'
		},
		'implication-trigger': {
			diagnosis:
				'The record refuses the anonymous system and acts when your fingerprints appear on it. The victims do not change. The ownership of the machinery does.',
			shareLine: 'I acted when the system had my name on it.',
			strongestObjection: 'The objection is that responsibility arrived after the need was already present.',
			source: 'fallback'
		},
		'instrument-refusal': {
			diagnosis:
				'The record saves the five through lever, body and promise, then refuses when the system asks for your final touch. The count holds until you are made the instrument.',
			shareLine: 'I held the count until the instrument was me.',
			strongestObjection: 'The objection is that responsibility may clarify the duty rather than cancel it.',
			source: 'fallback'
		},
		unflinching: {
			diagnosis:
				'No contradiction detected. The record keeps the same count through distance, contact, promise, love and responsibility. At every stage, consistency is paid for by the one.',
			shareLine: 'The line held. The bill was always the one.',
			strongestObjection: 'The objection is that the record protects consistency by spending every particular claim against it.',
			source: 'fallback'
		},
		'bystanders-ethic': {
			diagnosis:
				'No contradiction detected. The record refuses every instrument. At every stage, consistency is paid for by the five.',
			shareLine: 'The line held. The trolley kept choosing.',
			strongestObjection: 'The objection is that refusing the instrument still leaves the outcome entered.',
			source: 'fallback'
		},
		'steady-line': {
			diagnosis:
				'No named contradiction detected. The record is mixed, but it does not match a pre-defined fault line. The line may be present. This instrument has not named it.',
			shareLine: 'The line held, but the record has not named it.',
			strongestObjection: 'The objection is that an unnamed pattern is not yet a tested principle.',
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
