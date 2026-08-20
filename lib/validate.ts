/**
 * Shared validation. The client uses it for inline field errors; the API route
 * runs the exact same function before writing to Directus, so a hand-crafted
 * POST cannot bypass the rules the UI enforces.
 */

import {
  GOV_LEVEL_OPTIONS,
  GOV_ORG_OPTIONS,
  OUTSIDE_US,
  UNITED_STATES,
  isGovAffiliated,
} from './options';

export type RegistrationInput = {
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  /** Free-text country name, only meaningful when country is OUTSIDE_US. */
  country_other: string;
  state: string;
  gov_org: string;
  gov_level: string;
  /** zoom_event_id values of the selected series. */
  series_ids: string[];
  newsletter: boolean;
  /** Honeypot — must stay empty. Mirrors the `website` trap on the live form. */
  website: string;
};

export type FieldErrors = Partial<Record<keyof RegistrationInput, string>>;

export const EMPTY_INPUT: RegistrationInput = {
  first_name: '',
  last_name: '',
  email: '',
  country: '',
  country_other: '',
  state: '',
  gov_org: '',
  gov_level: '',
  series_ids: [],
  newsletter: false,
  website: '',
};

// Deliberately permissive: real-world addresses defeat clever patterns, and the
// authoritative check is the confirmation email, not a regex.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const MAX_LEN = 255; // matches the varchar(255) columns in Directus

export function validate(input: RegistrationInput): FieldErrors {
  const errors: FieldErrors = {};

  if (!input.first_name.trim()) errors.first_name = 'Enter your first name.';
  else if (input.first_name.trim().length > MAX_LEN) errors.first_name = 'First name is too long.';

  if (!input.last_name.trim()) errors.last_name = 'Enter your last name.';
  else if (input.last_name.trim().length > MAX_LEN) errors.last_name = 'Last name is too long.';

  const email = input.email.trim();
  if (!email) errors.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  else if (email.length > MAX_LEN) errors.email = 'Email address is too long.';

  if (input.series_ids.length === 0) {
    errors.series_ids = 'Select at least one workshop series.';
  }

  if (!GOV_ORG_OPTIONS.includes(input.gov_org as (typeof GOV_ORG_OPTIONS)[number])) {
    errors.gov_org = 'Select an option.';
  } else if (isGovAffiliated(input.gov_org)) {
    if (!GOV_LEVEL_OPTIONS.includes(input.gov_level as (typeof GOV_LEVEL_OPTIONS)[number])) {
      errors.gov_level = 'Select a level of government.';
    }
  }

  if (input.country !== UNITED_STATES && input.country !== OUTSIDE_US) {
    errors.country = 'Select where you are based.';
  } else if (input.country === UNITED_STATES && !input.state.trim()) {
    errors.state = 'Select your state.';
  } else if (input.country === OUTSIDE_US && input.country_other.trim().length > MAX_LEN) {
    errors.country_other = 'Country name is too long.';
  }

  return errors;
}

/**
 * Maps validated form state onto the exact column shape of `cw_intake`.
 *
 * Conventions here were read off the existing rows rather than assumed:
 *  - `workshop_series` / `workshops` are "; "-joined, and index-aligned.
 *  - `gov_level` is only stored for "Yes" answers.
 *  - `state` is only stored for US registrants.
 *  - `consent_at` is only stamped when the newsletter box is actually ticked.
 */
export function toDirectusItem(
  input: RegistrationInput,
  seriesTitleById: Map<string, string>,
) {
  const selected = input.series_ids.filter((id) => seriesTitleById.has(id));

  const isUS = input.country === UNITED_STATES;
  const countryOther = input.country_other.trim();

  return {
    first_name: input.first_name.trim(),
    last_name: input.last_name.trim(),
    email: input.email.trim(),
    // Non-US registrants who named their country get that name stored, which is
    // what the live form does; otherwise the literal "Outside the United States".
    country: isUS ? UNITED_STATES : countryOther || OUTSIDE_US,
    state: isUS ? input.state.trim() : null,
    gov_org: input.gov_org,
    gov_level: isGovAffiliated(input.gov_org) ? input.gov_level : null,
    workshop_series: selected.map((id) => seriesTitleById.get(id)!).join('; '),
    workshops: selected.join('; '),
    newsletter: input.newsletter,
    consent_at: input.newsletter ? new Date().toISOString() : null,
  };
}
