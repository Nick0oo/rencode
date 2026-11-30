import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pnpmDlxArgs, profileHome, readText, run, writeJson, writeText } from './process.mjs';
import { compatibleTargets, projectFile, selectedSkills } from './profiles.mjs';
import { profileQuality, projectType } from './project-types.mjs';

const gentleSkills = [
  'go-testing', 'skill-creator', 'skill-improver', 'skill-registry',
  'chained-pr', 'cognitive-doc-design', 'work-unit-commits',
];
const workspaceSkillDirectories = ['.codex/skills', '.config/opencode/skills', '.gemini/config/skills', '.claude/skills', '.cursor/skills'];
const opening = '<!-- t3gentle:begin -->';
const closing = '<!-- t3gentle:end -->';

export function installationSteps(profile, root) {
  const steps = [];
  const skillAgents = compatibleTargets(profile, 'skillAgent');
  if (skillAgents.length) {
    steps.push(['gentle-ai', ['install', '--scope', 'workspace', '--agents', skillAgents.join(','),
      '--component', 'skills', '--skills', gentleSkills.join(',')]]);
  }
  for (const { id, source, skill } of selectedSkills(profile)) {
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
    `Lee \`${file}\` para consultar el perfil de este proyecto y las skills seleccionadas. Usa ODD para ajustar el proceso al tamaño del encargo. Para cambios importantes, registra el resultado esperado, los criterios de aceptación y las comprobaciones ejecutadas. Consulta las skills de Gentle relevantes para pruebas, documentación y unidades de trabajo.`,
    '',
    'Antes de cargar skills, revisa los controles preseleccionados por rencode y el resultado esperado. Para una regresión, añade una prueba que reproduzca el fallo cuando exista una comprobación adecuada. Para límites de arquitectura recurrentes, usa tipos, lint o una prueba de dependencias. Para flujos de usuario, registra cómo llegar, qué acción probar y qué resultado observar. Ejecuta la verificación aplicable sobre el candidato que se va a entregar. Informa los estados fallidos o sin verificar y vuelve a comprobar después de editar.',
    '',
    `### ${type.title}`,
    '',
    ...type.rules.map((rule) => `- ${rule}`),
    ...(type.checks.length ? ['', `Verificaciones adicionales de este tipo: ${type.checks.map(({ name }) => name).join(', ')}.`] : []),
    '',
    `Para delegaciones autorizadas, lee en \`${file}\` solo la ruta pertinente. Usa T3 y pasa al hijo el alcance, las rutas de skills relevantes y la evidencia que debe devolver. La referencia de roles de la skill \`rencode\` detalla la asignación.`,
    '',
    'Usa el modo de verificación de la skill `rencode` para comprobar el candidato actual. Informa qué comprobaciones pasaron, fallaron o quedaron sin ejecutar. La revisión nativa RDD sigue el contrato del proveedor cuando esté configurado.',
    ...(profile.reviewPolicy === 'requested-or-high-risk' ? ['', 'Para cambios de riesgo alto, aplica la evaluación de Judgment Day de la skill `rencode` después de las comprobaciones del proyecto. Usa los jueces del perfil cuando la delegación esté autorizada.'] : []),
    ...(profile.codegraph ? ['', 'Para explorar símbolos, dependencias y llamadas usa CodeGraph en el checkout actual. Si el MCP del proveedor no está disponible, usa `codegraph status` y `codegraph context <tarea>` desde el checkout. La skill `rencode` puede preparar el índice en un worktree nuevo.'] : []),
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

export function applyProfile(profile, root, steps) {
  const guide = join(root, 'AGENTS.md');
  const body = routingGuide(profile, root);
  const claude = join(root, 'CLAUDE.md');
  const usesClaude = Object.values(profile.roles).some(({ driver }) => driver === 'claudeAgent');
  managedText(guide, body);
  if (usesClaude) managedText(claude, '@AGENTS.md');
  if (profile.codegraph) graphExclude(root);
  for (const [command, args] of steps) {
    const env = command === 'gentle-ai' ? { ...process.env, GENTLE_AI_HOME: join(profileHome, 'gentle-ai') } : undefined;
    run(command, args, { cwd: root, env });
  }
  // T3 and its providers discover shared workspace skills under .agents/skills.
  exposeWorkspaceSkills(root);
  // CodeGraph and the agent installers can add their own instructions.
  writeText(guide, managedText(guide, body));
  if (usesClaude) writeText(claude, managedText(claude, '@AGENTS.md'));
  writeJson(projectFile(root), profile);
}
