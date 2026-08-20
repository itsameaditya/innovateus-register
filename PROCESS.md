# Process and decision-making

I used Claude Code (Opus 5), because this task was less about generating a form
than discovering an existing contract — the CMS schema, the live design system,
the storage conventions. An agent that can run `curl`, read compiled bundles and
run tests suited that better than a chat window.

My prompting was investigative before it was generative. Rather than describing
the form I wanted, I pointed it at the sources of truth and had it derive the
spec: `GET /fields/cw_intake` for the real columns, `GET /items/cw_intake` for
how the existing 51 rows are populated. That surfaced details I'd have guessed
wrong — `workshop_series` and `workshops` are `"; "`-joined titles and Zoom
event IDs kept index-aligned; `gov_level` is stored only for "Yes" answers;
`consent_at` is stamped only when the newsletter box is ticked. It also showed
`newsletter` is already a required boolean, so an unchecked box must post
`false`, not be omitted. The live page is a Nuxt SPA, so the form isn't in the
HTML; I had it pull the compiled stylesheet and lift the real design tokens
(`#122a43`, the yellow CTA gradient, Libre Franklin) not eyeball screenshots.

The key decision was never letting the token reach the browser: the client posts
to a Next.js route handler that holds `DIRECTUS_TOKEN` server-side and is the
only thing writing to Directus. Validation is one shared module used by both the
form and the route, so a crafted POST can't bypass the UI's rules, and series
titles are resolved server-side so the client can't inject arbitrary text.

My test script posts through the real endpoint and reads each row back out of
Directus — 29 assertions covering the opt-out path, non-US
registrants, unknown series IDs, the honeypot, and a check that the token never
appears in the served HTML.
