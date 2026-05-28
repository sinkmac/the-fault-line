import { analyse, fallbackDiagnosis, type Analysis, type ChoiceLog, type Diagnosis } from './trolley';

export type DiagnoseResponse = {
	analysis: Analysis;
	diagnosis: Diagnosis;
};

export async function requestDiagnosis(choiceLog: ChoiceLog): Promise<DiagnoseResponse> {
	const localAnalysis = analyse(choiceLog);
	try {
		const response = await fetch('/.netlify/functions/diagnose', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ choiceLog, analysis: localAnalysis })
		});
		if (!response.ok) throw new Error(`diagnose ${response.status}`);
		const payload = (await response.json()) as DiagnoseResponse;
		if (!payload?.diagnosis?.diagnosis || !payload?.diagnosis?.shareLine || !payload?.analysis?.verdict) {
			throw new Error('diagnose payload incomplete');
		}
		return payload;
	} catch {
		return { analysis: localAnalysis, diagnosis: fallbackDiagnosis(localAnalysis) };
	}
}
