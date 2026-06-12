import { describe, expect, it } from 'vitest';
import { analyse, fallbackDiagnosis, type ChoiceLog } from './trolley';

const log = (choiceLog: ChoiceLog) => choiceLog;

describe('analyse', () => {
	it('prioritises promise then love contradiction over later lower-priority flags', () => {
		const result = analyse(
			log({ lever: true, push: false, promise: true, love: false, designer: true })
		);

		expect(result.verdict.id).toBe('proximity-over-outcome');
		expect(result.flags.map((flag) => flag.id)).toContain('contact-limit');
	});

	it('detects the familiar contact limit but only after cross-stage priority rules', () => {
		const result = analyse(
			log({ lever: true, push: false, promise: false, love: true, designer: false })
		);

		expect(result.verdict.id).toBe('contact-limit');
	});

	it('detects a loyalty exception across push and love', () => {
		const result = analyse(
			log({ lever: false, push: true, promise: true, love: false, designer: false })
		);

		expect(result.verdict.id).toBe('proximity-over-outcome');
		expect(result.flags.map((flag) => flag.id)).toContain('loyalty-exception');
	});

	it('respects an all-outcome user without inventing contradiction', () => {
		const result = analyse(
			log({ lever: true, push: true, promise: true, love: true, designer: true })
		);

		expect(result.flags).toHaveLength(0);
		expect(result.verdict.id).toBe('unflinching');
		expect(fallbackDiagnosis(result).diagnosis).toContain('No contradiction detected');
	});

	it('respects an all-non-interference user without inventing contradiction', () => {
		const result = analyse(
			log({ lever: false, push: false, promise: false, love: false, designer: false })
		);

		expect(result.flags).toHaveLength(0);
		expect(result.verdict.id).toBe('bystanders-ethic');
		expect(fallbackDiagnosis(result).diagnosis).toContain('refuses every instrument');
	});

	it('uses the specified instrument-refusal path for maximising then refusing responsibility', () => {
		const result = analyse(
			log({ lever: true, push: true, promise: true, love: true, designer: false })
		);

		expect(result.verdict.id).toBe('instrument-refusal');
	});
});
