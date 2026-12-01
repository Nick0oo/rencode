#!/usr/bin/env node
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { readJson, readText, writeText } from '../src/process.mjs';
import { exportLibrary, importLibrary } from '../src/profiles.mjs';
import { loadProjectTypes } from '../src/project-types.mjs';
import { starterUpdates, validateStarter } from '../src/shared-library.mjs';

const home = homedir();
const repo = fileURLToPath(new URL('../', import.meta.url));
const source = join(repo, 'skills', 'rencode');
const descriptor = readFileSync(join(source, 'SKILL.md'), 'utf8');
const aliases = ['t3', 't3gentle'].map((name) => [name, readFileSync(join(repo, 'skills', name, 'SKILL.md'), 'utf8')]);
const resources = ['references/setup.md', 'references/library.md', 'references/workflow.md',
  'references/judgment.md', 'references/stacks.md', 'references/design.md', 'references/contributing.md',
  'references/runtime.md', 'references/parallel.md',
  'assets/starter.json', 'assets/biome.json', 'assets/project-types.json']
  .map((name) => [name, readFileSync(join(source, name), 'utf8')]);
const roots = process.env.RENCODE_SKILLS_HOME ? [resolve(process.env.RENCODE_SKILLS_HOME)] : [...new Set([
  join(home, '.agents', 'skills'),
  join(process.env.CLAUDE_CONFIG_DIR || join(home, '.claude'), 'skills'),
  join(home, '.gemini', 'config', 'skills'),
])];

function ownsSlot(target) {
  const previous = readText(join(target, 'SKILL.md'));
  return previous === undefined || /^\s*author: (?:rencode|t3gentle)\s*$/m.test(previous);
}

for (const root of roots) {
  const target = join(root, 'rencode');
  if (!ownsSlot(target)) throw new Error(`Ya existe una skill distinta en ${target}.`);
}

const starterFile = 'assets/starter.json';
const library = validateStarter(readJson(join(source, starterFile)), loadProjectTypes());
const previous = roots.map((root) => readJson(join(root, 'rencode', starterFile))).find(Boolean);
const libraryPlan = starterUpdates(library, previous, exportLibrary());
const runner = buildSync({ entryPoints: [join(repo, 'src', 'agent.mjs')], bundle: true,
  platform: 'node', format: 'esm', target: 'node22', write: false,
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
}).outputFiles[0].text;

for (const root of roots) {
  const target = join(root, 'rencode');
  const files = [
    [join(target, 'scripts', 'runner.mjs'), runner],
    ...resources.map(([name, content]) => [join(target, name), content]),
    [join(target, 'SKILL.md'), descriptor],
  ];
  for (const [name, content] of aliases) {
    const slot = join(root, name);
    if (ownsSlot(slot)) files.push([join(slot, 'SKILL.md'), content]);
    else console.warn(`Se conserva la skill existente en ${slot}.`);
  }
  for (const [path, content] of files) {
    mkdirSync(dirname(path), { recursive: true });
    writeText(path, content);
  }
  console.log(`rencode disponible en ${root}`);
}
importLibrary(libraryPlan, true);
console.log('Abre T3 Code y selecciona $rencode en el compositor.');
