import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { savedDesign } from './design.mjs';
import { readJson, readText } from './process.mjs';

const profileTypes = new Map([
  ['next', 'next'], ['landing-astro', 'astro'], ['payload', 'payload'], ['fastapi-postgres', 'fastapi'],
  ['go', 'go'], ['rust', 'rust'], ['devops', 'devops'], ['mantenimiento', 'maintenance'],
]);
export const qualityPresets = [...profileTypes.values()];
export const profileQuality = (profile) => profile?.qualityPreset ?? profileTypes.get(profile?.name?.toLowerCase());
const installedBiome = fileURLToPath(new URL('../assets/biome.json', import.meta.url));
const biomeConfig = existsSync(installedBiome) ? installedBiome :
  fileURLToPath(new URL('../skills/rencode/assets/biome.json', import.meta.url));

export const stackRules = {
  next: 'Mantén secretos y acceso a datos en servidor. Verifica tipos, build y el recorrido afectado.',
  astro: 'Usa islas para lo interactivo. Comprueba contenido, enlaces y la ruta generada.',
  payload: 'Verifica controles de acceso y hooks. Regenera los tipos y prueba las migraciones que cambien.',
  fastapi: 'Verifica el contrato OpenAPI, los permisos y la validación de entrada. Prueba cambios de datos en Postgres desechable.',
  go: 'Propaga context.Context y los errores. Añade casos de concurrencia cuando cambien contratos concurrentes.',
  rust: 'Propaga errores con Result. Usa Rustfmt y trata las advertencias de Clippy como fallos.',
  devops: 'Valida workflows y archivos de Docker antes de publicar. Documenta variables requeridas y reversión.',
  maintenance: 'Conserva las reglas del repo y su CI. Añade una prueba reproducible para cada regresión del encargo.',
};

function control(name, command, reason, directory) {
  return { name, ...(command ? { command } : { reason }), ...(directory ? { directory } : {}) };
}

function jsPreset(pkg) {
  if (!pkg) return undefined;
  const dependencies = { ...pkg.dependencies, ...pkg.devDependencies };
  return ['payload', 'astro', 'next'].find((name) => Object.hasOwn(dependencies, name)) ?? 'node';
}

const locks = [
  ['npm', ['package-lock.json', 'npm-shrinkwrap.json'], ['ci', '--ignore-scripts']],
  ['pnpm', ['pnpm-lock.yaml'], ['install', '--frozen-lockfile', '--ignore-scripts']],
  ['bun', ['bun.lock', 'bun.lockb'], ['install', '--frozen-lockfile', '--ignore-scripts']],
  ['yarn', ['yarn.lock'], undefined],
];

function packageManager(root, workspace, pkg) {
  const declared = [pkg?.packageManager, readJson(join(root, 'package.json'))?.packageManager]
    .find((value) => typeof value === 'string')?.split('@')[0];
  if (declared) return { declared, manager: locks.find(([name]) => name === declared) };
  const findLock = (base) => locks.find(([, files]) => files.some((file) => existsSync(join(base, file))));
  return { manager: findLock(workspace) ?? findLock(root) };
}

function jsControls(type, pkg, root, directory) {
  const workspace = join(root, directory ?? '');
  const { declared, manager } = packageManager(root, workspace, pkg);
  const run = manager?.[0] ?? 'npm';
  const scripts = pkg?.scripts ?? {};
  const configured = (key) => typeof scripts[key] === 'string' && scripts[key].trim() && !/no test specified/i.test(scripts[key]);
  const script = (label, names) => {
    const key = names.find(configured);
    const command = key && (!declared || manager) ? [run, 'run', key] : undefined;
    return control(label, command, key ? `Gestor ${declared} sin preset. Define una suite quality.` :
      `Falta un script ${names.join(' o ')} en package.json.`, directory);
  };
  const projectLint = script('Lint', ['lint', 'lint:check']);
  const configuredBiome = [workspace, root].some((base) => ['biome.json', 'biome.jsonc'].some((file) => existsSync(join(base, file))));
  const lint = projectLint.command ? projectLint : control('Lint Biome', pkg && [
    'npx', '--yes', '@biomejs/biome@2.4.0', 'lint', '--error-on-warnings',
    ...(configuredBiome ? [] : ['--config-path', biomeConfig]), '.',
  ], 'Falta package.json. Linter previsto: Biome.', directory);
  const checks = [
    lint,
    script('Tipos', type === 'astro' ? ['check', 'typecheck', 'type-check'] : ['typecheck', 'type-check', 'check:types']),
    script('Pruebas', ['test:ci', 'test:unit', 'test']),
    script('Build', ['build']),
  ];
  if (type === 'payload') checks.push(script('Tipos de Payload', ['generate:types', 'payload:types']));
  const selected = type === 'node' ? checks.filter(({ command }) => command) : checks;
  if (!selected.some(({ command }) => command && command[0] === run)) return selected;

  const lock = (base) => manager?.[1].some((file) => existsSync(join(base, file)));
  const workspaceLocked = lock(workspace);
  if (workspaceLocked || lock(root)) {
    const install = manager[2];
    selected.unshift(control('Dependencias JavaScript', install && [run, ...install],
      'Define la instalación reproducible del proyecto en la suite quality.', workspaceLocked ? directory : undefined));
  }
  return selected;
}

function pythonControls(root, directory) {
  const workspace = join(root, directory ?? '');
  const manifest = readText(join(workspace, 'pyproject.toml')) ?? '';
  const pytest = /\bpytest\b/i.test(manifest);
  const locked = existsSync(join(workspace, 'uv.lock'));
  const python = (tool, ...args) => locked ? ['uv', 'run', '--no-sync', tool, ...args] : ['python', '-m', tool, ...args];
  const configuredRuff = /\[tool\.ruff(?:\.|\])/.test(manifest) || ['ruff.toml', '.ruff.toml'].some((file) => existsSync(join(workspace, file)));
  const hasProject = !!manifest || existsSync(join(workspace, 'requirements.txt'));
  const checks = [
    control('Lint Ruff', hasProject && ['uvx', '--from', 'ruff==0.15.16', 'ruff', 'check',
      ...(configuredRuff ? [] : ['--select', 'E4,E7,E9,F,B,I']), '.'], 'Falta un proyecto Python para analizar con Ruff.', directory),
    control('Pruebas Python', pytest && python('pytest'), 'Declara pytest o define una suite quality con las pruebas del backend.', directory),
  ];
  if (locked && pytest) {
    checks.unshift(control('Dependencias Python', ['uv', 'sync', '--locked'], undefined, directory));
  }
  return checks;
}

function goControls(root) {
  const module = existsSync(join(root, 'go.mod'));
  return [
    control('Go vet', module && ['go', 'vet', './...'], 'Falta go.mod en la raíz.'),
    control('Pruebas Go', module && ['go', 'test', './...'], 'Falta go.mod en la raíz.'),
  ];
}

function rustControls(root) {
  const manifest = existsSync(join(root, 'Cargo.toml'));
  const locked = existsSync(join(root, 'Cargo.lock')) ? ['--locked'] : [];
  return [
    control('Formato Rust', manifest && ['cargo', 'fmt', '--all', '--', '--check'], 'Falta Cargo.toml en la raíz.'),
    control('Clippy', manifest && ['cargo', 'clippy', '--workspace', '--all-targets', ...locked, '--', '-D', 'warnings'], 'Falta Cargo.toml en la raíz.'),
    control('Pruebas Rust', manifest && ['cargo', 'test', '--workspace', ...locked], 'Falta Cargo.toml en la raíz.'),
  ];
}

const composeFiles = ['compose.yaml', 'compose.yml', 'docker-compose.yaml', 'docker-compose.yml'];

function matchingFiles(root, directory, pattern) {
  try {
    return readdirSync(join(root, directory), { withFileTypes: true })
      .filter((entry) => entry.isFile() && pattern.test(entry.name)).map(({ name }) => `${directory}/${name}`).sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function dockerControls(root) {
  const compose = composeFiles.find((file) => existsSync(join(root, file)));
  return [
    ...['.', 'backend', 'frontend'].flatMap((directory) => matchingFiles(root, directory, /^Dockerfile(?:\.[\w-]+)?$/i)
      .map((file) => control(`Lint Docker ${file}`, ['docker', 'build', '--check', '--build-arg',
        'BUILDKIT_DOCKERFILE_CHECK=error=true', '-f', file.split('/').at(-1), '.'],
        undefined, directory === '.' ? undefined : directory))),
    control('Configuración Docker Compose', compose && ['docker', 'compose', '-f', compose, 'config', '--quiet'], 'No se encontró un archivo Compose principal.'),
  ];
}

function devopsControls(root) {
  const workflows = matchingFiles(root, '.github/workflows', /\.ya?ml$/i);
  return [control('Lint GitHub Actions', workflows.length && ['go', 'run', 'github.com/rhysd/actionlint/cmd/actionlint@v1.7.12', ...workflows],
    'No se encontraron workflows de GitHub Actions.'), ...dockerControls(root)];
}

function sqlControls(root) {
  return ['supabase/migrations', 'migrations'].filter((dir) => matchingFiles(root, dir, /\.sql$/i).length)
    .map((dir) => control(`Lint Postgres · ${dir}`, ['uvx', '--from', 'sqlfluff==3.5.0', 'sqlfluff', 'lint',
      '--dialect', 'postgres', '--rules', 'CP01', dir]));
}

export function qualityPlan(root, preset = 'maintenance') {
  const webTypes = ['next', 'astro', 'payload'];
  const auto = preset === 'maintenance';
  const webProject = auto || webTypes.includes(preset);
  const top = webProject ? readJson(join(root, 'package.json')) : undefined;
  const frontend = webProject || preset === 'fastapi' ? readJson(join(root, 'frontend', 'package.json')) : undefined;
  const topType = jsPreset(top);
  const frontendType = jsPreset(frontend);
  const backend = ['pyproject.toml', 'requirements.txt'].some((file) => existsSync(join(root, 'backend', file))) ? 'backend' : undefined;
  const pythonProject = backend || ['pyproject.toml', 'requirements.txt'].some((file) => existsSync(join(root, file)));
  const stack = auto ? savedDesign(root)?.stack : undefined;
  const technologies = Array.isArray(stack) ? stack.join(' ').toLowerCase() : '';
  const checks = [];
  for (const type of webTypes) {
    if (preset === type || (auto && [topType, frontendType].includes(type))) {
      const nested = topType !== type && frontendType === type;
      checks.push(...jsControls(type, nested ? frontend : top, root, nested ? 'frontend' : undefined));
    }
  }
  if (auto && !checks.length && /\b(?:next|astro|payload)\b/.test(technologies)) {
    const planned = technologies.match(/\b(next|astro|payload)\b/)[1];
    checks.push(...jsControls(planned, top, root));
  }
  if (auto) {
    if (topType === 'node') checks.push(...jsControls('node', top, root));
    if (frontendType === 'node') checks.push(...jsControls('node', frontend, root, 'frontend'));
  }
  if (preset === 'fastapi' || (auto && (pythonProject || /\bfastapi\b/.test(technologies)))) {
    checks.push(...pythonControls(root, backend));
    if (preset === 'fastapi' && frontend) checks.push(...jsControls(frontendType, frontend, root, 'frontend'));
  }
  if (preset === 'go' || (auto && (existsSync(join(root, 'go.mod')) || /\bgo\b/.test(technologies)))) checks.push(...goControls(root));
  if (preset === 'rust' || (auto && (existsSync(join(root, 'Cargo.toml')) || /\brust\b/.test(technologies)))) checks.push(...rustControls(root));
  if (preset === 'devops') checks.push(...devopsControls(root));
  else if (auto) checks.push(...devopsControls(root).filter(({ command }) => command));
  else checks.push(...dockerControls(root).filter(({ command }) => command));
  checks.push(...sqlControls(root));
  if (!checks.length) checks.push(control('Controles del proyecto', undefined,
    'No se detectaron comprobaciones. Selecciona un tipo de proyecto o registra una suite quality.'));
  const unique = new Map(checks.map((check) => [JSON.stringify(check), check]));
  return { preset, checks: [...unique.values()] };
}
