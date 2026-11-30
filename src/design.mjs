import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, repositoryFile, run, writeJson } from './process.mjs';

const file = 'rencode-project.json';
const designFile = (root) => repositoryFile(root, file, 't3gentle-project.json');
const placeholder = /^(?:tbd|todo|n\/?a|pendiente|por definir|sin definir|no sé|no se|da igual|luego|default)[.?!]*$/iu;
const answer = (value) => typeof value === 'string' && /\p{L}/u.test(value) && !placeholder.test(value.trim());
const bootstrap = /^(?:readme(?:\.[^/]+)?|licen[sc]e(?:\.[^/]+)?|\.gitignore|\.gitkeep|\.gitattributes|\.editorconfig|agents\.md|claude\.md|(?:rencode|t3gentle)(?:-checks)?\.json|assets\/icon\.svg)$/i;

function missingDesign(design) {
  const needs = [];
  if (design?.version !== 1) needs.push('version');
  for (const field of ['goal', 'firstFlow', 'architecture', 'rationale', 'data', 'access', 'deployment']) {
    if (!answer(design?.[field])) needs.push(field);
  }
  if (!Array.isArray(design?.stack) || !design.stack.length || !design.stack.every(answer)) needs.push('stack');
  if (!Array.isArray(design?.checks) || !design.checks.length ||
      !design.checks.every((check) => answer(check?.criterion) && answer(check?.method))) needs.push('checks');
  if (design?.approved !== true) needs.push('approved');
  return needs;
}

export function validateDesign(design) {
  const missing = missingDesign(design);
  if (missing.length) throw new Error(`Diseño pendiente. Completa y confirma: ${missing.join(', ')}.`);
  return design;
}

export function savedDesign(root) {
  return readJson(designFile(root));
}

export function designStatus(root) {
  const design = savedDesign(root);
  if (design !== undefined) return { required: true, missing: missingDesign(design) };
  const files = run('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root, capture: true });
  const existingProject = files.split('\0').some((name) => name && !bootstrap.test(name) && existsSync(join(root, name)));
  return { required: !existingProject, missing: existingProject ? [] : missingDesign(undefined) };
}

export function requireDesign(root) {
  const { required, missing } = designStatus(root);
  if (required && missing.length) {
    throw new Error(`Completa la entrevista de proyecto nuevo y guarda ${file}. Pendiente: ${missing.join(', ')}.`);
  }
}

export function saveDesign(root, design) {
  writeJson(designFile(root), validateDesign(design));
}
