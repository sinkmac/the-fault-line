import type { PageLoad } from './$types';

export const prerender = true;

export const load: PageLoad = () => ({
	seo: {
		title: 'The Fault Line — Where your beliefs split under pressure',
		description:
			'The Fault Line turns the Trolley Problem into a five-stage contradiction test. Answer the dilemma, face the complication, and see where your beliefs split under pressure.'
	}
});
