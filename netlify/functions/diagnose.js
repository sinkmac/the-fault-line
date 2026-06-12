const STAGES = ['lever', 'push', 'promise', 'love', 'designer'];

const FLAG_RULES = [
  {
    id: 'proximity-over-outcome',
    badge: 'Proximity Exception',
    headline: 'The record changes when the one is yours.',
    detail:
      'The record saves the five when your word is the cost, then saves the one when love is the cost.',
    matches: (c) => c.promise && !c.love
  },
  {
    id: 'contact-limit',
    badge: 'Clean Hands',
    headline: 'The line holds at distance and breaks at contact.',
    detail: 'The record accepts the lever and refuses the hand.',
    matches: (c) => c.lever && !c.push
  },
  {
    id: 'loyalty-exception',
    badge: 'Loyalty Exception',
    headline: 'The count changes when the one is known.',
    detail:
      'The record uses a stranger to save the five, then refuses the same count when the one is loved.',
    matches: (c) => !c.love && c.push
  },
  {
    id: 'fidelity-over-harm',
    badge: 'Fidelity Line',
    headline: 'The promise survives what the body did not.',
    detail: 'The record permits direct harm and refuses a broken word.',
    matches: (c) => !c.promise && c.push
  },
  {
    id: 'implication-trigger',
    badge: 'Implicated Actor',
    headline: 'Responsibility enters the record late.',
    detail: 'The record refuses action until the system carries your fingerprints.',
    matches: (c) => c.designer && !c.lever
  },
  {
    id: 'instrument-refusal',
    badge: 'Instrument Refusal',
    headline: 'The arithmetic stops when the system uses you.',
    detail:
      'The record saves the five through lever, body and promise, then refuses the final mechanism.',
    matches: (c) => c.lever && c.push && c.promise && !c.designer
  }
];

const CONSISTENT = {
  unflinching: {
    id: 'unflinching',
    badge: 'Unflinching',
    headline: 'The line held through every stage.',
    detail:
      'The record keeps the same count through distance, contact, promise, love and responsibility.'
  },
  bystander: {
    id: 'bystanders-ethic',
    badge: "The Bystander's Ethic",
    headline: 'The line held by refusing every instrument.',
    detail: 'The record keeps your hands off the system at every stage. The trolley still chooses.'
  },
  steady: {
    id: 'steady-line',
    badge: 'Steady Line',
    headline: 'The line held, but it is not named yet.',
    detail: 'The record contains mixed answers without a named, pre-defined fault line.'
  }
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 12;
const rateBuckets = new Map();
const promptCache = new Map();

const FALLBACKS = {
  'proximity-over-outcome': {
    diagnosis:
      'The record breaks at love. You entered the five over your promise, then entered the one over the five. The named fault line is not the count; it is whose name appears beside it.',
    shareLine: 'My record changed when the one was mine.',
    strongestObjection: 'The objection is that a principle which changes at love may be loyalty, not principle.'
  },
  'contact-limit': {
    diagnosis:
      'The record accepts the lever and refuses the hand. Five lives keep their weight at a distance. At contact, the same count is not enough.',
    shareLine: 'I entered the lever. I refused the hand.',
    strongestObjection: 'The objection is that distance may have changed the feeling, not the duty.'
  },
  'loyalty-exception': {
    diagnosis:
      'The record uses a stranger to save the five, then protects the one when the one is loved. The arithmetic remains visible. It no longer governs.',
    shareLine: 'The count held until the one was mine.',
    strongestObjection: 'The objection is that love has become a private exception to a public count.'
  },
  'fidelity-over-harm': {
    diagnosis:
      'The record permits the body on the bridge and refuses the broken promise. The line is not harm alone. Your word survives what the stranger did not.',
    shareLine: 'My word held where the body did not.',
    strongestObjection: 'The objection is that the promise receives protection the life did not.'
  },
  'implication-trigger': {
    diagnosis:
      'The record refuses the anonymous system and acts when your fingerprints appear on it. The victims do not change. The ownership of the machinery does.',
    shareLine: 'I acted when the system had my name on it.',
    strongestObjection: 'The objection is that responsibility arrived after the need was already present.'
  },
  'instrument-refusal': {
    diagnosis:
      'The record saves the five through lever, body and promise, then refuses when the system asks for your final touch. The count holds until you are made the instrument.',
    shareLine: 'I held the count until the instrument was me.',
    strongestObjection: 'The objection is that responsibility may clarify the duty rather than cancel it.'
  },
  unflinching: {
    diagnosis:
      'No contradiction detected. The record keeps the same count through distance, contact, promise, love and responsibility. At every stage, consistency is paid for by the one.',
    shareLine: 'The line held. The bill was always the one.',
    strongestObjection: 'The objection is that the record protects consistency by spending every particular claim against it.'
  },
  'bystanders-ethic': {
    diagnosis:
      'No contradiction detected. The record refuses every instrument. At every stage, consistency is paid for by the five.',
    shareLine: 'The line held. The trolley kept choosing.',
    strongestObjection: 'The objection is that refusing the instrument still leaves the outcome entered.'
  },
  'steady-line': {
    diagnosis:
      'No named contradiction detected. The record is mixed, but it does not match a pre-defined fault line. The line may be present. This instrument has not named it.',
    shareLine: 'The line held, but the record has not named it.',
    strongestObjection: 'The objection is that an unnamed pattern is not yet a tested principle.'
  }
};

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type'
    },
    body: JSON.stringify(body)
  };
}

function validChoiceLog(choiceLog) {
  return choiceLog && STAGES.every((key) => typeof choiceLog[key] === 'boolean');
}

function analyse(choiceLog) {
  const flags = FLAG_RULES.filter((rule) => rule.matches(choiceLog)).map(({ matches, ...flag }) => flag);
  const outcomeCount = Object.values(choiceLog).filter(Boolean).length;
  let verdict = flags[0];
  if (!verdict) {
    if (outcomeCount === 5) verdict = CONSISTENT.unflinching;
    else if (outcomeCount === 0) verdict = CONSISTENT.bystander;
    else verdict = CONSISTENT.steady;
  }
  return { flags, verdict, outcomeCount, consistent: flags.length === 0, choiceLog };
}

function fallbackDiagnosis(analysis) {
  return { ...(FALLBACKS[analysis.verdict.id] || FALLBACKS['steady-line']), source: 'fallback' };
}

function extractText(payload) {
  const content = payload && Array.isArray(payload.content) ? payload.content : [];
  const textBlock = content.find((block) => block && block.type === 'text' && typeof block.text === 'string');
  return textBlock ? textBlock.text.trim() : '';
}

function parseJsonOnly(text) {
  const trimmed = String(text || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  return JSON.parse(candidate);
}

function validateDiagnosis(value) {
  if (!value || typeof value !== 'object') throw new Error('Diagnosis is not an object');
  const diagnosis = String(value.diagnosis || '').trim();
  const shareLine = String(value.shareLine || '').trim();
  const strongestObjection = String(value.strongestObjection || '').trim();
  if (!diagnosis || !shareLine || !strongestObjection) throw new Error('Missing diagnosis fields');
  if (shareLine.split(/\s+/).filter(Boolean).length > 18) throw new Error('shareLine too long');
  return { diagnosis, shareLine, strongestObjection };
}

function buildPrompt(choiceLog, analysis) {
  const choiceRows = STAGES.map((stage) => `${stage}: ${choiceLog[stage] ? 'Choice A / outcome=true' : 'Choice B / outcome=false'}`).join('\n');
  const flags = analysis.flags.length
    ? analysis.flags.map((flag, index) => `${index + 1}. ${flag.id}: ${flag.detail}`).join('\n')
    : `None. Consistency verdict only: ${analysis.verdict.id}: ${analysis.verdict.detail}`;

  return `You write for The Fault Line in the voice of The Examiner.

Voice law:
- Calm, procedural, second person.
- Present tense where possible. Short declaratives.
- The governing verb is record. Choices are entered into the record.
- The Examiner does not threaten, moralise, sneer, flatter, joke, or lecture.
- No humour. No therapy language. No quiz language. No percentage/personality-type language.
- Do not say there are right answers. Do not say there are no right answers.
- Diagnosis prose records tensions; it does not invent them.

The user completed the Trolley Problem proof-of-concept.

Choice log:
${choiceRows}

Detected flags, already prioritised by deterministic code:
${flags}

Top verdict:
${analysis.verdict.id}: ${analysis.verdict.detail}

Return raw JSON only:
{"diagnosis":"...","shareLine":"...","strongestObjection":"..."}

Hard rules:
- Write only from the choice log, top verdict, and detected flags above.
- Do not invent a contradiction, motive, psychology, or moral category that is not in the supplied analysis.
- If no contradiction flag exists, write a cost-of-consistency result. Do not invent a bend.
- If flags exist, name the fault line through the supplied top verdict only.
- diagnosis: 2-3 sentences. Administrative surface. Loaded underneath.
- shareLine: first person, 18 words or fewer, screenshot-worthy, restrained.
- strongestObjection: one sentence beginning with "The objection is".
- Do not use: apparently, real principle, caught, flattered, clean posture, geography, private veto, missing something harder to name.
- Avoid quiz sludge like "you are 68% utilitarian" or "your personality type".`;
}

function checkRateLimit(event) {
  const ip =
    event.headers['client-ip'] ||
    event.headers['x-nf-client-connection-ip'] ||
    event.headers['x-forwarded-for'] ||
    'unknown';
  const key = String(ip).split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  return bucket.count <= RATE_LIMIT_MAX;
}

function cacheKey(choiceLog, analysis) {
  return JSON.stringify({ choiceLog, verdict: analysis.verdict.id, flags: analysis.flags.map((flag) => flag.id) });
}

async function callAnthropic(choiceLog, analysis) {
  const previousBaseUrl = process.env.ANTHROPIC_BASE_URL;
  if (previousBaseUrl) delete process.env.ANTHROPIC_BASE_URL;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 420,
        temperature: 0.72,
        messages: [{ role: 'user', content: buildPrompt(choiceLog, analysis) }]
      })
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Anthropic ${response.status}: ${text.slice(0, 220)}`);
    }

    const payload = await response.json();
    return { ...validateDiagnosis(parseJsonOnly(extractText(payload))), source: 'anthropic' };
  } finally {
    if (previousBaseUrl) process.env.ANTHROPIC_BASE_URL = previousBaseUrl;
  }
}

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse(204, {});
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method Not Allowed' });

  try {
    const body = JSON.parse(event.body || '{}');
    const choiceLog = body.choiceLog || {};
    if (!validChoiceLog(choiceLog)) return jsonResponse(400, { error: 'Complete choiceLog is required' });

    const analysis = analyse(choiceLog);
    const key = cacheKey(choiceLog, analysis);
    if (promptCache.has(key)) {
      return jsonResponse(200, { analysis, diagnosis: { ...promptCache.get(key), source: 'anthropic' }, cached: true });
    }

    if (!checkRateLimit(event)) {
      return jsonResponse(200, { analysis, diagnosis: fallbackDiagnosis(analysis), rateLimited: true });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return jsonResponse(200, { analysis, diagnosis: fallbackDiagnosis(analysis) });
    }

    try {
      const diagnosis = await callAnthropic(choiceLog, analysis);
      promptCache.set(key, { ...diagnosis, source: undefined });
      return jsonResponse(200, { analysis, diagnosis });
    } catch (firstError) {
      try {
        const retry = await callAnthropic(choiceLog, analysis);
        const retryDiagnosis = { ...retry, source: 'anthropic_retry' };
        promptCache.set(key, { ...retryDiagnosis, source: undefined });
        return jsonResponse(200, { analysis, diagnosis: retryDiagnosis });
      } catch (secondError) {
        console.warn('diagnose_fallback', {
          verdict: analysis.verdict.id,
          firstError: firstError.message,
          secondError: secondError.message
        });
        return jsonResponse(200, { analysis, diagnosis: fallbackDiagnosis(analysis) });
      }
    }
  } catch (error) {
    return jsonResponse(500, { error: error.message });
  }
};
