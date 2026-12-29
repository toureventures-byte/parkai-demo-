import type { BackendFacility } from "./backendApi";

/**
 * One property of the organization, whether it was created in ParkGrid, found in an uploaded file, or both.
 * Every page follows the property chosen in the top bar.
 */
export interface PropertyOption {
  /** Value kept in the address bar: the property id, or "file:<name>" when it only exists in files. */
  key: string;
  name: string;
  facility: BackendFacility | null;
  /** Name used by the uploaded files and the monthly parkers, null when there is no data yet. */
  dataName: string | null;
}

const clean = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** "Midtown Plaza Self-Park Garage" and "Midtown Plaza Garage" are the same place written two ways. */
const core = (name: string) =>
  clean(name).replace(/\b(self park|self parking|garage|parking|lot|structure|deck|ramp|facility)\b/g, " ").replace(/\s+/g, " ").trim();

export function listProperties(facilities: BackendFacility[], dataNames: string[]): PropertyOption[] {
  const matched = new Map<string, string>(); // facility id -> data name
  const free = new Set(dataNames);
  const pair = (same: (name: string) => string) => {
    for (const facility of facilities) {
      const wanted = same(facility.name);
      if (!wanted || matched.has(facility.id)) continue;
      // A name that could be two places is never guessed.
      if (facilities.filter((f) => same(f.name) === wanted).length > 1) continue;
      const found = [...free].filter((n) => same(n) === wanted);
      if (found.length !== 1) continue;
      matched.set(facility.id, found[0]);
      free.delete(found[0]);
    }
  };
  pair((name) => name);
  pair(clean);
  pair(core);
  return [
    ...facilities.map((f) => ({ key: f.id, name: f.name, facility: f, dataName: matched.get(f.id) ?? null })),
    ...[...free].sort().map((name) => ({ key: `file:${name}`, name, facility: null, dataName: name })),
  ];
}
