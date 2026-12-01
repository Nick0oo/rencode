import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'cross-spawn';

export const pnpmDlxArgs = ['--config.package-manager-strict=false', 'dlx'];

const libraryHome = join(homedir(), '.rencode');
const previousHome = join(homedir(), '.t3gentle');
export const profileHome = process.env.RENCODE_HOME || process.env.T3GENTLE_HOME ||
  (existsSync(libraryHome) || !existsSync(previousHome) ? libraryHome : previousHome);

export function repositoryFile(root, preferred, previous) {
  const path = join(root, preferred);
  const legacy = join(root, previous);
  return existsSync(path) || !existsSync(legacy) ? path : legacy;
}

export function execute(command, args, { cwd, env, capture = false } = {}) {
  return spawnSync(command, args, {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['inherit', capture ? 'pipe' : 'inherit', capture ? 'pipe' : 'inherit'],
    windowsHide: true,
  });
}

export function run(command, args, options) {
  const result = execute(command, args, options);
  if (result.error) throw new Error(`${command}: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = result.stderr?.trim();
    throw new Error(`${command} ${args[0] || ''} terminó con ${result.signal || `código ${result.status}`}${detail ? `. ${detail}` : ''}`);
  }
  return result.stdout;
}

export function readText(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

export function readJson(path) {
  const text = readText(path);
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`JSON inválido en ${path}`);
  }
}

export function writeText(path, text) {
  if (readText(path) === text) return;
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, text, { flag: 'wx' });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

export function writeJson(path, data) {
  writeText(path, `${JSON.stringify(data, null, 2)}\n`);
}

export function gitRoot(cwd) {
  const result = execute('git', ['rev-parse', '--show-toplevel'], { cwd, capture: true });
  if (result.error) throw new Error(`Git: ${result.error.message}`);
  return result.status === 0 ? result.stdout.trim() : undefined;
}

export function gitPrivatePath(root, path) {
  return run('git', ['rev-parse', '--path-format=absolute', '--git-path', path], { cwd: root, capture: true }).trimEnd();
}
