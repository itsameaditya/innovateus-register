/**
 * Workshop series catalogue.
 *
 * The live InnovateUS site drives its series checkboxes from
 * `https://innovate-us.org/api/catalog/series`, so this prototype reads the
 * same endpoint rather than hardcoding a list that would drift. `zoom_event_id`
 * is the value that ends up in the `workshops` column in Directus, and `title`
 * is what ends up in `workshop_series`.
 */

export type Series = {
  id: number;
  title: string;
  zoom_event_id: string;
};

const CATALOG_URL = 'https://innovate-us.org/api/catalog/series';

/**
 * Fallback used only if the upstream catalogue is unreachable, so the form is
 * still usable (and demoable) offline. Captured from the live endpoint.
 */
const FALLBACK_SERIES: Series[] = [
  { id: 40, title: 'The Prompting Lab: Real Prompts, Real Challenges, All Platforms', zoom_event_id: 'GWCrm6vRRBaengq1KyFhxg' },
  { id: 38, title: 'Amplify: Mastering Public Communication in the AI Age', zoom_event_id: 'upWC8HmJQXSaEME3TpzW1Q' },
  { id: 45, title: 'Democratic and Public AI: Practical Strategies for Buying, Building, and Governing AI', zoom_event_id: 'VmrOt1pBQeOURLKgIwTOQw' },
  { id: 62, title: 'AI for Public-Sector Procurement', zoom_event_id: 'CTI09lxVQDKJhwb8AocicQ' },
  { id: 63, title: 'Working with AI Agents in the Public Sector: What Works (and What Doesn’t)', zoom_event_id: '8i0WA2IiTMiKVf5Z3Eor5Q' },
  { id: 104, title: 'AI Insourcing and the Government Product Model', zoom_event_id: '5uh2CloSSlmkXX408_NHHA' },
  { id: 66, title: 'Using AI in Public Sector Legal Practice', zoom_event_id: 's-N3zBuEQNm-nzUKIPGU9A' },
  { id: 64, title: 'AI in Public Health', zoom_event_id: 'QYgwIYtBRyCPDLVtnJObIg' },
  { id: 71, title: 'AI and Cybersecurity in the Public Sector for the Non-Expert', zoom_event_id: 'I-sdNsfBRX-wbZYFI_O62w' },
  { id: 69, title: 'AI, Energy, and the Environment: Use, Policy, and Tradeoffs', zoom_event_id: '33Q7IkseT7SzUrVGbVQ-ew' },
  { id: 65, title: 'The Good, the Bad and the Ugly of Predictive AI', zoom_event_id: 'EpXGoHpUSKacKVmy95nK0w' },
  { id: 68, title: 'Worker-Centered AI Adoption in the Public Sector', zoom_event_id: 'O_VArb7gTe6Ht7RayyFXEg' },
];

export async function getSeries(): Promise<Series[]> {
  try {
    const res = await fetch(CATALOG_URL, {
      // Series change rarely; an hour of caching keeps the page fast without
      // going stale for a whole deploy.
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`catalog responded ${res.status}`);

    const json: unknown = await res.json();
    const rows = (json as { data?: unknown })?.data;
    if (!Array.isArray(rows)) throw new Error('unexpected catalog shape');

    const series = rows
      .map((r): Series | null => {
        const row = r as Partial<Series>;
        if (typeof row.zoom_event_id !== 'string' || !row.zoom_event_id) return null;
        if (typeof row.title !== 'string' || !row.title.trim()) return null;
        return {
          id: Number(row.id),
          title: row.title.trim(),
          zoom_event_id: row.zoom_event_id,
        };
      })
      .filter((s): s is Series => s !== null);

    return series.length > 0 ? series : FALLBACK_SERIES;
  } catch (err) {
    console.error('[series] falling back to bundled catalogue:', err);
    return FALLBACK_SERIES;
  }
}
