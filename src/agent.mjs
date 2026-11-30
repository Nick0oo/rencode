import { fileURLToPath } from 'node:url';
import { designStatus, requireDesign, saveDesign, validateDesign } from './design.mjs';
import { applyProfile, graphExclude, installationSteps } from './setup.mjs';
import { gitRoot, readJson, run, writeJson } from './process.mjs';
import { exportLibrary, importLibrary, loadProject, loadTemplate, planLibrary, savePack, saveSkill, saveTemplate, skillPacks, skillsCatalog, templates, updateProfileEfforts, validateProfile } from './profiles.mjs';
import { qualityPlan } from './quality.mjs';
import { applyProjectType, loadProjectTypes, profileQuality, projectType } from './project-types.mjs';
import { loadChecks, verify } from './verify.mjs';

function projectQuality(root, selection, captured = false) {
  const current = selection ? undefined : loadProject(root);
  const preset = selection ?? profileQuality(current) ?? 'maintenance';
  const type = current?.projectType ?? projectType(preset);
  const configured = loadChecks(root, 'quality', { optional: true });
  const checks = configured ?? qualityPlan(root, preset).checks;
  const additions = (captured || current) && !current?.projectType ? [] : type.checks;
  return { preset, ...(configured ? { suite: 'quality' } : {}), type, checks: [...checks, ...additions] };
}

function main([action, ...args]) {
  if (action === 'check-design' && args.length === 1) {
    validateDesign(readJson(args[0]));
    console.log('Diseño completo y confirmado.');
    return 0;
  }
  if (action === 'update-efforts' && args.length === 0) {
    console.log(JSON.stringify(updateProfileEfforts()));
    return 0;
  }
  if (action === 'read-profile' && args.length === 1) {
    console.log(JSON.stringify(loadTemplate(args[0]), null, 2));
    return 0;
  }
  if (action === 'read-type' && args.length === 1) {
    console.log(JSON.stringify(projectType(args[0]), null, 2));
    return 0;
  }
  if (action === 'export-library' && args.length === 1) {
    if (readJson(args[0]) !== undefined) throw new Error(`Ya existe ${args[0]}.`);
    writeJson(args[0], exportLibrary());
    console.log(`Biblioteca exportada en ${args[0]}.`);
    return 0;
  }
  if ((action === 'plan-library' || action === 'import-library') && args[0] &&
      (args.length === 1 || (args.length === 2 && args[1] === '--replace'))) {
    const replace = args[1] === '--replace';
    const plan = planLibrary(readJson(args[0]), replace);
    if (action === 'import-library') importLibrary(plan, replace);
    console.log(JSON.stringify(plan, null, 2));
    return 0;
  }
  const saves = { 'save-pack': savePack, 'save-profile': saveTemplate, 'save-skill': saveSkill };
  if (Object.hasOwn(saves, action) && args[0] && (args.length === 1 || (args.length === 2 && args[1] === '--replace'))) {
    const result = saves[action](readJson(args[0]), args[1] === '--replace');
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }
  const root = gitRoot(process.cwd());
  if (action === 'inspect' && (args.length === 0 || (args.length === 1 && args[0] === '--compact'))) {
    const compact = args[0] === '--compact';
    const summarize = (profile) => profile && { name: profile.name, qualityPreset: profileQuality(profile), skillPacks: profile.skillPacks ?? [] };
    const current = root ? loadProject(root) ?? null : null;
    console.log(JSON.stringify({
      workspaceRoot: root ?? null,
      design: root ? designStatus(root) : { required: true },
      currentProfile: compact ? summarize(current) : current,
      projectTypes: loadProjectTypes().map(({ name, title }) => ({ name, title })),
      templates: compact ? templates().map(summarize) : templates(),
      skillPacks: skillPacks(),
      extraSkills: compact ? Object.keys(skillsCatalog()) : skillsCatalog(),
    }, null, 2));
    return 0;
  }
  if (!root) throw new Error('La configuración y la verificación requieren un checkout Git.');

  if (action === 'save-design' && args.length === 1) {
    saveDesign(root, readJson(args[0]));
    console.log(`Diseño del proyecto guardado en ${root}.`);
    return 0;
  }

  if (action === 'quality-plan' && args.length <= 1) {
    console.log(JSON.stringify(projectQuality(root, args[0]), null, 2));
    return 0;
  }

  if ((action === 'plan' || action === 'apply') && args[0] &&
      (args.length === 1 || (action === 'apply' && args.length === 2 && args[1] === '--save-template'))) {
    requireDesign(root);
    const draft = validateProfile(readJson(args[0]));
    const quality = projectQuality(root, profileQuality(draft) ?? 'maintenance');
    const profile = applyProjectType(draft, quality.type);
    const steps = installationSteps(profile, root);
    if (action === 'plan') {
      console.log(JSON.stringify({ root, profile, quality, steps }, null, 2));
      return 0;
    }
    applyProfile(profile, root, steps);
    if (args[1] === '--save-template') saveTemplate({ ...draft, qualityPreset: quality.preset, projectType: undefined }, true);
    console.log(`Perfil ${profile.name} configurado en ${root}.`);
    return 0;
  }

  if (action === 'verify' && (args.length === 0 || (args[0] === '--' && args.length > 1))) {
    const commands = args.length ? [{ name: 'Comando del proyecto', command: args.slice(1) }] : [];
    return verify(root, commands);
  }
  if (action === 'verify' && args[0] === '--suite' && args.length === 2) {
    return verify(root, (candidate) => loadChecks(candidate, args[1]), args[1]);
  }
  if (action === 'verify' && args[0] === '--quality' && args.length === 1) {
    return verify(root, (candidate) => projectQuality(candidate, undefined, true).checks, 'quality');
  }
  if (action === 'graph' && args.length === 0) {
    graphExclude(root);
    run('codegraph', ['init', '--yes'], { cwd: root });
    return 0;
  }
  throw new Error(`Operación desconocida. Consulta las instrucciones de ${fileURLToPath(import.meta.url)}.`);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(`rencode: ${error.message}`);
  process.exitCode = 1;
}
