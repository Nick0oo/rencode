import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { profileHome, readJson, repositoryFile, writeJson } from './process.mjs';
import { qualityPresets, validateProjectType } from './project-types.mjs';

export const projectFile = (root) => repositoryFile(root, 'rencode.json', 't3gentle.json');
export const roles = {
  orchestrator: 'Orquestación', research: 'Exploración', implementation: 'Implementación',
  review: 'Revisión', test: 'Verificación', design: 'Diseño',
  frontend: 'Frontend', backend: 'Backend', devops: 'DevOps', judgeA: 'Juez A', judgeB: 'Juez B',
};
export const optionalSkills = {
  impeccable: { source: 'pbakaus/impeccable#89dd7ea1627fa5a68fc528212293fa9e46ee8972', skill: 'impeccable' },
  shadcn: { source: 'shadcn-ui/ui#0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4', skill: 'shadcn' },
};

const drivers = {
  codex: { skillAgent: 'codex', graphTarget: 'codex' },
  opencode: { skillAgent: 'opencode', graphTarget: 'opencode' },
  antigravity: { skillAgent: 'antigravity' },
  claudeAgent: { skillAgent: 'claude-code', graphTarget: 'claude' },
  cursor: { skillAgent: 'cursor', graphTarget: 'cursor' },
};

const profileName = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const reservedName = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
export const validName = (name) => typeof name === 'string' && profileName.test(name) && !reservedName.test(name);
const routeToken = /^[a-zA-Z0-9][a-zA-Z0-9_./:@+-]{0,199}$/;
const gitSource = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+(?:#[a-zA-Z0-9_.\/-]+)?$/;
const profileDirectory = join(profileHome, 'profiles');
const packDirectory = join(profileHome, 'skill-packs');
const skillDirectory = join(profileHome, 'skills');
const catalogPath = join(profileHome, 'skills.json');

const efforts = { codex: 'reasoningEffort', claudeAgent: 'effort', antigravity: 'thinking_level', opencode: 'variant' };
const presetModels = new Set(['codex:gpt-6.2-sol', 'codex:gpt-6.1-terra',
  'antigravity:gemini-4-hydrogen', 'antigravity:gemini-4-neon']);

function configuredEffort(route, options) {
  const id = Object.hasOwn(efforts, route.driver) ? efforts[route.driver] : undefined;
  const extraHigh = route.model.split('/').at(-1) === 'gpt-6.2-sol';
  const knownModel = presetModels.has(`${route.driver}:${route.model}`);
  const selected = id && options.find((option) => option.id === id);
  if (!selected && (!id || !knownModel)) return options;
  if (route.driver === 'opencode' && !['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'].includes(selected?.value)) return options;
  const value = extraHigh ? 'xhigh' : ['high', 'xhigh', 'max', 'ultra'].includes(selected?.value) ? 'high' : 'medium';
  if (!selected) return [...options, { id, value }];
  return options.map((option) => option.id === id ? { id, value } : option);
}

function checkSkill(name, entry) {
  if (!validName(name) || Object.hasOwn(optionalSkills, name) || !entry ||
      typeof entry.source !== 'string' || !gitSource.test(entry.source) || !validName(entry.skill)) {
    throw new Error(`Skill inválida en el catálogo personal: ${name}. Usa source: dueño/repo y un identificador skill.`);
  }
  return { source: entry.source, skill: entry.skill };
}

function customSkills() {
  const legacy = readJson(catalogPath) ?? {};
  if (typeof legacy !== 'object' || Array.isArray(legacy)) throw new Error(`Catálogo inválido en ${catalogPath}.`);
  const saved = Object.fromEntries(readNames(skillDirectory).map((name) => [name, readJson(join(skillDirectory, `${name}.json`))]));
  const catalog = { ...legacy, ...saved };
  return Object.fromEntries(Object.entries(catalog).map(([name, entry]) => [name, checkSkill(name, entry)]));
}

export function skillsCatalog() {
  return { ...optionalSkills, ...customSkills() };
}

export function saveSkill(entry, replace) {
  const name = entry?.name;
  const skill = checkSkill(name, entry);
  if (Object.hasOwn(customSkills(), name) && !replace) throw new Error(`Ya existe la skill ${name}.`);
  saveNamed(skillDirectory, name, skill, replace);
  return { name, ...skill };
}

function checkExtras(extras, catalog) {
  if (!Array.isArray(extras) || extras.some((skill) => !validName(skill))) {
    throw new Error('Usa una lista de IDs de skills en extras. Usa [] para instalar solo la base.');
  }
  for (const skill of extras) {
    if (catalog && !Object.hasOwn(catalog, skill)) throw new Error(`Falta ${skill} en el catálogo personal de skills.`);
  }
  return [...new Set(extras)];
}

function readNames(directory) {
  try {
    return readdirSync(directory).filter((file) => file.endsWith('.json') && validName(file.slice(0, -5)))
      .map((file) => file.slice(0, -5)).sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function checkPack(pack, catalog) {
  if (!validName(pack?.name)) throw new Error('El paquete requiere un nombre válido.');
  return { name: pack.name, extras: checkExtras(pack.extras, catalog) };
}

function loadPack(name) {
  if (!validName(name)) throw new Error('Nombre de paquete inválido.');
  const pack = readJson(join(packDirectory, `${name.toLowerCase()}.json`));
  if (!pack) throw new Error(`No hay un paquete guardado como ${name}.`);
  return checkPack(pack);
}

export function skillPacks() {
  return readNames(packDirectory).map(loadPack);
}

export function savePack(entry, replace) {
  const pack = checkPack(entry, skillsCatalog());
  saveNamed(packDirectory, pack.name.toLowerCase(), pack, replace);
  return pack;
}

export function selectedSkills(profile, catalog = skillsCatalog(), resolvePack = loadPack) {
  const ids = [...profile.extras, ...(profile.skillPacks ?? []).flatMap((name) => resolvePack(name).extras)];
  return checkExtras(ids, catalog).map((id) => ({ id, ...catalog[id] }));
}

function checkRoute(route, role) {
  if (!route || !['provider', 'driver', 'model'].every((key) => typeof route[key] === 'string' && routeToken.test(route[key]))) {
    throw new Error(`Define proveedor, driver y modelo válidos para ${roles[role]}.`);
  }
  const selection = { provider: route.provider, driver: route.driver, model: route.model };
  if (route.fallbackModel !== undefined) {
    if (typeof route.fallbackModel !== 'string' || !routeToken.test(route.fallbackModel)) {
      throw new Error(`El modelo de respaldo para ${roles[role]} es inválido.`);
    }
    selection.fallbackModel = route.fallbackModel;
  }
  if (route.options !== undefined) {
    if (!Array.isArray(route.options) || route.options.length > 16 || route.options.some((option) =>
      !option || typeof option.id !== 'string' || !routeToken.test(option.id) ||
      !(typeof option.value === 'boolean' || (typeof option.value === 'string' && routeToken.test(option.value))))) {
      throw new Error(`Usa las opciones {id, value} del selector de T3 para ${roles[role]}.`);
    }
  }
  const options = configuredEffort(route, (route.options ?? []).map(({ id, value }) => ({ id, value })));
  if (options.length || route.options) selection.options = options;
  return selection;
}

export function validateProfile(profile) {
  if (profile?.version !== 1 || !validName(profile.name)) {
    throw new Error('El perfil requiere version: 1 y un nombre válido con letras, números, guiones o guiones bajos.');
  }
  const configured = Object.entries(profile.roles ?? {});
  if (!profile.roles?.orchestrator || configured.some(([role]) => !Object.hasOwn(roles, role))) {
    throw new Error('El perfil requiere el rol orchestrator. Roles válidos: ' + Object.keys(roles).join(', '));
  }
  const packs = profile.skillPacks ?? [];
  if (!Array.isArray(packs) || packs.some((name) => !validName(name))) {
    throw new Error('Usa una lista de nombres válidos en skillPacks.');
  }
  if (typeof profile.codegraph !== 'boolean') throw new Error('El perfil requiere codegraph: true o false.');
  const gentleMode = profile.gentleMode;
  if (gentleMode !== undefined && !['reuse', 'install'].includes(gentleMode)) {
    throw new Error('Selecciona reuse o install para Gentle AI.');
  }
  const localSkills = checkExtras(profile.localSkills ?? []);
  if (profile.qualityPreset !== undefined && !qualityPresets.includes(profile.qualityPreset)) {
    throw new Error(`Tipo de proyecto desconocido: ${profile.qualityPreset}.`);
  }
  const reviewPolicy = profile.reviewPolicy;
  if (reviewPolicy !== undefined && !['requested', 'requested-or-high-risk'].includes(reviewPolicy)) {
    throw new Error('La política de juicio debe ser requested o requested-or-high-risk.');
  }
  const type = profile.projectType === undefined ? undefined : validateProjectType(profile.projectType);
  if (type && type.name !== profile.qualityPreset) throw new Error('El tipo guardado debe coincidir con qualityPreset.');
  return {
    version: 1, name: profile.name,
    roles: Object.fromEntries(configured.map(([role, route]) => [role, checkRoute(route, role)])),
    extras: checkExtras(profile.extras),
    ...(packs.length ? { skillPacks: [...new Set(packs.map((name) => name.toLowerCase()))] } : {}),
    ...(reviewPolicy ? { reviewPolicy } : {}),
    ...(profile.qualityPreset ? { qualityPreset: profile.qualityPreset } : {}),
    ...(type ? { projectType: type } : {}),
    ...(gentleMode ? { gentleMode } : {}),
    ...(localSkills.length ? { localSkills } : {}),
    codegraph: profile.codegraph,
  };
}

export function loadProject(root) {
  const profile = readJson(projectFile(root));
  return profile === undefined ? undefined : validateProfile(profile);
}

export function loadTemplate(name) {
  if (!validName(name)) throw new Error('Nombre de perfil inválido.');
  const profile = readJson(join(profileDirectory, `${name}.json`));
  if (!profile) throw new Error(`No hay un perfil guardado como ${name}.`);
  return validateProfile(profile);
}

export function templates() {
  return readNames(profileDirectory).map(loadTemplate);
}

export function updateProfileEfforts() {
  const updated = [];
  for (const name of readNames(profileDirectory)) {
    const path = join(profileDirectory, `${name}.json`);
    const previous = readJson(path);
    const profile = validateProfile(previous);
    const updatedRoles = Object.fromEntries(Object.entries(previous.roles).map(([role, route]) => {
      const options = profile.roles[role].options;
      return [role, isDeepStrictEqual(route.options, options) ? route : { ...route, options }];
    }));
    if (isDeepStrictEqual(previous.roles, updatedRoles)) continue;
    writeJson(path, { ...previous, roles: updatedRoles });
    updated.push(name);
  }
  return updated;
}

function saveNamed(directory, name, value, replace) {
  const path = join(directory, `${name}.json`);
  if (!replace && readJson(path) !== undefined) throw new Error(`Ya existe una entrada guardada como ${name}.`);
  mkdirSync(directory, { recursive: true });
  writeJson(path, value);
}

export function saveTemplate(entry, replace) {
  const profile = validateProfile(entry);
  selectedSkills(profile);
  saveNamed(profileDirectory, profile.name, profile, replace);
  return profile;
}

export function exportLibrary() {
  const skills = Object.entries(customSkills()).map(([name, entry]) => ({ name, ...entry }));
  return { version: 1, skills, skillPacks: skillPacks(), profiles: templates() };
}

function pendingEntries(incoming, current, replace) {
  const key = ({ name }) => name.toLowerCase();
  const existing = new Map(current.map((entry) => [key(entry), entry]));
  const seen = new Set();
  return incoming.filter((entry) => {
    const id = key(entry);
    if (seen.has(id)) throw new Error(`Entrada repetida en el archivo: ${entry.name}.`);
    seen.add(id);
    const previous = existing.get(id);
    if (isDeepStrictEqual(previous, entry)) return false;
    if (previous && previous.name !== entry.name) throw new Error(`Usa el nombre existente ${previous.name} al importar ${entry.name}.`);
    if (previous && !replace) throw new Error(`El archivo difiere de la entrada guardada ${entry.name}.`);
    return true;
  });
}

export function planLibrary(document, replace, current = exportLibrary()) {
  if (document?.version !== 1 || !['skills', 'skillPacks', 'profiles'].every((field) => Array.isArray(document[field]))) {
    throw new Error('La biblioteca requiere version: 1 y las listas skills, skillPacks y profiles.');
  }
  const skills = document.skills.map((entry) => ({ name: entry?.name, ...checkSkill(entry?.name, entry) }));
  const catalog = { ...optionalSkills, ...Object.fromEntries([...current.skills, ...skills].map((entry) => [entry.name, entry])) };
  const packs = document.skillPacks.map((entry) => checkPack(entry, catalog));
  const available = new Map([...current.skillPacks, ...packs].map((pack) => [pack.name.toLowerCase(), pack]));
  const profiles = document.profiles.map(validateProfile);
  for (const profile of profiles) {
    selectedSkills(profile, catalog, (name) => {
      const pack = available.get(name);
      if (!pack) throw new Error(`Falta el paquete ${name} en la biblioteca.`);
      return pack;
    });
  }
  return {
    skills: pendingEntries(skills, current.skills, replace),
    skillPacks: pendingEntries(packs, current.skillPacks, replace),
    profiles: pendingEntries(profiles, current.profiles, replace),
  };
}

export function importLibrary(plan, replace) {
  for (const entry of plan.skills) saveSkill(entry, replace);
  for (const pack of plan.skillPacks) savePack(pack, replace);
  for (const profile of plan.profiles) saveTemplate(profile, replace);
}

export function validateTypeSkills(types, library) {
  const catalog = { ...optionalSkills, ...Object.fromEntries(library.skills.map((entry) => [entry.name, entry])) };
  const packs = new Map(library.skillPacks.map((pack) => [pack.name.toLowerCase(), pack]));
  for (const type of types) {
    selectedSkills(type, catalog, (name) => {
      const pack = packs.get(name);
      if (!pack) throw new Error(`Falta el paquete ${name} del tipo ${type.name}.`);
      return pack;
    });
  }
}

export function compatibleTargets(profile, key) {
  const targets = Object.values(profile.roles).map(({ driver }) => Object.hasOwn(drivers, driver) ? drivers[driver][key] : undefined);
  return [...new Set(targets.filter(Boolean))];
}
