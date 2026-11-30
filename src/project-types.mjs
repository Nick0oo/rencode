import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readJson } from './process.mjs';
import { validateChecks } from './verify.mjs';

const profileTypes = new Map([
  ['next', 'next'], ['landing-astro', 'astro'], ['payload', 'payload'], ['fastapi-postgres', 'fastapi'],
  ['go', 'go'], ['rust', 'rust'], ['devops', 'devops'], ['mantenimiento', 'maintenance'],
]);
export const qualityPresets = [...profileTypes.values()];
export const profileQuality = (profile) => profile?.qualityPreset ?? profileTypes.get(profile?.name?.toLowerCase());

function list(value, accept) {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string' && accept(entry));
}

export function validateProjectType(entry) {
  const { name, title, summary, rules, skillPacks = [], extras = [], checks = [] } = entry ?? {};
  const text = (value) => typeof value === 'string' && value.trim();
  const id = (value) => /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value);
  if (!qualityPresets.includes(name) || !text(title) || !text(summary) || !list(rules, text) || !rules.length ||
    !list(skillPacks, id) || !list(extras, id)) throw new Error(`Tipo de proyecto inválido: ${name ?? '(sin nombre)'}.`);
  return { name, title, summary, rules, skillPacks: [...new Set(skillPacks.map((pack) => pack.toLowerCase()))],
    extras: [...new Set(extras)], checks: validateChecks(checks, `Controles de ${name}`, { allowEmpty: true }) };
}

export function loadProjectTypes() {
  const installed = fileURLToPath(new URL('../assets/project-types.json', import.meta.url));
  const path = existsSync(installed) ? installed : fileURLToPath(new URL('../skills/rencode/assets/project-types.json', import.meta.url));
  const entries = readJson(path).map(validateProjectType);
  if (entries.length !== qualityPresets.length || qualityPresets.some((name) => entries.filter((entry) => entry.name === name).length !== 1)) {
    throw new Error('El catálogo debe definir cada tipo de proyecto una sola vez.');
  }
  return entries;
}

export function projectType(name) {
  const entry = loadProjectTypes().find((type) => type.name === name);
  if (!entry) throw new Error(`Tipo de proyecto desconocido: ${name}.`);
  return entry;
}

export function applyProjectType(profile, type) {
  return { ...profile, qualityPreset: type.name, projectType: type,
    extras: [...new Set([...profile.extras, ...type.extras])],
    skillPacks: [...new Set([...(profile.skillPacks ?? []), ...type.skillPacks])],
  };
}
