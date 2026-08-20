/**
 * Option sets for the registration form.
 *
 * These are not invented: they were derived by reading the values already
 * present in the `cw_intake` Directus collection (see README "Deriving the
 * schema"). Where the live data contained several historical phrasings of the
 * same answer, the most recent phrasing was chosen so new rows stay consistent
 * with the current live form.
 */

/** `gov_org` — phrasing used by the most recent rows in `cw_intake`. */
export const GOV_ORG_OPTIONS = [
  "Yes, I'm an employee of a government agency",
  "Yes, I'm a contractor or consultant working with a government agency",
  'No, I do not work for or support a government or government-affiliated organization',
] as const;

/**
 * `gov_level` — only collected when `gov_org` is a "Yes" answer, which is how
 * every existing row behaves (all "No" rows have a null/empty gov_level).
 * "Federal", "State or Provincial level" and "Local" all appear in live data.
 */
export const GOV_LEVEL_OPTIONS = [
  'Federal',
  'State or Provincial level',
  'Local or Municipal level',
  'Tribal',
  'Other',
] as const;

/** A "Yes" answer to the gov_org question gates the gov_level follow-up. */
export function isGovAffiliated(govOrg: string): boolean {
  return govOrg.trim().toLowerCase().startsWith('yes');
}

export const UNITED_STATES = 'United States';
export const OUTSIDE_US = 'Outside the United States';

/**
 * The live form asks a binary country question and then, for non-US
 * registrants, a free-text follow-up. Existing rows contain both the literal
 * "Outside the United States" and resolved names like "Canada" / "India",
 * which is exactly what that two-step flow produces.
 */
export const COUNTRY_OPTIONS = [UNITED_STATES, OUTSIDE_US] as const;

export const US_STATES = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
  ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'],
  ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'],
  ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'],
  ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
  ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
  ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'],
  ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['PR', 'Puerto Rico'],
  ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
  ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'],
  ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'],
  ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
] as const;
