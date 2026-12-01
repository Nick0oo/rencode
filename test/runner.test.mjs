import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyProfile, installationSteps } from '../src/setup.mjs';
import { validateProfile } from '../src/profiles.mjs';
import { qualityPlan } from '../src/quality.mjs';
import { applyProjectType, projectType, validateProjectType } from '../src/project-types.mjs';
import { starterUpdates } from '../src/shared-library.mjs';
import { roleMatrix } from '../src/runtime.mjs';
import { planWork } from '../src/work-plan.mjs';

const runner = fileURLToPath(new URL('../src/agent.mjs', import.meta.url));
const profile = {
  version: 1, name: 'equipo', codegraph: true, extras: ['shadcn'], roles: {
    orchestrator: { provider: 'codex', driver: 'codex', model: 'gpt-6.2-sol', options: [{ id: 'reasoningEffort', value: 'xhigh' }] },
    review: { provider: 'antigravity', driver: 'antigravity', model: 'gemini-4-carbon' },
  },
};

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 't3gentle-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git('init', '-q');
  return { root, git };
}

test('setup writes a repeatable routing block and plans local integrations', (t) => {
  const { root } = fixture(t);
  const guide = join(root, 'AGENTS.md');
  writeFileSync(guide, '# Reglas existentes\n');
  const gentleSkill = join(root, '.gemini', 'config', 'skills', 'go-testing');
  mkdirSync(gentleSkill, { recursive: true });
  writeFileSync(join(gentleSkill, 'SKILL.md'), '# Gentle Go testing\n');
  const configured = validateProfile(profile);
  const steps = installationSteps(configured, root);
  assert.match(JSON.stringify(steps[0]), /--scope","workspace/);
  assert.match(JSON.stringify(steps[1]), /shadcn-ui\/ui/);
  assert.deepEqual(steps.at(-1)[1].slice(0, 5), ['install', '--location', 'local', '--target', 'codex']);

  applyProfile(configured, root, []);
  const first = readFileSync(guide, 'utf8');
  applyProfile(configured, root, []);
  assert.equal(readFileSync(guide, 'utf8'), first);
  assert.match(first, /Reglas existentes/);
  assert.match(first, /lee en `rencode.json` solo la ruta pertinente/);
  assert.doesNotMatch(first, /gemini-4-carbon/);
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'rencode.json'), 'utf8')), profile);
  assert.equal(readFileSync(join(root, '.agents', 'skills', 'go-testing', 'SKILL.md'), 'utf8'), '# Gentle Go testing\n');

  const library = join(root, 'profile-library');
  mkdirSync(join(library, 'profiles'), { recursive: true });
  writeFileSync(join(library, 'profiles', 'equipo.json'), JSON.stringify(profile));
  const preview = spawnSync(process.execPath, [runner, 'plan', join(library, 'profiles', 'equipo.json')], {
    cwd: root, encoding: 'utf8', env: { ...process.env, T3GENTLE_HOME: library },
  });
  assert.equal(preview.status, 0, preview.stderr);
  assert.deepEqual(JSON.parse(preview.stdout).steps[0][1].slice(0, 3), ['install', '--scope', 'workspace']);
  assert.equal(readFileSync(guide, 'utf8'), first);
});

test('personal skills, packs and profiles are reusable across projects without duplicate installs', (t) => {
  const { root } = fixture(t);
  const home = join(root, 'library');
  const draft = join(root, 'draft.json');
  const call = (args, cwd = tmpdir()) => spawnSync(process.execPath, [runner, ...args], {
    cwd, encoding: 'utf8', env: { ...process.env, T3GENTLE_HOME: home },
  });
  const save = (action, data) => {
    writeFileSync(draft, JSON.stringify(data));
    const result = call([action, draft]);
    assert.equal(result.status, 0, result.stderr);
  };

  save('save-skill', { name: 'api-tests', source: 'my-org/skills', skill: 'api-tests' });
  save('save-pack', { name: 'Front', extras: ['impeccable', 'shadcn'] });
  save('save-pack', { name: 'Back', extras: ['api-tests'] });
  save('save-profile', { ...profile, skillPacks: ['Front', 'Back', 'front'] });
  assert.equal(existsSync(join(root, 'rencode.json')), false);

  const inspection = call(['inspect'], root);
  assert.equal(inspection.status, 0, inspection.stderr);
  const library = JSON.parse(inspection.stdout);
  assert.deepEqual(library.skillPacks.map(({ name }) => name), ['Back', 'Front']);
  assert.deepEqual(library.templates[0].skillPacks, ['front', 'back']);
  assert.equal(library.extraSkills['api-tests'].source, 'my-org/skills');

  const result = call(['plan', join(home, 'profiles', 'equipo.json')], root);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout).steps;
  const extras = plan.filter(([command]) => command === 'pnpm').map(([, args]) => args[args.indexOf('--skill') + 1]);
  assert.deepEqual(extras, ['shadcn', 'impeccable', 'api-tests']);

  writeFileSync(draft, JSON.stringify({ name: 'Back', extras: ['shadcn'] }));
  assert.equal(call(['save-pack', draft]).status, 1);
  assert.equal(call(['save-pack', draft, '--replace']).status, 0);
  const updated = call(['plan', join(home, 'profiles', 'equipo.json')], root);
  assert.equal(updated.status, 0, updated.stderr);
  assert.doesNotMatch(updated.stdout, /api-tests/);
});

test('verification sees unstaged and untracked files and preserves the original staging', (t) => {
  const { root, git } = fixture(t);
  const tracked = join(root, 'app.txt');
  writeFileSync(tracked, 'base\n');
  writeFileSync(join(root, '.gitignore'), 'ignored.txt\n');
  git('add', '.');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'baseline');
  writeFileSync(tracked, 'staged\n');
  git('add', 'app.txt');
  writeFileSync(tracked, 'working\n');
  writeFileSync(join(root, 'new file.txt'), 'new\n');
  writeFileSync(join(root, 'ignored.txt'), 'ignored\n');

  const script = `const fs = require('node:fs');
    if (fs.readFileSync('app.txt', 'utf8').trim() !== 'working') process.exit(2);
    if (fs.readFileSync('new file.txt', 'utf8').trim() !== 'new') process.exit(3);
    if (fs.existsSync('ignored.txt')) process.exit(4);`;
  const verification = spawnSync(process.execPath, [runner, 'verify', '--', process.execPath, '-e', script], {
    cwd: root, encoding: 'utf8',
  });
  assert.equal(verification.status, 0, verification.stderr + verification.stdout);
  assert.equal(git('show', ':app.txt'), 'staged');
  assert.equal(git('status', '--short'), 'MM app.txt\n?? "new file.txt"');

  const reports = join(root, '.git', 't3gentle', 'verification');
  const [reportFile] = readdirSync(reports);
  const report = JSON.parse(readFileSync(join(reports, reportFile), 'utf8'));
  assert.equal(report.head, git('rev-parse', 'HEAD'));
  assert.equal(git('show', `${report.tree}:new file.txt`), 'new');
  assert.deepEqual(report.checks.map(({ status }) => status), ['passed', 'passed']);
});

test('a portable library validates all references before importing and can be reapplied', (t) => {
  const { root } = fixture(t);
  const home = join(root, 'library');
  const draft = join(root, 'library.json');
  const saved = join(root, 'exported.json');
  const env = { ...process.env, T3GENTLE_HOME: home };
  const call = (...args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, env, encoding: 'utf8' });
  const portable = {
    version: 1,
    skills: [{ name: 'api-tests', source: 'my-org/skills', skill: 'api-tests' }],
    skillPacks: [{ name: 'Back', extras: ['api-tests'] }],
    profiles: [{ ...profile, roles: { ...profile.roles }, skillPacks: ['unknown-pack'] }],
  };
  writeFileSync(draft, JSON.stringify(portable));
  const invalid = call('import-library', draft);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /unknown-pack/);
  assert.equal(existsSync(home), false);

  portable.profiles[0].skillPacks = ['back'];
  portable.profiles[0].roles.judgeA = profile.roles.orchestrator;
  portable.profiles[0].reviewPolicy = 'requested-or-high-risk';
  writeFileSync(draft, JSON.stringify(portable));
  assert.equal(call('import-library', draft).status, 0);
  const reapplied = call('import-library', draft);
  assert.equal(reapplied.status, 0, reapplied.stderr);
  assert.deepEqual(JSON.parse(reapplied.stdout), { skills: [], skillPacks: [], profiles: [] });
  assert.equal(call('export-library', saved).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(saved, 'utf8')), portable);
});

test('the starter library has independent judges and a compact selection view', (t) => {
  const { root } = fixture(t);
  const home = join(root, 'library');
  const starter = fileURLToPath(new URL('../skills/rencode/assets/starter.json', import.meta.url));
  const env = { ...process.env, T3GENTLE_HOME: home };
  const call = (...args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, env, encoding: 'utf8' });
  const imported = call('import-library', starter);
  assert.equal(imported.status, 0, imported.stderr);
  const plan = JSON.parse(imported.stdout);
  assert.ok(plan.skills.every(({ source }) => /#[0-9a-f]{40}$/.test(source)));
  for (const preset of plan.profiles) {
    assert.equal(preset.reviewPolicy, 'requested-or-high-risk');
    assert.notEqual(preset.roles.judgeA.provider, preset.roles.judgeB.provider);
  }
  const compact = call('inspect', '--compact');
  assert.equal(compact.status, 0, compact.stderr);
  assert.doesNotMatch(compact.stdout, /gpt-6\.2-sol/);
  assert.equal(JSON.parse(compact.stdout).templates.find(({ name }) => name === 'FastAPI-Postgres').qualityPreset, 'fastapi');
  const specific = call('read-profile', 'FastAPI-Postgres');
  assert.equal(specific.status, 0, specific.stderr);
  assert.equal(JSON.parse(specific.stdout).roles.backend.model, 'gpt-6.1-terra');
});

test('verification suite uses the candidate directory and records failed or unavailable checks', (t) => {
  const { root } = fixture(t);
  mkdirSync(join(root, 'backend'));
  writeFileSync(join(root, 'backend', 'test.mjs'), 'process.exit(0);\n');
  const config = { version: 1, suites: { regression: [
    { name: 'Backend', directory: 'backend', command: [process.execPath, 'test.mjs'] },
    { name: 'Falla', command: [process.execPath, '-e', 'process.exit(2)'] },
    { name: 'Ausente', directory: 'absent', command: [process.execPath, '-v'] },
  ] } };
  writeFileSync(join(root, 't3gentle-checks.json'), `${JSON.stringify(config, null, 2)}\n`);
  const result = spawnSync(process.execPath, [runner, 'verify', '--suite', 'regression'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1);
  const evidence = join(root, '.git', 't3gentle', 'verification');
  const [receipt] = readdirSync(evidence);
  const report = JSON.parse(readFileSync(join(evidence, receipt), 'utf8'));
  assert.equal(report.suite, 'regression');
  assert.deepEqual(report.checks.map(({ status }) => status), ['passed', 'passed', 'failed', 'unverified']);
});

test('a fresh project waits for a completed design record and explicit confirmation before setup', (t) => {
  const { root } = fixture(t);
  const { root: drafts } = fixture(t);
  writeFileSync(join(root, 'README.md'), '# App nueva\n');
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'assets', 'icon.svg'), '<svg/>\n');
  const draft = join(drafts, 'profile.json');
  const designPath = join(drafts, 'decisions.json');
  const settings = { ...profile, codegraph: false, extras: [], roles: {
    orchestrator: { provider: 'demo', driver: 'demo', model: 'demo' },
  } };
  writeFileSync(draft, JSON.stringify(settings));
  const call = (...args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, encoding: 'utf8' });
  const blocked = call('apply', draft);
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /entrevista de proyecto nuevo/);
  assert.equal(existsSync(join(root, 'rencode.json')), false);
  const design = {
    version: 1, goal: 'Recibir solicitudes de soporte', firstFlow: 'Crear una solicitud y verla en la lista',
    architecture: 'Pendiente', rationale: 'Un equipo y un despliegue', stack: ['Next.js', 'PostgreSQL'],
    data: 'Solicitudes y autores en Postgres', access: 'Solo personal del equipo autenticado', deployment: 'Docker local',
    checks: [{ criterion: 'La solicitud nueva aparece en la lista', method: 'Prueba de integración de creación y listado' }], approved: false,
  };
  writeFileSync(designPath, JSON.stringify(design));
  const incomplete = call('save-design', designPath);
  assert.equal(incomplete.status, 1);
  assert.match(incomplete.stderr, /architecture, approved/);
  assert.equal(existsSync(join(root, 'rencode-project.json')), false);

  design.architecture = 'Monolito modular con UI y aplicación separados';
  design.approved = true;
  writeFileSync(designPath, JSON.stringify(design));
  assert.equal(call('check-design', designPath).status, 0);
  assert.equal(call('save-design', designPath).status, 0);
  const applied = call('apply', draft);
  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(existsSync(join(root, 'rencode-project.json')), true);
  assert.equal(JSON.parse(readFileSync(join(root, 'rencode.json'), 'utf8')).qualityPreset, 'maintenance');
  const plan = call('quality-plan');
  assert.equal(plan.status, 0, plan.stderr);
  assert.ok(JSON.parse(plan.stdout).checks.some(({ name, reason }) => name === 'Tipos' && reason));
});

test('quality uses the existing project profile, previews scripts and records missing checks on the candidate', (t) => {
  const { root } = fixture(t);
  const settings = { ...profile, name: 'Next', codegraph: false, extras: [] };
  writeFileSync(join(root, 't3gentle.json'), JSON.stringify(settings));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: {
    lint: 'node -v', test: 'node -e "process.exit(0)"', build: 'node -v',
  } }));
  const call = (...args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, encoding: 'utf8' });
  const preview = call('quality-plan');
  assert.equal(preview.status, 0, preview.stderr);
  const plan = JSON.parse(preview.stdout);
  assert.equal(plan.preset, 'next');
  assert.deepEqual(plan.checks.map(({ command }) => command?.at(-1)), ['lint', undefined, 'test', 'build']);
  assert.equal(existsSync(join(root, 'rencode.json')), false);
  assert.equal(existsSync(join(root, '.git', 't3gentle', 'verification')), false);

  const result = call('verify', '--quality');
  assert.equal(result.status, 1, result.stderr);
  const evidence = join(root, '.git', 't3gentle', 'verification');
  const [receipt] = readdirSync(evidence);
  const report = JSON.parse(readFileSync(join(evidence, receipt), 'utf8'));
  assert.deepEqual(report.checks.map(({ status }) => status), ['passed', 'passed', 'unverified', 'passed', 'passed']);
  assert.match(report.checks[2].error, /typecheck/);

  const checks = [{ name: 'Pruebas del equipo', command: [process.execPath, '-v'] }];
  writeFileSync(join(root, 'rencode-checks.json'), JSON.stringify({ version: 1, suites: { quality: checks } }));
  const custom = call('quality-plan');
  assert.equal(custom.status, 0, custom.stderr);
  assert.deepEqual(JSON.parse(custom.stdout), { preset: 'next', suite: 'quality', type: projectType('next'), checks });
  assert.equal(call('verify', '--quality').status, 0);
});

test('existing saved profiles migrate to Sol xhigh and medium or high without changing other options', (t) => {
  const { root } = fixture(t);
  const home = join(root, 'library');
  const file = join(home, 'profiles', 'equipo.json');
  mkdirSync(join(home, 'profiles'), { recursive: true });
  const legacy = { ...profile, notes: 'Personal', roles: {
    orchestrator: { ...profile.roles.orchestrator, options: [{ id: 'reasoningEffort', value: 'medium' }, { id: 'serviceTier', value: 'priority' }] },
    research: { provider: 'antigravity', driver: 'antigravity', model: 'gemini-4-hydrogen', options: [{ id: 'thinking_level', value: 'low' }] },
    judgeA: { provider: 'codex', driver: 'codex', model: 'gpt-6.1-terra', options: [{ id: 'reasoningEffort', value: 'xhigh' }] },
  } };
  writeFileSync(file, JSON.stringify(legacy));
  const result = spawnSync(process.execPath, [runner, 'update-efforts'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, T3GENTLE_HOME: home },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), ['equipo']);
  const updated = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(updated.notes, 'Personal');
  assert.deepEqual(updated.roles.orchestrator.options.map(({ value }) => value), ['xhigh', 'priority']);
  assert.equal(updated.roles.research.options[0].value, 'medium');
  assert.equal(updated.roles.judgeA.options[0].value, 'high');
});

test('stack presets select executable linters without an existing project lint script', (t) => {
  const { root } = fixture(t);
  const file = (path, contents = '') => writeFileSync(join(root, path), contents);
  file('package.json', '{"dependencies":{"astro":"5.0.0"}}');
  file('pyproject.toml', '[project]\nname = "test"\n');
  file('go.mod', 'module example.invalid/test\n');
  file('Cargo.toml', '[workspace]\n');
  file('Dockerfile', 'FROM scratch\n');
  mkdirSync(join(root, '.github/workflows'), { recursive: true });
  file('.github/workflows/ci.yml');
  mkdirSync(join(root, 'supabase/migrations'), { recursive: true });
  file('supabase/migrations/01.sql', 'SELECT 1;\n');

  for (const preset of ['next', 'astro', 'payload']) {
    assert.ok(qualityPlan(root, preset).checks.find(({ name }) => name === 'Lint Biome').command.includes('@biomejs/biome@2.4.0'));
  }
  assert.deepEqual(qualityPlan(root, 'fastapi').checks.find(({ name }) => name === 'Lint Ruff').command.slice(-3), ['--select', 'E4,E7,E9,F,B,I', '.']);
  assert.ok(qualityPlan(root, 'go').checks.some(({ command }) => command?.[1] === 'vet'));
  assert.deepEqual(qualityPlan(root, 'rust').checks.find(({ name }) => name === 'Clippy').command.slice(-3), ['--', '-D', 'warnings']);
  const ops = qualityPlan(root, 'devops').checks;
  assert.ok(ops.some(({ command }) => command?.includes('.github/workflows/ci.yml')));
  assert.ok(ops.some(({ command }) => command?.includes('BUILDKIT_DOCKERFILE_CHECK=error=true')));
  assert.ok(ops.some(({ command }) => command?.includes('supabase/migrations')));
});

test('a shared type adds its skills, rules and checks to the captured project', (t) => {
  const { root } = fixture(t);
  const type = validateProjectType({ ...projectType('astro'), rules: ['Comprueba la URL canónica.'],
    extras: ['impeccable'], checks: [{ name: 'SEO', command: [process.execPath, '-e', 'process.exit(0)'] }] });
  const settings = applyProjectType({ ...validateProfile(profile), codegraph: false }, type);
  assert.deepEqual(settings.extras, ['shadcn', 'impeccable']);
  applyProfile(settings, root, []);
  assert.match(readFileSync(join(root, 'AGENTS.md'), 'utf8'), /projectType\.rules/);
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'rencode.json'), 'utf8')).projectType.rules, ['Comprueba la URL canónica.']);
  writeFileSync(join(root, 'rencode-checks.json'), JSON.stringify({ version: 1, suites: { quality: [
    { name: 'Control local', command: [process.execPath, '-v'] },
  ] } }));
  const result = spawnSync(process.execPath, [runner, 'verify', '--quality'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const evidence = join(root, '.git', 't3gentle', 'verification');
  const [receipt] = readdirSync(evidence);
  const report = JSON.parse(readFileSync(join(evidence, receipt), 'utf8'));
  assert.deepEqual(report.checks.map(({ name }) => name), ['Git diff', 'Control local', 'SEO']);
  assert.throws(() => validateProjectType({ ...type, checks: [{ name: 'Fuera', command: ['node'], directory: '../elsewhere' }] }), /inválida/);
});

test('a new starter refreshes a shared default while preserving personal edits', () => {
  const previous = { version: 1, skills: [], skillPacks: [], profiles: [validateProfile(profile)] };
  const changed = { ...previous, profiles: [{ ...previous.profiles[0], extras: ['impeccable'] }] };
  assert.deepEqual(starterUpdates(changed, previous, previous).profiles[0].extras, ['impeccable']);
  const personal = { ...previous, profiles: [{ ...previous.profiles[0], codegraph: false }] };
  assert.deepEqual(starterUpdates(changed, previous, personal).profiles, []);
});

test('onboarding loads a saved profile and reuses Gentle with selected local skills', (t) => {
  const { root, git } = fixture(t);
  const { root: library } = fixture(t);
  writeFileSync(join(root, 'app.txt'), 'existing project\n');
  const directory = join(library, 'skills');
  const required = join(directory, 'ui-check');
  mkdirSync(join(required, 'references'), { recursive: true });
  mkdirSync(join(directory, 'other'));
  writeFileSync(join(required, 'SKILL.md'), '---\nname: ui-check\ndescription: UI check\n---\nUse focused tests.\n');
  writeFileSync(join(required, 'references', 'evidence.md'), '# Evidence\n');
  writeFileSync(join(directory, 'other', 'SKILL.md'), '# Other\n');
  const path = join(library, 'profile.json');
  const settings = { ...profile, name: 'Next', codegraph: false, gentleMode: 'reuse', extras: [],
    localSkills: ['ui-check'], skillsFrom: directory, roles: { ...profile.roles, frontend: profile.roles.orchestrator } };
  writeFileSync(path, JSON.stringify(settings));
  const call = (...args) => spawnSync(process.execPath, [runner, ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, RENCODE_HOME: join(library, 'data') },
  });
  const selected = call('list-local-skills', directory);
  assert.equal(selected.status, 0, selected.stderr);
  assert.deepEqual(JSON.parse(selected.stdout).map(({ name }) => name), ['other', 'ui-check']);

  const onboarding = call('onboard', path);
  assert.equal(onboarding.status, 0, onboarding.stderr);
  assert.equal(JSON.parse(onboarding.stdout).roles.find(({ id }) => id === 'frontend').route.model, 'gpt-6.2-sol');
  const preview = call('plan', path);
  assert.equal(preview.status, 0, preview.stderr);
  assert.deepEqual(JSON.parse(preview.stdout).steps, []);
  assert.equal(JSON.parse(preview.stdout).localSkills[0].action, 'copy');
  assert.equal(existsSync(join(root, '.agents')), false);

  const applied = call('apply', path, '--save-template');
  assert.equal(applied.status, 0, applied.stderr);
  const saved = JSON.parse(readFileSync(join(root, 'rencode.json'), 'utf8'));
  assert.deepEqual(saved.localSkills, ['ui-check']);
  assert.equal(saved.gentleMode, 'reuse');
  assert.equal(saved.skillsFrom, undefined);
  assert.equal(JSON.parse(readFileSync(join(root, '.git', 'rencode', 'onboarding.json'), 'utf8')).skillsFrom, directory);
  assert.equal(readFileSync(join(root, '.agents/skills/ui-check/references/evidence.md'), 'utf8'), '# Evidence\n');
  assert.equal(existsSync(join(root, '.agents/skills/other')), false);
  assert.equal(JSON.parse(call('plan', path).stdout).localSkills[0].action, 'reuse');

  const task = join(library, 'task.json');
  const spec = { role: 'frontend', objective: 'Check the list.', evidence: 'A passing UI check.', skills: ['ui-check'] };
  writeFileSync(task, JSON.stringify(spec));
  const delegated = call('prepare-delegate', task);
  assert.equal(delegated.status, 0, delegated.stderr);
  const brief = JSON.parse(delegated.stdout);
  assert.equal(brief.role, 'implementation');
  assert.equal(brief.target.providerInstanceId, 'codex');
  assert.deepEqual(brief.target.options, [{ id: 'reasoningEffort', value: 'xhigh' }]);
  assert.match(brief.task, /\.agents\/skills\/ui-check\/SKILL\.md/);
  assert.doesNotMatch(brief.task, /Use focused tests/);

  writeFileSync(task, JSON.stringify({ ...spec, isolation: 'worktree' }));
  assert.match(call('prepare-delegate', task).stderr, /HEAD/);
  git('add', '.');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'base');
  assert.equal(call('prepare-delegate', task).status, 0);
});

test('live capabilities validate the exact model, role and options', () => {
  const capabilities = { providers: [{ providerInstanceId: 'codex', driverKind: 'codex', canRunChildTask: true,
    models: [{ id: 'gpt-6.2-sol', options: [{ id: 'reasoningEffort', values: ['xhigh'] }] }] }] };
  const rows = roleMatrix(validateProfile({ ...profile, qualityPreset: 'astro' }), capabilities);
  assert.equal(rows.find(({ id }) => id === 'orchestrator').unavailable, undefined);
  assert.equal(rows.find(({ id }) => id === 'frontend').route, null);
  assert.match(rows.find(({ id }) => id === 'review').unavailable, /antigravity/);
  capabilities.providers[0].models[0].options[0].values = ['high'];
  assert.match(roleMatrix(profile, capabilities)[0].unavailable, /reasoningEffort=xhigh/);
});

test('the parallel planner bounds concurrency, dependencies and overlapping writes', (t) => {
  const unit = (id, writes, dependsOn = []) => ({ id, title: id, role: 'orchestrator',
    objective: 'Change one contract.', evidence: 'Focused test.', writes, dependsOn });
  const input = { name: 'release', tasks: [unit('api', ['api']), unit('ui', ['web']),
    unit('schema', ['api/schema']), unit('docs', ['docs'], ['api', 'schema'])] };
  assert.deepEqual(planWork(input).waves, [['api', 'ui'], ['schema'], ['docs']]);
  assert.throws(() => planWork({ name: 'cycle', tasks: [unit('one', [], ['two']), unit('two', [], ['one'])] }), /ciclo/);

  const { root, git } = fixture(t);
  const { root: draftDir } = fixture(t);
  writeFileSync(join(root, 'rencode.json'), JSON.stringify(profile));
  git('add', 'rencode.json');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'base');
  const draft = join(draftDir, 'plan.json');
  writeFileSync(draft, JSON.stringify(input));
  const call = (...args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(call('save-work-plan', draft).status, 0);
  assert.deepEqual(JSON.parse(call('read-work-plan', 'release').stdout).waves, [['api', 'ui'], ['schema'], ['docs']]);
  const thread = JSON.parse(call('prepare-thread', 'release', 'api').stdout);
  assert.equal(thread.modelSelection.model, 'gpt-6.2-sol');
  assert.deepEqual(thread.workspaceStrategy, { type: 'worktree', baseRef: git('rev-parse', 'HEAD'), startFromOrigin: false });
});
