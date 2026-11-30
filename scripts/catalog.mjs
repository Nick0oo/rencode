import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, readText, writeJson, writeText } from '../src/process.mjs';
import { optionalSkills, roles } from '../src/profiles.mjs';
import { loadProjectTypes, profileQuality, validateProjectType } from '../src/project-types.mjs';
import { validateStarter } from '../src/shared-library.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const assets = join(root, 'skills', 'rencode', 'assets');
const starterPath = join(assets, 'starter.json');
const typePath = join(assets, 'project-types.json');
const fields = { perfil: 'profiles', paquete: 'skillPacks', skill: 'skills', tipo: 'projectTypes' };
const generated = '<!-- Generado con pnpm catalog docs. Edita los archivos fuente del catálogo. -->';
const md = (...parts) => `${[generated, ...parts.filter(Boolean)].join('\n\n')}\n`;
const code = (value) => `\`${value}\``;
const ids = (values) => values?.length ? values.map(code).join(', ') : '—';

function documents(types, catalog) {
  const { profiles, skillPacks, skills } = catalog;
  const docs = new Map();
  for (const type of types) {
    const matching = profiles.filter((profile) => (profileQuality(profile) ?? 'maintenance') === type.name);
    const defaultPacks = [...new Set(matching.flatMap(({ skillPacks }) => skillPacks ?? []))];
    const appliedPacks = new Set([...defaultPacks, ...type.skillPacks]);
    const applicableSkills = [...new Set([...type.extras, ...matching.flatMap(({ extras }) => extras),
      ...skillPacks.filter(({ name }) => appliedPacks.has(name.toLowerCase())).flatMap(({ extras }) => extras)])];
    docs.set(`tipos/${type.name}.md`, md(`# ${type.title}`, type.summary, '## Restricciones de código',
      type.rules.map((rule) => `- ${rule}`).join('\n'), '## Verificación',
      `El preset \`${type.name}\` selecciona los [controles base](../../../skills/rencode/references/stacks.md) a partir del repo.`,
      type.checks.length ? type.checks.map(({ name, command, directory }) =>
        `- ${name} · ${code(JSON.stringify(command))}${directory ? ` en ${code(directory)}` : ''}`).join('\n') :
        'Este tipo usa los controles base y los que el repo declare en su suite `quality`.',
      '## Perfiles y skills',
      `- Perfiles del catálogo · ${ids(matching.map(({ name }) => name))}\n- Paquetes de los perfiles · ${ids(defaultPacks)}\n- Paquetes heredados del tipo · ${ids(type.skillPacks)}\n- Skills opcionales resueltas · ${ids(applicableSkills)}`,
      '[Perfiles](../perfiles.md) · [Paquetes](../paquetes.md) · [Skills](../skills.md)'));
  }
  docs.set('perfiles.md', md('# Perfiles', 'Edita un perfil con `pnpm catalog set perfil <archivo.json>`. Los modelos se seleccionan en T3 y se validan contra las cuentas disponibles.',
    ...profiles.map((profile) => {
      const type = profileQuality(profile) ?? 'maintenance';
      const routes = Object.entries(profile.roles).map(([role, route]) =>
        `| ${roles[role]} | ${code(route.provider)} | ${code(route.model)} | ${ids(route.options?.map(({ id, value }) => `${id}=${value}`))} |`);
      return [`## ${profile.name}`, `Tipo [${type}](tipos/${type}.md). Paquetes ${ids(profile.skillPacks)}. Extras ${ids(profile.extras)}.`,
        `CodeGraph ${profile.codegraph ? 'activado' : 'desactivado'}. Revisión ${code(profile.reviewPolicy ?? 'requested')}.`,
        ['| Rol | Proveedor | Modelo | Opciones |', '| --- | --- | --- | --- |', ...routes].join('\n')].join('\n\n');
    })));
  docs.set('paquetes.md', md('# Paquetes', 'Cada paquete se suma a las skills base de Gentle AI. Edita o agrega un paquete con `pnpm catalog set paquete <archivo.json>`.',
    ['| Paquete | Skills extra |', '| --- | --- |', ...skillPacks.map(({ name, extras }) => `| ${name} | ${ids(extras)} |`)].join('\n'), '[Catálogo de skills](skills.md)'));
  const sources = { ...optionalSkills, ...Object.fromEntries(skills.map((entry) => [entry.name, entry])) };
  docs.set('skills.md', md('# Skills', 'La base de Gentle incluye `go-testing`, `skill-creator`, `skill-improver`, `skill-registry`, `chained-pr`, `cognitive-doc-design` y `work-unit-commits`.',
    'Registra una skill opcional con `pnpm catalog set skill <archivo.json>` y vincúlala al tipo, paquete o perfil que la necesite.',
    ['| ID | Fuente | Skill publicada | Paquetes |', '| --- | --- | --- | --- |', ...Object.entries(sources).map(([name, entry]) => {
      const [repo, revision] = entry.source.split('#');
      const url = `https://github.com/${repo}${revision ? `/tree/${revision}` : ''}`;
      return `| ${code(name)} | [${repo}](${url}) | ${code(entry.skill)} | ${ids(skillPacks.filter(({ extras }) => extras.includes(name)).map((pack) => pack.name))} |`;
    })].join('\n')));
  return docs;
}

function main([action, kind, argument]) {
  let types = loadProjectTypes();
  const starter = readJson(starterPath);
  const field = Object.hasOwn(fields, kind) ? fields[kind] : undefined;
  const entries = field === 'projectTypes' ? types : starter[field];
  if (action === 'show' && entries && argument) {
    const entry = entries.find(({ name }) => name.toLowerCase() === argument.toLowerCase());
    if (!entry) throw new Error(`No existe ${kind} ${argument}.`);
    console.log(JSON.stringify(entry, null, 2));
    return;
  }
  if (action === 'set' && entries && argument) {
    const draft = readJson(argument);
    if (typeof draft?.name !== 'string' || !draft.name) throw new Error('El borrador requiere name.');
    const previous = entries.findIndex(({ name }) => name.toLowerCase() === draft.name.toLowerCase());
    if (previous >= 0 && entries[previous].name !== draft.name) throw new Error(`Usa el nombre ${entries[previous].name}.`);
    if (field === 'projectTypes') {
      const type = validateProjectType(draft);
      types = entries.map((entry) => entry.name === type.name ? type : entry);
    } else if (previous < 0) entries.push(draft);
    else entries[previous] = draft;
  } else if (!['docs', 'check'].includes(action) || kind) {
    throw new Error('Usa pnpm catalog show <tipo|perfil|paquete|skill> <nombre>, set <categoría> <archivo.json>, docs o check.');
  }

  const catalog = validateStarter(starter, types);
  const docs = documents(types, catalog);
  if (action === 'set') writeJson(field === 'projectTypes' ? typePath : starterPath, field === 'projectTypes' ? types : starter);
  for (const [name, content] of docs) {
    const path = join(root, 'docs', 'catalogo', name);
    if (action === 'check') {
      if (readText(path)?.replace(/\r\n/g, '\n') !== content) throw new Error(`Actualiza ${name} con pnpm catalog docs.`);
    } else {
      mkdirSync(dirname(path), { recursive: true });
      writeText(path, content);
    }
  }
  console.log(`${docs.size} documentos del catálogo ${action === 'check' ? 'verificados' : 'generados'}.`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Catálogo: ${error.message}`);
  process.exitCode = 1;
}
