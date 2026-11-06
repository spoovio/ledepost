// Locations a newsroom can be filed under. They drive the location filter in
// the feed. Keep this list in sync with public.newsroom_location_options()
// (supabase/migrations/20261106120000_featured_stories_and_locations.sql).

/** Newsrooms that cover more than one country. Shown first in every list. */
export const REGION_LOCATIONS = ["Europe", "International"] as const;

/** European countries, in English, as stored in newsrooms.location. */
export const COUNTRY_LOCATIONS = [
  "Albania",
  "Andorra",
  "Armenia",
  "Austria",
  "Azerbaijan",
  "Belarus",
  "Belgium",
  "Bosnia and Herzegovina",
  "Bulgaria",
  "Croatia",
  "Cyprus",
  "Czechia",
  "Denmark",
  "Estonia",
  "Finland",
  "France",
  "Georgia",
  "Germany",
  "Greece",
  "Hungary",
  "Iceland",
  "Ireland",
  "Italy",
  "Kosovo",
  "Latvia",
  "Liechtenstein",
  "Lithuania",
  "Luxembourg",
  "Malta",
  "Moldova",
  "Monaco",
  "Montenegro",
  "Netherlands",
  "North Macedonia",
  "Norway",
  "Poland",
  "Portugal",
  "Romania",
  "Russia",
  "San Marino",
  "Serbia",
  "Slovakia",
  "Slovenia",
  "Spain",
  "Sweden",
  "Switzerland",
  "Turkey",
  "Ukraine",
  "United Kingdom",
  "Vatican City",
] as const;

export const NEWSROOM_LOCATIONS: readonly string[] = [...REGION_LOCATIONS, ...COUNTRY_LOCATIONS];

export const REGION_HINTS: Record<string, string> = {
  Europe: "Cross-border European newsrooms",
  International: "Newsrooms covering the whole world",
};

export function isRegion(location: string): boolean {
  return (REGION_LOCATIONS as readonly string[]).includes(location);
}

/**
 * Options for the feed's location filter: Europe and International always,
 * then every other location that at least one newsroom uses, A–Z.
 */
export function feedLocationOptions(newsroomLocations: string[]): { regions: string[]; countries: string[] } {
  const countries = new Set<string>();
  newsroomLocations.forEach((l) => {
    if (l && !isRegion(l)) countries.add(l);
  });
  return {
    regions: [...REGION_LOCATIONS],
    countries: Array.from(countries).sort((a, b) => a.localeCompare(b)),
  };
}
