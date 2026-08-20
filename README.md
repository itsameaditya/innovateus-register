# InnovateUS registration form — newsletter opt-in prototype

A rebuild of the InnovateUS registration page with a new **weekly newsletter
opt-in** field. Submissions are written to the Directus `cw_intake` collection.

Built with Next.js 16 (App Router) + React 19, no CSS framework.

## Running locally

```bash
cp .env.example .env.local   # then paste the Directus token in
npm install
npm run dev                  # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `DIRECTUS_TOKEN` | Directus access token. **Server-only** — never prefix with `NEXT_PUBLIC_`. |
| `DIRECTUS_URL` | Defaults to `https://burnes-center.directus.app`. |
| `DIRECTUS_COLLECTION` | Defaults to `cw_intake`. |

## Deploying to Vercel

```bash
npx vercel            # link the project
npx vercel env add DIRECTUS_TOKEN production
npx vercel --prod
```

The token must be set as a Vercel environment variable — `.env.local` is
gitignored and is not uploaded.

## Testing

```bash
npm start -- --port 3210                              # in one shell
node scripts/test-submissions.mjs http://localhost:3210  # in another
```

29 assertions covering the happy path, the opt-out path, the non-US path,
server-side validation, unknown series IDs, the honeypot, and a check that the
token never appears in the served HTML. The script posts through the real API
route and then **reads each row back out of Directus** to assert on what was
actually stored, not just the HTTP status.

Test submissions use `aditya+N-<timestamp>@example.org`.

## Deriving the schema

Rather than guessing at field names and option wording, the shape of the form
was read off two live sources:

1. **`GET /fields/cw_intake`** gave the real columns, types and required flags.
   `newsletter` already existed as a required boolean, so the opt-in has a real
   destination — and an unchecked box must post `false` rather than be omitted.
2. **`GET /items/cw_intake`** showed the storage conventions the existing 51
   rows follow, which the API route reproduces exactly:
   - `workshop_series` — `"; "`-joined series **titles**
   - `workshops` — `"; "`-joined Zoom **event IDs**, index-aligned with the titles
   - `gov_level` — populated only when `gov_org` is a "Yes" answer
   - `state` — populated only for US registrants
   - `consent_at` — timestamped only when `newsletter` is `true`

The live data contains several historical phrasings of the `gov_org` answers
(`"no"`, `"No"`, `"None"`, full sentences). The option list in `lib/options.ts`
uses the phrasing from the most recent rows so new submissions stay consistent
with the current live form. The `gov_level` list is grounded in observed values
(`Federal`, `State or Provincial level`, `Local`) plus `Tribal` and `Other`.

## Design fidelity

The live site is a Nuxt SPA, so the form is not in the server-rendered HTML.
The palette, gradients, spacing and typography in `app/globals.css` were instead
lifted from the CSS variables in the compiled stylesheet the site serves —
`--neutral-600: #122a43`, `--yellow-400-gradient`, Libre Franklin, and so on —
so this is the real design system rather than an approximation.

The workshop series checkboxes are populated from the same catalogue endpoint
the live page uses (`innovate-us.org/api/catalog/series`), with a bundled
fallback if it is unreachable.

## Technical decisions

**The token stays on the server.** The browser posts to `/api/register`; that
route is the only thing holding `DIRECTUS_TOKEN`. A client-side write would ship
a CMS-writable credential to every visitor.

**Validation runs in both places.** `lib/validate.ts` is imported by the form
for inline errors *and* by the route handler before any write, so a crafted POST
cannot bypass the rules the UI enforces.

**Series titles are resolved server-side** from the catalogue, so a client
cannot inject arbitrary text into `workshop_series`.

**Newsletter consent is explicit.** The checkbox is unticked by default, sits in
its own visually distinct section, and stamps `consent_at` only when actually
ticked — an opt-in you can evidence rather than infer.

**Accessibility.** Real `<fieldset>`/`<legend>` grouping, every input labelled,
`aria-invalid` + `aria-describedby` on errors, a focusable error summary with
in-page links, `aria-busy` on the submit button, visible focus rings, and a
`prefers-reduced-motion` guard.

**Anti-spam.** A visually hidden `website` honeypot, mirroring the one on the
live InnovateUS form. Filled-in submissions return a success shape but write
nothing. Production would want Turnstile too, as the live site has.

## Layout

```
app/
  layout.tsx           masthead, footer, Libre Franklin
  page.tsx             server component, fetches the series catalogue
  register-form.tsx    client component: form state, validation, submit
  globals.css          InnovateUS design tokens + component styles
  api/register/route.ts  validates, then writes to Directus
lib/
  options.ts           gov/country/state option sets
  series.ts            catalogue fetch + fallback
  validate.ts          shared validation + Directus row mapping
scripts/
  test-submissions.mjs end-to-end checks
```
