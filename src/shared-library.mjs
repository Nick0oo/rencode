import { isDeepStrictEqual } from 'node:util';
import { planLibrary, validateTypeSkills } from './profiles.mjs';

const categories = ['skills', 'skillPacks', 'profiles'];
const empty = { version: 1, skills: [], skillPacks: [], profiles: [] };
const byName = (entries) => new Map(entries.map((entry) => [entry.name.toLowerCase(), entry]));

export function validateStarter(library, types) {
  const normalized = { version: 1, ...planLibrary(library, false, empty) };
  validateTypeSkills(types, normalized);
  return normalized;
}

export function starterUpdates(library, previous, current) {
  const oldDefaults = previous ? planLibrary(previous, false, empty) : empty;
  const updates = { version: 1 };
  for (const key of categories) {
    const saved = byName(current[key]);
    const old = byName(oldDefaults[key]);
    updates[key] = library[key].filter((entry) => {
      const id = entry.name.toLowerCase();
      const existing = saved.get(id);
      return !existing || (entry.name === existing.name && isDeepStrictEqual(existing, old.get(id)));
    });
  }
  return planLibrary(updates, true, current);
}
