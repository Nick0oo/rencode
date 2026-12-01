import { mkdirSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { gitPrivatePath, readJson, run, writeJson } from './process.mjs';
import { loadProject, roles, validName } from './profiles.mjs';
import { relativeInWorkspace, requireWorktreeProfile, routeProblem } from './runtime.mjs';

function overlaps(a, b) {
  return a === '.' || b === '.' || a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}

export function planWork(input) {
  const { name, tasks, maxParallel = 2 } = input ?? {};
  if (!validName(name) || !Array.isArray(tasks) || !tasks.length || !Number.isSafeInteger(maxParallel) || maxParallel < 1) {
    throw new Error('El plan necesita nombre, unidades de trabajo y una concurrencia positiva.');
  }
  const seen = new Set();
  const work = tasks.map((entry) => {
    const { id, title, role, objective, evidence, writes = [], dependsOn = [] } = entry ?? {};
    if (!validName(id) || seen.has(id) || !Object.hasOwn(roles, role) ||
        ![title, objective, evidence].every((text) => typeof text === 'string' && text.trim()) ||
        !Array.isArray(writes) || !writes.every(relativeInWorkspace) || !Array.isArray(dependsOn) || !dependsOn.every(validName)) {
      throw new Error(`Unidad de trabajo inválida: ${id ?? '(sin ID)'}.`);
    }
    seen.add(id);
    const paths = writes.map((path) => posix.normalize(path.replace(/\\/g, '/')).replace(/\/$/, '').toLowerCase());
    return { id, title, role, objective, evidence, writes, dependsOn: [...new Set(dependsOn)], paths };
  });
  for (const task of work) {
    const missing = task.dependsOn.find((id) => !seen.has(id));
    if (missing) throw new Error(`${task.id} depende de una unidad inexistente: ${missing}.`);
  }
  const waves = [];
  const completed = new Set();
  while (completed.size < work.length) {
    const wave = [];
    const written = [];
    for (const task of work) {
      if (wave.length === maxParallel) break;
      if (completed.has(task.id) || !task.dependsOn.every((id) => completed.has(id))) continue;
      if (task.paths.some((path) => written.some((other) => overlaps(path, other)))) continue;
      wave.push(task.id);
      written.push(...task.paths);
    }
    if (!wave.length) throw new Error('El plan contiene un ciclo entre unidades de trabajo.');
    waves.push(wave);
    for (const id of wave) completed.add(id);
  }
  return { version: 1, name, maxParallel, tasks: work.map(({ paths: _, ...task }) => task), waves };
}

export function saveWorkPlan(root, plan) {
  const path = gitPrivatePath(root, `rencode/plans/${plan.name}.json`);
  mkdirSync(dirname(path), { recursive: true });
  writeJson(path, plan);
}

export function readWorkPlan(root, name) {
  if (!validName(name)) throw new Error('Nombre de plan inválido.');
  const plan = readJson(gitPrivatePath(root, `rencode/plans/${name}.json`));
  if (!plan) throw new Error(`No hay un plan guardado como ${name}.`);
  return planWork(plan);
}

export function prepareWorkThread(root, planName, id, capabilities) {
  const plan = readWorkPlan(root, planName);
  const unit = plan.tasks.find((task) => task.id === id);
  if (!unit) throw new Error(`No existe la unidad ${id} en ${planName}.`);
  const profile = loadProject(root);
  const route = profile?.roles[unit.role];
  if (!route) throw new Error(`Falta configurar ${roles[unit.role]}.`);
  const unavailable = capabilities && routeProblem(route, undefined, capabilities);
  if (unavailable) throw new Error(unavailable);
  const { provider, model, options } = route;
  if (unit.writes.length) requireWorktreeProfile(root);
  const base = unit.writes.length ? run('git', ['rev-parse', 'HEAD'], { cwd: root, capture: true }).trim() : undefined;
  const message = [unit.objective,
    ...(unit.writes.length ? [`Edita solo ${unit.writes.join(', ')}.`] : ['Este encargo es de lectura.']),
    `Entrega ${unit.evidence}`, `Unidad ${id} del plan ${planName}. Sigue el perfil de rencode del checkout.`].join('\n\n');
  return { title: unit.title, message, modelSelection: { instanceId: provider, model, options: options ?? [] },
    ...(base ? { workspaceStrategy: { type: 'worktree', baseRef: base, startFromOrigin: false } } : {}) };
}
