#!/usr/bin/env node
/**
 * Generates a translated copy of the plugin (e.g. pt-BR/) from the English
 * source in skills/ and commands/, and registers it as a second plugin in the
 * marketplace. The output is generated: never edit it by hand.
 *
 * Only files whose English source (or the locale config) changed since the
 * last run are translated; the rest are reused from the lock file.
 *
 * Translation runs through the Claude Code CLI (`claude -p`), so it can use a
 * Claude subscription (Pro/Max) via CLAUDE_CODE_OAUTH_TOKEN from
 * `claude setup-token`. ANTHROPIC_API_KEY works too, if set instead.
 *
 * Usage (from the repo root):
 *   node scripts/i18n/translate.mjs                    # translate what changed, all locales
 *   node scripts/i18n/translate.mjs --locale pt-BR     # one locale
 *   node scripts/i18n/translate.mjs --manifests-only   # only sync manifests and versions, no Claude calls
 *   node scripts/i18n/translate.mjs --fake --out DIR   # offline test: "translates" by swapping headings only
 *
 * Needs the `claude` CLI on PATH (`npm install -g @anthropic-ai/claude-code`)
 * and a login (CLAUDE_CODE_OAUTH_TOKEN, or a local `claude` login) unless
 * --manifests-only or --fake is given.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lib = require('./lib.cjs');

const MODEL = 'opus'; // Claude Code alias for the current Opus model
const EFFORT = 'medium';
const CONCURRENCY = 2;
const MAX_ATTEMPTS = 2;

// ---------- CLI ----------

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : undefined;
};

const manifestsOnly = flag('--manifests-only');
const fake = flag('--fake');
const onlyLocale = option('--locale');
const outOverride = option('--out');

const ROOT = lib.ROOT;
const rootPlugin = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf-8'));
const VERSION = rootPlugin.version;

// ---------- Helpers ----------

function writeFile(abs, content) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

function writeJson(abs, value) {
  writeFile(abs, JSON.stringify(value, null, 2) + '\n');
}

function frontmatterName(content) {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const line = m[1].split('\n').find((l) => l.startsWith('name:'));
  return line ? line.slice(5).trim().replace(/^["']|["']$/g, '') : null;
}

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

/**
 * Checks that a translation kept everything the plugin relies on.
 * Returns a list of problems (empty when the translation is acceptable).
 */
export function checkTranslation(source, translated, config) {
  const problems = [];
  if (!translated.trim()) return ['translation is empty'];

  if (source.startsWith('---\n')) {
    if (!translated.startsWith('---\n')) problems.push('frontmatter must stay at the very top of the file, starting with ---');
    const name = frontmatterName(source);
    if (name && frontmatterName(translated) !== name) problems.push(`frontmatter "name" must stay exactly "${name}"`);
  }

  if (count(source, '```') !== count(translated, '```')) {
    problems.push(`code fence count changed (${count(source, '```')} in English, ${count(translated, '```')} in translation)`);
  }

  for (const tag of ['<HARD-GATE>', '</HARD-GATE>']) {
    if (count(source, tag) !== count(translated, tag)) problems.push(`keep every ${tag} tag exactly as is`);
  }

  // Slash commands and .dev-agents/ paths must survive untouched.
  const keep = new Set([
    ...(source.match(/`\/[a-z][a-z0-9-]*`/g) || []),
    ...(source.match(/\.dev-agents\/[\w./<>-]*/g) || []),
  ]);
  for (const token of keep) {
    if (!translated.includes(token)) problems.push(`keep ${token} exactly as is`);
  }

  // Fixed headings and phrases the validator looks for.
  for (const [en, localized] of Object.entries(config.headings || {})) {
    if (source.includes(en) && !translated.includes(localized)) {
      problems.push(`"${en}" must be translated exactly as "${localized}"`);
    }
  }

  // Numbered bold checklist items must keep their shape.
  const steps = (s) => (s.match(/^\d+\.\s+\*\*/gm) || []).length;
  if (steps(source) !== steps(translated)) problems.push('keep every numbered "1. **...**" list item in the same format');

  return problems;
}

function buildSystemPrompt(config) {
  const headings = Object.entries(config.headings)
    .map(([en, loc]) => `- "${en}" → "${loc}"`)
    .join('\n');
  const keep = config.keepInEnglish.map((k) => `- ${k}`).join('\n');
  return `You translate the Markdown files of "Dev Agents", a Claude Code plugin, from English into ${config.language}.

These files are instructions that an AI coding assistant follows, so the translation must keep their exact meaning, strength and structure. Words like MUST, NEVER, Do NOT keep the same force in the translation (for example "DEVE", "NUNCA", "NÃO").

Rules:
- Translate all prose, headings, list items, table cells, and the text inside flow diagrams in code blocks.
- Keep the Markdown structure identical: same headings levels, same lists and numbering, same tables, same code fences, same blank lines where practical.
- Use these fixed translations for headings and phrases, word for word, wherever the English appears:
${headings}
- Keep these in English, unchanged:
${keep}
- Write natural, direct ${config.language} as a senior Brazilian engineer would, addressing the reader as "você".
- Do not add, remove, summarize or explain anything. Do not add notes about the translation.

Return the complete translated file between <translation> and </translation>, and nothing else.`;
}

let systemPromptFile;
function getSystemPromptFile(config) {
  if (!systemPromptFile) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-agents-i18n-'));
    systemPromptFile = path.join(dir, 'system-prompt.txt');
    fs.writeFileSync(systemPromptFile, buildSystemPrompt(config));
  }
  return systemPromptFile;
}

/** Runs one non-interactive `claude -p` turn with no tools and returns its JSON result. */
function runClaude(prompt, config) {
  const cliArgs = [
    '-p',
    '--model', MODEL,
    '--effort', EFFORT,
    '--system-prompt-file', getSystemPromptFile(config),
    '--tools', '',
    '--disallowedTools', 'mcp__*',
    '--strict-mcp-config',
    '--setting-sources', '',
    '--no-session-persistence',
    '--max-turns', '1',
    '--output-format', 'json',
  ];
  return new Promise((resolve, reject) => {
    // Run outside the repo so no project CLAUDE.md, settings or plugins load.
    const child = spawn('claude', cliArgs, { cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => {
      reject(e.code === 'ENOENT'
        ? new Error('The claude CLI is not installed. Run: npm install -g @anthropic-ai/claude-code')
        : e);
    });
    child.on('close', (code) => {
      let result;
      try { result = JSON.parse(stdout); } catch { /* fall through */ }
      if (!result) {
        reject(new Error(`claude exited with code ${code}: ${(stderr || stdout).trim().slice(0, 500)}`));
      } else if (result.is_error || code !== 0) {
        reject(new Error(`claude reported an error: ${String(result.result || result.subtype || stderr).slice(0, 500)}`));
      } else {
        resolve(result);
      }
    });
    child.stdin.end(prompt);
  });
}

async function translateWithClaude(rel, source, config) {
  let feedback = '';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await runClaude(`File: ${rel}\n\n<source>\n${source}\n</source>${feedback}`, config);
    const text = String(result.result || '');
    const match = text.match(/<translation>\n?([\s\S]*?)\n?<\/translation>/);
    const translated = match ? match[1].replace(/\s*$/, '\n') : '';
    const problems = match ? checkTranslation(source, translated, config) : ['the answer had no <translation> block'];

    if (problems.length === 0) return translated;
    console.log(`  ! ${rel}: attempt ${attempt} rejected: ${problems.join('; ')}`);
    feedback = `\n\nYour previous translation of this file was rejected for these reasons. Fix them:\n${problems.map((p) => `- ${p}`).join('\n')}`;
  }
  throw new Error(`${rel}: translation failed the structure checks ${MAX_ATTEMPTS} times`);
}

/** Offline stand-in used by tests: swaps the fixed headings, keeps the rest in English. */
function translateFake(source, config) {
  let out = source;
  const entries = Object.entries(config.headings).sort((a, b) => b[0].length - a[0].length);
  for (const [en, loc] of entries) out = out.split(en).join(loc);
  return out;
}

async function mapLimit(items, limit, fn) {
  const results = [];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// ---------- Generated files that need no translation ----------

function skillTable(skillNames) {
  return skillNames
    .filter((s) => s !== 'dev-agents')
    .map((s) => `| \`/${s}\` |`)
    .join('\n');
}

function renderReadme(config, skillNames) {
  return `<!-- Arquivo gerado por scripts/i18n/translate.mjs. Não edite à mão. -->
# Dev Agents (pt-BR)

Esta é a versão em português do Brasil do plugin [Dev Agents](../README.md). As skills e os comandos são traduzidos automaticamente da versão em inglês pela CI sempre que a \`main\` muda, então o conteúdo acompanha o original.

## Instalação

\`\`\`
/plugin marketplace add saekyz/dev-agents
/plugin install ${config.plugin.name}@dev-agents-marketplace
\`\`\`

Instale só uma das duas versões (\`dev-agents\` ou \`${config.plugin.name}\`), porque as duas têm skills com os mesmos nomes.

## O que muda em relação à versão em inglês

- As instruções das skills e dos comandos estão em português, então o Claude responde e escreve os arquivos de \`.dev-agents/\` em português.
- Os nomes das skills e dos comandos continuam em inglês (\`/dev-agents\`, \`/cto\`, \`/init-project\`...). Assim os comandos são os mesmos nas duas versões e as referências entre as skills continuam funcionando.

## Skills

Use \`/dev-agents\` para o time completo, ou chame um papel específico:

| Skill |
|-------|
${skillTable(skillNames)}

## Como contribuir

Não edite os arquivos desta pasta: eles são sobrescritos a cada geração. Para mudar uma skill, edite o original em inglês em \`skills/\` ou \`commands/\`. Para ajustar a tradução de títulos e termos fixos, edite \`i18n/${config.locale}/config.json\`.
`;
}

function syncManifests(config, outDirAbs, { writeMarketplace }) {
  writeJson(path.join(outDirAbs, '.claude-plugin/plugin.json'), {
    name: config.plugin.name,
    version: VERSION,
    description: config.plugin.description,
    author: rootPlugin.author,
    homepage: rootPlugin.homepage,
    repository: rootPlugin.repository,
    license: rootPlugin.license,
    keywords: config.plugin.keywords,
  });

  if (!writeMarketplace) return;
  const marketplacePath = path.join(ROOT, '.claude-plugin/marketplace.json');
  const marketplace = JSON.parse(fs.readFileSync(marketplacePath, 'utf-8'));
  const entry = {
    name: config.plugin.name,
    source: `./${config.outDir}`,
    description: config.plugin.marketplaceDescription,
    version: VERSION,
  };
  const i = marketplace.plugins.findIndex((p) => p.name === entry.name);
  if (i === -1) marketplace.plugins.push(entry);
  else marketplace.plugins[i] = entry;
  writeJson(marketplacePath, marketplace);
}

// ---------- Main ----------

async function runLocale(locale) {
  const config = lib.loadConfig(locale);
  const outDirAbs = outOverride ? path.resolve(outOverride) : path.join(ROOT, config.outDir);
  const sources = lib.listSources(ROOT);
  const skillNames = [...new Set(sources.filter((s) => s.startsWith('skills/')).map((s) => s.split('/')[1]))];

  console.log(`\n== ${locale} → ${path.relative(ROOT, outDirAbs) || outDirAbs} ==`);

  if (!manifestsOnly) {
    const lock = lib.readLock(outDirAbs);
    const todo = sources.filter((rel) => {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf-8');
      const entry = lock.files[rel];
      return fake || !entry || entry.sourceHash !== lib.sourceHash(content, config) ||
        !fs.existsSync(path.join(outDirAbs, rel));
    });

    console.log(`  ${sources.length - todo.length} up to date, ${todo.length} to translate`);

    const failures = [];
    await mapLimit(todo, fake ? 1 : CONCURRENCY, async (rel) => {
      const source = fs.readFileSync(path.join(ROOT, rel), 'utf-8');
      try {
        const translated = fake ? translateFake(source, config) : await translateWithClaude(rel, source, config);
        writeFile(path.join(outDirAbs, rel), translated);
        lock.files[rel] = { sourceHash: lib.sourceHash(source, config) };
        console.log(`  ✓ ${rel}`);
      } catch (e) {
        failures.push(`${rel}: ${e.message}`);
        console.log(`  ✗ ${rel}: ${e.message}`);
      }
    });

    // Remove translations whose English source no longer exists.
    for (const rel of Object.keys(lock.files)) {
      if (!sources.includes(rel)) {
        fs.rmSync(path.join(outDirAbs, rel), { force: true });
        delete lock.files[rel];
        console.log(`  - removed ${rel} (English source deleted)`);
      }
    }

    const sorted = Object.fromEntries(Object.keys(lock.files).sort().map((k) => [k, lock.files[k]]));
    writeJson(path.join(outDirAbs, lib.LOCK_FILE), {
      note: 'Generated by scripts/i18n/translate.mjs. Do not edit.',
      promptVersion: lib.PROMPT_VERSION,
      files: sorted,
    });

    if (failures.length) {
      console.log(`\n✗ ${failures.length} file(s) failed to translate`);
      process.exitCode = 1;
    }
  }

  writeFile(path.join(outDirAbs, 'README.md'), renderReadme(config, skillNames));
  // Only register in the real marketplace when writing to the real output folder.
  syncManifests(config, outDirAbs, { writeMarketplace: !outOverride });
  console.log(`  ✓ manifests at version ${VERSION}`);
}

async function main() {
  const locales = onlyLocale ? [onlyLocale] : lib.listLocales();
  if (locales.length === 0) throw new Error('No locales found in i18n/');
  if (outOverride && locales.length > 1) throw new Error('--out needs --locale');
  for (const locale of locales) await runLocale(locale);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(`\n✗ ${e.message}`);
    process.exit(1);
  });
}
