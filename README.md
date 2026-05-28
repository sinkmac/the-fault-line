# The Fault Line

Interactive Trolley Problem proof-of-concept.

Law:
- Name: The Fault Line
- Tagline: Where your beliefs split under pressure
- Cross-stage contradiction beats known-variant diagnosis
- Never invent contradiction; consistent users get cost-of-consistency results

Stack:
- SvelteKit
- Netlify adapter
- Netlify Function `/diagnose` for optional Anthropic wording
- Deterministic fallback always renders a result
- Session-storage profile stub

Commands:

```bash
npm run check
npm run test
npm run build
```

Environment:
- `ANTHROPIC_API_KEY` for live diagnosis generation

The proof-of-concept intentionally ships only one dilemma. Do not add more until the Trolley voice passes the tester threshold.
