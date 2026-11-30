import { mkdtempSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { execute, readJson, repositoryFile, run, writeJson } from './process.mjs';

export function loadChecks(root, suite, { optional = false } = {}) {
  const file = repositoryFile(root, 'rencode-checks.json', 't3gentle-checks.json');
  const config = readJson(file);
  if (optional && (config === undefined || (config?.version === 1 && config.suites && !Object.hasOwn(config.suites, suite)))) return undefined;
  const checks = config?.version === 1 && config.suites && Object.hasOwn(config.suites, suite) ? config.suites[suite] : undefined;
  return validateChecks(checks, `Suite ${suite} en ${basename(file)}`);
}

export function validateChecks(checks, label, { allowEmpty = false } = {}) {
  if (!Array.isArray(checks) || (!allowEmpty && !checks.length) || checks.some((item) =>
    typeof item?.name !== 'string' || !item.name.trim() || !Array.isArray(item.command) || !item.command[0]?.trim?.() ||
    item.command.some((argument) => typeof argument !== 'string' || argument.includes('\0')) ||
    (item.directory !== undefined && (typeof item.directory !== 'string' || !item.directory ||
      isAbsolute(item.directory) || win32.isAbsolute(item.directory) || item.directory.split(/[\\/]/).includes('..'))))) {
    throw new Error(`${label}: lista de comprobaciones inválida.`);
  }
  return checks.map(({ name, command, directory }) => ({ name, command, ...(directory ? { directory } : {}) }));
}

function projectCheck(item, candidate, env) {
  const { name, command, directory, reason } = item;
  if (!command) return { name, directory, status: 'unverified', error: reason };
  if (!directory) return check(name, command[0], command.slice(1), candidate, env);
  try {
    const path = realpathSync(resolve(candidate, directory));
    const inside = relative(realpathSync(candidate), path);
    if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
      throw new Error('La carpeta de la comprobación está fuera del candidato.');
    }
    return { ...check(name, command[0], command.slice(1), path, env), directory };
  } catch (error) {
    return { name, command, directory, status: 'unverified', error: error.message };
  }
}

function check(name, command, args, cwd, env) {
  console.log(`\n${name}: ${[command, ...args].join(' ')}`);
  const result = execute(command, args, { cwd, env });
  return {
    name, command: [command, ...args],
    status: result.error || result.signal ? 'unverified' : result.status === 0 ? 'passed' : 'failed',
    exitCode: result.status, error: result.error?.message || result.signal || undefined,
  };
}

export function verify(root, commands, suite) {
  const readGit = (args, env) => run('git', args, { cwd: root, env, capture: true }).trimEnd();
  const localVariables = new Set(readGit(['rev-parse', '--local-env-vars']).split(/\r?\n/));
  const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !localVariables.has(key.toUpperCase())));
  const reportDir = readGit(['rev-parse', '--path-format=absolute', '--git-path', 't3gentle/verification'], cleanEnv);
  const base = execute('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: root, env: cleanEnv, capture: true });
  if (base.error || ![0, 1].includes(base.status)) throw new Error(`Git no pudo resolver HEAD: ${base.error?.message || base.stderr?.trim()}`);
  const head = base.status === 0 ? base.stdout.trim() : null;

  const tempParent = realpathSync(tmpdir());
  const temporary = mkdtempSync(join(tempParent, 't3gentle-verify-'));
  const candidate = join(temporary, 'candidate');
  const gitEnv = { ...cleanEnv, GIT_INDEX_FILE: join(temporary, 'index') };
  try {
    mkdirSync(candidate);
    readGit(['read-tree', head ?? '--empty'], gitEnv);
    readGit(['add', '--all', '--', '.'], gitEnv);
    const tree = readGit(['write-tree'], gitEnv);
    const checks = [check('Git diff', 'git', ['diff', '--cached', '--check', ...(head ? [head] : []), '--'], root, gitEnv)];

    const resolveCommands = typeof commands === 'function';
    if (resolveCommands || commands.length) {
      let scheduled = [];
      try {
        const entries = readGit(['ls-files', '--stage', '-z'], gitEnv).split('\0');
        if (entries.some((entry) => entry.startsWith('160000 '))) {
          throw new Error('El árbol contiene submódulos. La copia aislada requiere su contenido.');
        }
        const prefix = `${candidate.replace(/\\/g, '/')}/`;
        readGit(['checkout-index', '--all', `--prefix=${prefix}`], gitEnv);
        scheduled = resolveCommands ? commands(candidate) : commands;
      } catch (error) {
        const unavailable = resolveCommands ? [{ name: 'Controles del proyecto' }] : commands;
        checks.push(...unavailable.map(({ name, command, directory }) => ({ name, command, directory, status: 'unverified', error: error.message })));
      }
      for (const item of scheduled) checks.push(projectCheck(item, candidate, cleanEnv));
    }

    const createdAt = new Date().toISOString();
    mkdirSync(reportDir, { recursive: true });
    const path = join(reportDir, `${createdAt.replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}.json`);
    writeJson(path, { version: 1, createdAt, head, tree, suite, checks });
    for (const item of checks) console.log(`${item.name}: ${item.status}${item.error ? ` (${item.error})` : ''}`);
    console.log(`Evidencia: ${path}`);
    return checks.every(({ status }) => status === 'passed') ? 0 : 1;
  } finally {
    const actual = realpathSync(temporary);
    if (dirname(actual) === tempParent && basename(actual).startsWith('t3gentle-verify-')) {
      rmSync(actual, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}
