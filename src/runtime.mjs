import { mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { execute, gitPrivatePath, readJson, readText, writeJson } from './process.mjs';
import { loadProject, projectFile, roles, validName } from './profiles.mjs';
import { profileQuality } from './project-types.mjs';
import { workspaceSkill } from './local-skills.mjs';

const routes = {
  orchestrator: ['Orquestador', 'Define el alcance, decide el reparto y reúne la evidencia.'],
  research: ['ODD Explorer', 'Resuelve una duda concreta y devuelve evidencia con rutas.', 'research'],
  implementation: ['ODD Worker', 'Implementa una unidad de trabajo con sus pruebas.', 'implementation'],
  test: ['ODD Verify', 'Contrasta criterios con resultados reproducibles.', 'test'],
  review: ['Revisor', 'Revisa cambios y devuelve hallazgos con evidencia.', 'review'],
  design: ['Diseño', 'Propone un flujo y sus criterios de calidad.', 'design'],
  frontend: ['ODD Worker', 'Implementa interfaz, estados y accesibilidad.', 'implementation'],
  backend: ['ODD Worker', 'Implementa el contrato, las reglas y la persistencia.', 'implementation'],
  devops: ['ODD Worker', 'Prepara CI, contenedores o infraestructura.', 'implementation'],
  judgeA: ['Judgment Day', 'Emite un juicio independiente del candidato.', 'review'],
  judgeB: ['Judgment Day', 'Emite un juicio independiente del candidato.', 'review'],
};

const specialists = { next: ['frontend'], astro: ['frontend', 'design'], payload: ['backend'],
  fastapi: ['backend', 'frontend'], go: ['backend'], rust: ['backend'], devops: ['devops'] };

export function roleMatrix(profile, capabilities) {
  const specialty = specialists[profileQuality(profile)] ?? ['implementation'];
  const ids = [...new Set(['orchestrator', 'research', ...specialty, 'test', 'review', ...Object.keys(profile?.roles ?? {})])];
  return ids.map((id) => {
    const [worker, purpose, t3Role] = routes[id];
    const route = profile?.roles[id];
    const problem = route && capabilities ? routeProblem(route, t3Role, capabilities) : undefined;
    return { id, label: roles[id], worker, purpose, ...(t3Role ? { t3Role } : {}), route: route ?? null,
      ...(problem ? { unavailable: problem } : {}) };
  });
}

export function routeProblem(route, t3Role, capabilities) {
  if (!Array.isArray(capabilities.providers)) throw new Error('El catálogo de T3 no contiene providers.');
  const provider = capabilities.providers.find(({ providerInstanceId }) => providerInstanceId === route.provider);
  if (!provider || provider.driverKind !== route.driver) return `Instancia de proveedor sin confirmar: ${route.provider}.`;
  if (t3Role && !provider.canRunChildTask) return `T3 no ofrece subagentes para ${route.provider} en esta sesión.`;
  if (t3Role && capabilities.inheritedProviderInstanceId && capabilities.inheritedProviderInstanceId !== route.provider &&
      provider.canRunCrossProviderChildTask === false) return `T3 no puede delegar a ${route.provider} desde el proveedor actual.`;
  const model = provider.models?.find(({ id }) => id === route.model);
  if (!model) return `Modelo sin confirmar en el catálogo devuelto por T3: ${route.model}.`;
  const unsupported = (route.options ?? []).find(({ id, value }) =>
    !model.options?.some((option) => option.id === id && option.values?.includes(value)));
  return unsupported ? `T3 no anuncia ${unsupported.id}=${unsupported.value} para ${route.model}.` : undefined;
}

function localFile(path) {
  try { return statSync(path).isFile(); }
  catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    return false;
  }
}

export function relativeInWorkspace(path) {
  return typeof path === 'string' && !!path.trim() && !isAbsolute(path) && !win32.isAbsolute(path) &&
    !/[:\0]/.test(path) && !path.split(/[\\/]/).includes('..');
}

function workspacePath(root, path) {
  const location = relative(root, path);
  return location && location !== '..' && !location.startsWith(`..${sep}`) && !isAbsolute(location)
    ? location.split(sep).join('/') : undefined;
}

export function gentleStatus(root) {
  const home = homedir();
  const probe = execute('gentle-ai', ['--version'], { capture: true, cwd: root });
  const cli = probe.status === 0 ? probe.stdout.trim() : null;
  const state = readJson(join(process.env.GENTLE_AI_HOME || join(home, '.gentle-ai'), 'state.json'));
  const registeredAgents = Array.isArray(state?.installed_agents) ? state.installed_agents : [];
  const candidates = (base) => ['AGENTS.md', '.codex/AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md',
    '.gemini/config/gentle-ai/guidance.md'].map((path) => join(base, path));
  const codex = process.env.CODEX_HOME || join(home, '.codex');
  const claude = process.env.CLAUDE_CONFIG_DIR || join(home, '.claude');
  const files = new Set([...(root ? candidates(root) : []), join(codex, 'AGENTS.md'), join(claude, 'CLAUDE.md'),
    join(home, '.gemini', 'config', 'gentle-ai', 'guidance.md')]);
  const guidance = [...files].filter((file) => localFile(file) && /<!--\s*gentle-ai:(?:orchestrator|agent-routing)\b/i.test(readText(file)));
  return { cli, registeredAgents, guidance, recommendedMode: guidance.length || registeredAgents.length ? 'reuse' : 'install' };
}

const setupFile = (root) => gitPrivatePath(root, 'rencode/onboarding.json');
export function readOnboarding(root) {
  return readJson(setupFile(root));
}

export function saveOnboarding(root, profile, skillsFrom) {
  const path = setupFile(root);
  const previous = readJson(path);
  mkdirSync(dirname(path), { recursive: true });
  writeJson(path, { version: 1, profile: profile.name, gentleMode: profile.gentleMode ?? 'install',
    ...(skillsFrom || previous?.skillsFrom ? { skillsFrom: skillsFrom ? resolve(root, skillsFrom) : previous.skillsFrom } : {}) });
}

function diskRegistry(root) {
  const file = join(root, '.atl', 'skill-registry.md');
  return (readText(file) ?? '').split(/\r?\n/).flatMap((line) => {
    const row = /^\|\s*`([^`]+)`\s*\|\s*(.*?)\s*\|\s*(project|user)\s*\|\s*`([^`]+)`\s*\|$/.exec(line);
    return row ? [{ name: row[1], description: row[2], scope: row[3], path: row[4] }] : [];
  });
}

export function skillRegistry(root) {
  const result = execute('gentle-ai', ['skill-registry', 'list', '--json', '--cwd', root], { cwd: root, capture: true });
  const entries = result.status === 0 ? JSON.parse(result.stdout) : diskRegistry(root);
  const fileRows = entries.flatMap(({ name, description, path }) => {
    if (!validName(name) || typeof path !== 'string' || basename(path) !== 'SKILL.md') return [];
    const absolute = resolve(root, path);
    return localFile(absolute) ? [{ name, description, path: absolute, workspacePath: workspacePath(root, absolute) }] : [];
  });
  return { source: result.status === 0 ? 'gentle-ai' : fileRows.length ? 'gentle-ai-cache' : 'unavailable', skills: fileRows };
}

function trackedFromHead(root, path) {
  const version = execute('git', ['cat-file', '-e', `HEAD:${path}`], { cwd: root, capture: true });
  const diff = execute('git', ['diff', '--quiet', 'HEAD', '--', path], { cwd: root, capture: true });
  return version.status === 0 && diff.status === 0;
}

export function requireWorktreeProfile(root) {
  const file = basename(projectFile(root));
  if (!trackedFromHead(root, file)) throw new Error(`El perfil ${file} debe existir con estos cambios en HEAD para usar otro worktree.`);
}

export function prepareDelegation(root, input, capabilities) {
  const profile = loadProject(root);
  if (!profile) throw new Error('Configura el perfil de rencode en este checkout antes de delegar.');
  const { role, objective, evidence, paths = [], skills = [], spec, isolation = 'shared', mode = 'wait' } = input ?? {};
  const info = Object.hasOwn(routes, role) ? routes[role] : undefined;
  if (!info?.[2] || typeof objective !== 'string' || !objective.trim() || typeof evidence !== 'string' || !evidence.trim() ||
      !Array.isArray(paths) || !paths.every(relativeInWorkspace) || !Array.isArray(skills) || !skills.every(validName) ||
      (spec !== undefined && !relativeInWorkspace(spec)) || !['shared', 'worktree'].includes(isolation) || !['wait', 'async'].includes(mode)) {
    throw new Error('El encargo requiere rol delegado, objetivo, evidencia y rutas relativas del checkout.');
  }
  const route = profile.roles[role];
  if (!route) throw new Error(`El perfil no tiene modelo guardado para ${roles[role]}.`);
  const unavailable = capabilities && routeProblem(route, info[2], capabilities);
  if (unavailable) throw new Error(unavailable);
  if (isolation === 'worktree') requireWorktreeProfile(root);
  const registry = skills.length ? skillRegistry(root) : { source: 'not-needed', skills: [] };
  const refs = [...new Set(skills)].map((name) => {
    const entry = registry.skills.find((skill) => skill.name === name);
    const path = entry?.path ?? workspaceSkill(root, name);
    if (!path) throw new Error(`Gentle no resolvió ${name} en este checkout.`);
    const local = workspacePath(root, path);
    if (isolation === 'worktree' && local && !trackedFromHead(root, local)) {
      throw new Error(`La skill ${name} debe existir con estos cambios en HEAD para usar otro worktree.`);
    }
    return local ?? path;
  });
  if (spec && !localFile(resolve(root, spec))) throw new Error(`El documento de trabajo no existe: ${spec}.`);
  if (spec && isolation === 'worktree' && !trackedFromHead(root, spec.replace(/\\/g, '/'))) {
    throw new Error(`El documento ${spec} debe existir con estos cambios en HEAD para usar otro worktree.`);
  }
  const task = [`${info[0]} · ${objective.trim()}`, info[1], ...(paths.length ? [`Alcance: ${paths.join(', ')}.`] : []),
    ...(spec ? [`Especificación: ${spec}.`] : []),
    ...(refs.length ? [`Lee estas skills desde tu checkout antes de trabajar:\n${refs.map((path) => `- ${path}`).join('\n')}`] : []),
    `Entrega: ${evidence.trim()}`, 'Resuelve este encargo en tu hilo. Informa skill_resolution y los archivos SKILL.md que leíste.'].join('\n\n');
  return { role: info[2], target: { providerInstanceId: route.provider, driverKind: route.driver, model: route.model, options: route.options ?? [] },
    task, isolation, mode };
}
