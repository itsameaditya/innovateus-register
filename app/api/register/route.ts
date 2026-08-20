import { getSeries } from '@/lib/series';
import {
  EMPTY_INPUT,
  toDirectusItem,
  validate,
  type RegistrationInput,
} from '@/lib/validate';

/**
 * Writes a registration to the Directus `cw_intake` collection.
 *
 * The access token lives only in a server-side env var and is never sent to the
 * browser — the client posts here, and this handler is the only thing that
 * talks to Directus.
 */

const DIRECTUS_URL =
  process.env.DIRECTUS_URL ?? 'https://burnes-center.directus.app';
const COLLECTION = process.env.DIRECTUS_COLLECTION ?? 'cw_intake';

/** Coerce an untrusted JSON body into the exact shape `validate` expects. */
function coerce(body: unknown): RegistrationInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    ...EMPTY_INPUT,
    first_name: str(b.first_name),
    last_name: str(b.last_name),
    email: str(b.email),
    country: str(b.country),
    country_other: str(b.country_other),
    state: str(b.state),
    gov_org: str(b.gov_org),
    gov_level: str(b.gov_level),
    series_ids: Array.isArray(b.series_ids)
      ? b.series_ids.filter((v): v is string => typeof v === 'string')
      : [],
    newsletter: b.newsletter === true,
    website: str(b.website),
  };
}

export async function POST(request: Request) {
  const token = process.env.DIRECTUS_TOKEN;
  if (!token) {
    console.error('[register] DIRECTUS_TOKEN is not set');
    return Response.json(
      { ok: false, message: 'The form is not configured correctly. Please try again later.' },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, message: 'Malformed request.' }, { status: 400 });
  }

  const input = coerce(body);

  // Honeypot: a real user never fills this. Return a success shape so bots get
  // no signal, but write nothing.
  if (input.website.trim()) {
    return Response.json({ ok: true, skipped: true });
  }

  const errors = validate(input);
  if (Object.keys(errors).length > 0) {
    return Response.json({ ok: false, errors }, { status: 422 });
  }

  // Resolve titles server-side so the client can't invent a series name.
  const series = await getSeries();
  const seriesTitleById = new Map(series.map((s) => [s.zoom_event_id, s.title]));
  const item = toDirectusItem(input, seriesTitleById);

  if (!item.workshop_series) {
    return Response.json(
      { ok: false, errors: { series_ids: 'Select at least one workshop series.' } },
      { status: 422 },
    );
  }

  try {
    const res = await fetch(`${DIRECTUS_URL}/items/${COLLECTION}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(item),
      cache: 'no-store',
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error(`[register] Directus ${res.status}: ${detail}`);
      return Response.json(
        { ok: false, message: 'We could not save your registration. Please try again.' },
        { status: 502 },
      );
    }

    const created = (await res.json()) as { data?: { id?: number } };
    return Response.json({ ok: true, id: created.data?.id ?? null });
  } catch (err) {
    console.error('[register] request to Directus failed:', err);
    return Response.json(
      { ok: false, message: 'We could not reach the registration service. Please try again.' },
      { status: 502 },
    );
  }
}
