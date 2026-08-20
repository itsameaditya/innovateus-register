/**
 * End-to-end checks against a running instance of the app.
 *
 *   node scripts/test-submissions.mjs [baseUrl]
 *
 * Posts to /api/register the same way the browser does, then reads the rows
 * back out of Directus to confirm the stored shape — the important assertions
 * are about what actually landed in the CMS, not just the HTTP status.
 *
 * All test emails use the +N@example.org convention so they are obviously
 * synthetic and easy to filter out.
 */

import { readFileSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3210';

// Read the token from .env.local so this script needs no extra setup.
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
const DIRECTUS = env.DIRECTUS_URL;
const TOKEN = env.DIRECTUS_TOKEN;
const COLLECTION = env.DIRECTUS_COLLECTION ?? 'cw_intake';

const stamp = Date.now();
let pass = 0;
let fail = 0;

function check(name, condition, detail = '') {
  if (condition) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function post(body) {
  const res = await fetch(`${BASE}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function fetchRow(id) {
  const res = await fetch(`${DIRECTUS}/items/${COLLECTION}/${id}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) return null;
  return (await res.json()).data;
}

async function countRows() {
  const res = await fetch(`${DIRECTUS}/items/${COLLECTION}?aggregate[count]=id`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  return Number((await res.json()).data[0].count.id);
}

/** Two real zoom_event_ids from the live catalogue. */
const SERIES_A = 'GWCrm6vRRBaengq1KyFhxg'; // The Prompting Lab
const SERIES_B = 'QYgwIYtBRyCPDLVtnJObIg'; // AI in Public Health

const base = {
  first_name: 'Test',
  last_name: 'Runner',
  email: 'aditya+0@example.org',
  country: 'United States',
  country_other: '',
  state: 'MA',
  gov_org: "Yes, I'm an employee of a government agency",
  gov_level: 'State or Provincial level',
  series_ids: [SERIES_A],
  newsletter: true,
  website: '',
};

console.log(`\nTesting ${BASE}\n`);

// ---------------------------------------------------------------- happy path
console.log('1. US government employee, newsletter opted in, two series');
{
  const { status, json } = await post({
    ...base,
    email: `aditya+1-${stamp}@example.org`,
    series_ids: [SERIES_A, SERIES_B],
  });
  check('returns 200', status === 200, `got ${status}`);
  check('returns a row id', typeof json?.id === 'number', JSON.stringify(json));

  const row = json?.id ? await fetchRow(json.id) : null;
  check('row exists in Directus', row !== null);
  check('newsletter is true', row?.newsletter === true, String(row?.newsletter));
  check('consent_at is stamped', Boolean(row?.consent_at), String(row?.consent_at));
  check(
    'workshop_series is "; "-joined titles',
    Boolean(row?.workshop_series?.includes('; ')) &&
      Boolean(row?.workshop_series?.includes('The Prompting Lab')),
    row?.workshop_series,
  );
  check(
    'workshops holds the zoom event ids in the same order',
    row?.workshops === `${SERIES_A}; ${SERIES_B}`,
    row?.workshops,
  );
  check('state stored for US registrant', row?.state === 'MA', String(row?.state));
  check(
    'gov_level retained for a Yes answer',
    row?.gov_level === 'State or Provincial level',
    String(row?.gov_level),
  );
}

// ------------------------------------------------- opt-out leaves no consent
console.log('\n2. Newsletter declined');
{
  const { status, json } = await post({
    ...base,
    email: `aditya+2-${stamp}@example.org`,
    newsletter: false,
  });
  check('returns 200', status === 200, `got ${status}`);
  const row = json?.id ? await fetchRow(json.id) : null;
  check('newsletter is false, not omitted', row?.newsletter === false, String(row?.newsletter));
  check('consent_at is null', row?.consent_at === null, String(row?.consent_at));
}

// ----------------------------------------------------- non-US, no state kept
console.log('\n3. Non-US registrant, non-government');
{
  const { status, json } = await post({
    ...base,
    email: `aditya+3-${stamp}@example.org`,
    country: 'Outside the United States',
    country_other: 'Canada',
    state: 'MA', // should be dropped: not a US registrant
    gov_org:
      'No, I do not work for or support a government or government-affiliated organization',
    gov_level: 'Federal', // should be dropped: not a Yes answer
    newsletter: false,
  });
  check('returns 200', status === 200, `got ${status}`);
  const row = json?.id ? await fetchRow(json.id) : null;
  check('country resolved to the typed name', row?.country === 'Canada', String(row?.country));
  check('state dropped for non-US', !row?.state, String(row?.state));
  check('gov_level dropped for a No answer', !row?.gov_level, String(row?.gov_level));
}

// --------------------------------------------------- server-side validation
console.log('\n4. Validation is enforced server-side (UI bypassed)');
{
  const { status, json } = await post({
    ...base,
    email: 'not-an-email',
    first_name: '',
    series_ids: [],
  });
  check('returns 422', status === 422, `got ${status}`);
  check('flags the email', Boolean(json?.errors?.email), JSON.stringify(json?.errors));
  check('flags the missing name', Boolean(json?.errors?.first_name));
  check('flags the empty series list', Boolean(json?.errors?.series_ids));
}

console.log('\n5. Unknown series id is rejected rather than stored');
{
  const { status, json } = await post({
    ...base,
    email: `aditya+5-${stamp}@example.org`,
    series_ids: ['totally-made-up-id'],
  });
  check('returns 422', status === 422, `got ${status}`);
  check('flags the series field', Boolean(json?.errors?.series_ids), JSON.stringify(json));
}

console.log('\n6. Yes answer without a level is rejected');
{
  const { status, json } = await post({
    ...base,
    email: `aditya+6-${stamp}@example.org`,
    gov_level: '',
  });
  check('returns 422', status === 422, `got ${status}`);
  check('flags gov_level', Boolean(json?.errors?.gov_level), JSON.stringify(json?.errors));
}

// ------------------------------------------------------------------ honeypot
console.log('\n7. Honeypot submission writes nothing');
{
  const before = await countRows();
  const { status, json } = await post({
    ...base,
    email: `aditya+7-${stamp}@example.org`,
    website: 'http://spam.example',
  });
  const after = await countRows();
  check('returns 200 so bots get no signal', status === 200, `got ${status}`);
  check('reports skipped', json?.skipped === true, JSON.stringify(json));
  check('row count unchanged', before === after, `${before} -> ${after}`);
}

console.log('\n8. Token is never exposed to the browser');
{
  const html = await (await fetch(BASE)).text();
  check('token absent from server-rendered HTML', !html.includes(TOKEN));
  check('no reference to the token env var', !html.includes('DIRECTUS_TOKEN'));
}

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
