import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pnpmDlxArgs, profileHome, readText, run, writeJson, writeText } from './process.mjs';
import { compatibleTargets, projectFile, selectedSkills } from './profiles.mjs';
import { profileQuality, projectType } from './project-types.mjs';
import { applySkillImports } from './local-skills.mjs';

export const gentleSkills = [
  'go-testing', 'skill-creator', 'skill-improver', 'skill-registry',
  'chained-pr', 'cognitive-doc-design', 'work-unit-commits', 'judgment-day',
];
const workspaceSkillDirectories = ['.codex/skills', '.config/opencode/skills', '.gemini/config/skills', '.claude/skills', '.cursor/skills'];
const opening = '<!-- t3gentle:begin -->';
const closing = '<!-- t3gentle:end -->';

export function installationSteps(profile, root) {
  const steps = [];
  const skillAgents = compatibleTargets(profile, 'skillAgent');
  if (profile.gentleMode !== 'reuse' && skillAgents.length) {
    steps.push(['gentle-ai', ['install', '--scope', 'workspace', '--agents', skillAgents.join(','),
      '--component', 'skills', '--skills', gentleSkills.join(',')]]);
  }
  for (const { id, source, skill } of selectedSkills(profile)) {
    if (profile.localSkills?.includes(skill)) continue;
    if (!skillAgents.length) throw new Error(`El perfil necesita un agente compatible para instalar ${id}.`);
    steps.push(['pnpm', [...pnpmDlxArgs, 'skills@1.9.1', 'add', source, '--skill', skill, '--agent', ...skillAgents, '--yes']]);
  }
  if (profile.codegraph) {
    steps.push(['codegraph', existsSync(join(root, '.codegraph')) ? ['status'] : ['init', '--yes']]);
    const targets = compatibleTargets(profile, 'graphTarget');
    if (targets.length) {
      steps.push(['codegraph', ['install', '--location', 'local', '--target', targets.join(','), '--yes', '--no-permissions']]);
    }
  }
  return steps;
}

function managedText(path, body) {
  const original = readText(path) ?? '';
  const start = original.indexOf(opening);
  const end = original.indexOf(closing);
  const block = `${opening}\n${body}\n${closing}`;
  if (start === -1 && end === -1) return `${original}${original && !original.endsWith('\n\n') ? (original.endsWith('\n') ? '\n' : '\n\n') : ''}${block}\n`;
  if (start < 0 || end < start || original.lastIndexOf(opening) !== start || original.lastIndexOf(closing) !== end) {
    throw new Error(`Revisa los marcadores de t3gentle en ${path}.`);
  }
  return original.slice(0, start) + block + original.slice(end + closing.length);
}

function routingGuide(profile, root) {
  const file = basename(projectFile(root));
  const type = profile.projectType ?? projectType(profileQuality(profile) ?? 'maintenance');
  return [
    `## rencode · ${profile.name}`,
    '',
    `Consulta \`${file}\` para las reglas de ${type.title} (\`projectType.rules\`). Usa ODD de Gentle AI en el runtime configurado. Para una unidad acotada trabaja en el hilo actual.`,
    '',
    `Para una delegación autorizada, lee en \`${file}\` solo la ruta pertinente y usa \`prepare-delegate\` de la skill \`rencode\`. El runtime resuelve el modelo y consulta el registro de Gentle AI. Pasa el encargo breve y los archivos \`SKILL.md\` seleccionados.`,
    '',
    'Usa `verify --quality` desde el checkout. Reporta qué pasó, falló o quedó pendiente en el candidato.',
    ...(profile.reviewPolicy === 'requested-or-high-risk' ? ['', 'Si el cambio es de riesgo alto, evalúa Judgment Day según el perfil y las reglas de delegación de T3.'] : []),
    ...(profile.codegraph ? ['', 'Usa CodeGraph desde el checkout para explorar símbolos y dependencias.'] : []),
  ].join('\n');
}

export function graphExclude(root) {
  const gitPath = run('git', ['rev-parse', '--path-format=absolute', '--git-path', 'info/exclude'], { cwd: root, capture: true }).trim();
  const excludes = readText(gitPath) ?? '';
  if (!excludes.split(/\r?\n/).includes('/.codegraph/')) {
    writeText(gitPath, `${excludes}${excludes && !excludes.endsWith('\n') ? '\n' : ''}/.codegraph/\n`);
  }
}

function exposeWorkspaceSkills(root) {
  const portable = join(root, '.agents', 'skills');
  for (const skill of [...gentleSkills, '_shared']) {
    const destination = join(portable, skill);
    if (existsSync(destination)) continue;
    const directory = workspaceSkillDirectories.find((candidate) => existsSync(join(root, candidate, skill)));
    if (!directory) continue;
    mkdirSync(portable, { recursive: true });
    cpSync(join(root, directory, skill), destination, { recursive: true, force: false, errorOnExist: true });
  }
}

export function applyProfile(profile, root, steps, skillImports = []) {
  const guide = join(root, 'AGENTS.md');
  const body = routingGuide(profile, root);
  const claude = join(root, 'CLAUDE.md');
  const usesClaude = Object.values(profile.roles).some(({ driver }) => driver === 'claudeAgent');
  managedText(guide, body);
  if (usesClaude) managedText(claude, '@AGENTS.md');
  if (profile.codegraph) graphExclude(root);
  for (const [command, args] of steps) {
    const env = command === 'gentle-ai' ? { ...process.env, GENTLE_AI_HOME: process.env.GENTLE_AI_HOME || join(profileHome, 'gentle-ai') } : undefined;
    run(command, args, { cwd: root, env });
  }
  // T3 and its providers discover shared workspace skills under .agents/skills.
  if (profile.gentleMode !== 'reuse') exposeWorkspaceSkills(root);
  applySkillImports(root, skillImports);
  // CodeGraph and the agent installers can add their own instructions.
  writeText(guide, managedText(guide, body));
  if (usesClaude) writeText(claude, managedText(claude, '@AGENTS.md'));
  writeJson(projectFile(root), profile);
}
