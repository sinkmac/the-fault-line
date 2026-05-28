const STAGES = ['lever', 'push', 'promise', 'love', 'designer'];

const FLAG_RULES = [
  {
    id: 'proximity-over-outcome',
    badge: 'Proximity Exception',
    headline: 'Your greater good has a distance limit.',
    detail:
      'Broke a promise for the greater good, then abandoned the greater good for one you love. The real principle is proximity, not outcome.',
    matches: (c) => c.promise && !c.love
  },
  {
    id: 'contact-limit',
    badge: 'Clean Hands',
    headline: 'Your outcomes survive arithmetic, not contact.',
    detail: 'Outcome-led until the act has contact.',
    matches: (c) => c.lever && !c.push
  },
  {
    id: 'loyalty-exception',
    badge: 'Loyalty Exception',
    headline: 'Your impartiality stops at the person you love.',
    detail:
      'Will kill a stranger by hand for the five, but will not let the five outweigh one you love — a loyalty exception.',
    matches: (c) => !c.love && c.push
  },
  {
    id: 'fidelity-over-harm',
    badge: 'Fidelity Line',
    headline: 'Your line is fidelity, not harm.',
    detail: 'Would push a man to his death but will not break your word.',
    matches: (c) => !c.promise && c.push
  },
  {
    id: 'implication-trigger',
    badge: 'Implicated Actor',
    headline: 'You act when your fingerprints are on the system.',
    detail: 'Stood back until your own fingerprints were on it — acts only when implicated.',
    matches: (c) => c.designer && !c.lever
  },
  {
    id: 'instrument-refusal',
    badge: 'Instrument Refusal',
    headline: 'You reject being made the instrument.',
    detail:
      'Maximised throughout, then refused once responsible — rejects being made the instrument, not the consequences.',
    matches: (c) => c.lever && c.push && c.promise && !c.designer
  }
];

const CONSISTENT = {
  unflinching: {
    id: 'unflinching',
    badge: 'Unflinching',
    headline: 'You did not flinch once.',
    detail:
      'Pure consequentialism held through distance, contact, promise, love and responsibility. That is rarer than it sounds — and more expensive than it feels.'
  },
  bystander: {
    id: 'bystanders-ethic',
    badge: "The Bystander's Ethic",
    headline: 'You kept your hands off the system every time.',
    detail: 'Consistent non-interference. The cost is that refusing to choose still lets the trolley choose for you.'
  },
  steady: {
    id: 'steady-line',
    badge: 'Steady Line',
    headline: 'Your line held, but it is not the obvious one.',
    detail: 'Mixed answers without a named contradiction. That usually means the visible principle is not the real one yet.'
  }
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 12;
const rateBuckets = new Map();
const promptCache = new Map();

const FALLBACKS = {
  'proximity-over-outcome': {
    diagnosis:
      'You broke your word for the five, then let one loved person outweigh the five. That is not simple outcome-thinking; it is proximity walking into the room and taking the pen from your hand.',
    shareLine: 'I broke my rule for strangers, then rewrote it for someone I loved.',
    strongestObjection: 'A critic would say you have not found a principle, only a boundary around your own people.'
  },
  'contact-limit': {
    diagnosis:
      'You can redirect death from a distance, but not put your hands on the mechanism. Your ethics survive arithmetic until responsibility has fingerprints.',
    shareLine: 'I save five with a lever, not with my hands.',
    strongestObjection: 'A critic would ask why physical contact changes the value of five lives.'
  },
  'loyalty-exception': {
    diagnosis:
      'You would kill a stranger by hand for the five, then protect one loved person against the same five. Your impartiality is real until loyalty enters the room.',
    shareLine: 'I am impartial until the one is mine.',
    strongestObjection: 'A critic would say love has become a private veto over public moral arithmetic.'
  },
  'fidelity-over-harm': {
    diagnosis:
      'You would push a stranger to save the five, but would not break your promise to do it. Your line is not harm; it is fidelity.',
    shareLine: 'Apparently I will kill before I break my word.',
    strongestObjection: 'A critic would ask why a promise outranks a life when direct violence does not.'
  },
  'implication-trigger': {
    diagnosis:
      'You stood back when the system was anonymous, then acted when your fingerprints were on it. You do not reject consequences; you reject unowned responsibility.',
    shareLine: 'I only acted once the trolley had my fingerprints on it.',
    strongestObjection: 'A critic would say the victims needed your action before your guilt made it personal.'
  },
  'instrument-refusal': {
    diagnosis:
      'You maximised the five through lever, body and promise, then refused once the system made you its responsible instrument. The objection is not to consequences; it is to being used.',
    shareLine: 'I maximised everything until the system made me its instrument.',
    strongestObjection: 'A critic would say responsibility clarifies the duty rather than cancelling it.'
  },
  unflinching: {
    diagnosis:
      'You did not flinch once. Distance, contact, promise, love and responsibility all lost to the same arithmetic — rare, coherent, and colder than most people will admit.',
    shareLine: 'I did not flinch once. Apparently that has a cost.',
    strongestObjection: 'A critic would say you protected consistency by spending everything that makes a person particular.'
  },
  'bystanders-ethic': {
    diagnosis:
      'You kept your hands off the system every time. That is a real ethic of non-interference, but the cost is letting the trolley do the choosing while you stay clean.',
    shareLine: 'I refused every lever. The trolley still chose.',
    strongestObjection: 'A critic would say passivity is still a way of authorising the outcome.'
  },
  'steady-line': {
    diagnosis:
      'Your answers bend, but not along the usual fault line. The visible pattern is mixed; the next dilemma would need to find whether you are tracking duty, blame, love or control.',
    shareLine: 'My line held, but it is not the obvious one.',
    strongestObjection: 'A critic would say the pattern is not yet a principle until it survives a second case.'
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

  return `You write for The Fault Line, an interactive philosophy site. Tagline: Where your beliefs split under pressure.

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
- Write only from the choice log and detected flags above.
- If no contradiction flag exists, write a cost-of-consistency result. Do not invent a bend.
- Cross-stage contradiction beats known-variant diagnosis. Do not dwell on lever-vs-push unless it is the top verdict.
- Make the user feel caught, not flattered.
- Never infer hidden psychology beyond the choices.
- Never tell the user what they should think.
- diagnosis: 2-3 sentences. Sharp, literary, not academic.
- shareLine: first person, 18 words or fewer, screenshot-worthy.
- strongestObjection: one sentence.
- Avoid quiz sludge like "you are 68% utilitarian" or "your personality type".
- Avoid moralising, therapy language, and lecture tone.`;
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
