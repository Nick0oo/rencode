import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { validName } from './profiles.mjs';

const workspaceRoots = ['skills', '.opencode/skills', '.claude/skills', '.gemini/skills', '.cursor/skills',
  '.github/skills', '.codex/skills', '.agent/skills', '.agents/skills', '.config/opencode/skills', '.gemini/config/skills'];
const ignored = new Set(['.git', 'node_modules']);

export function workspaceSkill(root, name) {
  return workspaceRoots.map((directory) => join(root, directory, name, 'SKILL.md')).find(existsSync);
}

function directorySkill(directory) {
  const file = join(directory, 'SKILL.md');
  if (!existsSync(file) || !statSync(file).isFile()) return undefined;
  const source = readFileSync(file, 'utf8');
  const header = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] ?? '';
  const field = (key) => header.match(new RegExp(`^${key}:\\s*([^\\r\\n]+)`, 'm'))?.[1].trim().replace(/^['"]|['"]$/g, '');
  const name = field('name') ?? basename(directory);
  if (!validName(name)) throw new Error(`ID de skill inválido en ${file}.`);
  return { name, description: field('description') ?? '', path: file };
}

export function listSkillDirectory(directory) {
  const base = realpathSync(resolve(directory));
  if (!statSync(base).isDirectory()) throw new Error(`Indica un directorio de skills: ${directory}.`);
  const single = directorySkill(base);
  if (single) return [single];
  return readdirSync(base, { withFileTypes: true })
    .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink()) && !ignored.has(entry.name) && !entry.name.startsWith('.'))
    .map(({ name }) => directorySkill(join(base, name))).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
}

function inventory(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).filter(({ name }) => !ignored.has(name)).flatMap((entry) => {
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) return [[path, 'directory'], ...inventory(root, path)];
    if (!entry.isFile()) throw new Error(`La skill contiene un archivo no regular: ${join(root, path)}.`);
    return [[path, createHash('sha256').update(readFileSync(join(root, path))).digest('hex')]];
  }).sort(([a], [b]) => a.localeCompare(b));
}

export function planSkillImports(root, names, directory) {
  const sources = directory === undefined ? [] : listSkillDirectory(resolve(root, directory));
  return names.map((name) => {
    const active = workspaceSkill(root, name);
    if (directory === undefined && active) return { name, path: active, action: 'reuse' };
    const matching = sources.filter((entry) => entry.name === name);
    if (matching.length !== 1) throw new Error(`Selecciona una fuente única para la skill ${name}.`);
    const source = realpathSync(dirname(matching[0].path));
    if (active && realpathSync(dirname(active)) === source) return { name, path: active, action: 'reuse' };
    const files = inventory(source);
    if (active) {
      if (!isDeepStrictEqual(files, inventory(dirname(active)))) throw new Error(`La skill ${name} ya existe con otro contenido en ${active}.`);
      return { name, path: active, action: 'reuse' };
    }
    const path = join(root, '.agents', 'skills', name, 'SKILL.md');
    if (existsSync(dirname(path))) throw new Error(`La carpeta de ${name} ya existe sin SKILL.md.`);
    return { name, path, source, action: 'copy' };
  });
}

export function applySkillImports(root, plan) {
  const workspace = realpathSync(root);
  const belongsToWorkspace = (path) => {
    const location = relative(workspace, realpathSync(path));
    return location !== '..' && !location.startsWith(`..${sep}`) && !isAbsolute(location);
  };
  for (const { source, path, action, name } of plan) {
    if (action !== 'copy') continue;
    const destination = dirname(path);
    const parent = dirname(destination);
    const existing = existsSync(parent) ? parent : dirname(parent);
    if (existsSync(existing) && !belongsToWorkspace(existing)) throw new Error('La carpeta de skills está fuera del checkout.');
    mkdirSync(parent, { recursive: true });
    const base = realpathSync(parent);
    if (!belongsToWorkspace(base)) throw new Error('La carpeta de skills está fuera del checkout.');
    const stage = mkdtempSync(join(base, '.rencode-skill-'));
    try {
      const staged = join(stage, name);
      cpSync(source, staged, { recursive: true, filter: (file) => !ignored.has(basename(file)) });
      const files = inventory(staged);
      if (existsSync(destination)) {
        if (!isDeepStrictEqual(files, inventory(destination))) throw new Error(`La skill ${name} cambió durante el onboarding.`);
        continue;
      }
      renameSync(staged, destination);
    } finally {
      if (dirname(stage) === base && basename(stage).startsWith('.rencode-skill-')) rmSync(stage, { recursive: true, force: true });
    }
  }
}
