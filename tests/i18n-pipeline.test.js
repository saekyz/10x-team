/**
 * Offline test of the translation pipeline (scripts/i18n/translate.mjs).
 *
 * 1. Unit-checks the structure guard that rejects bad translations.
 * 2. Copies the repo to a temp folder, generates every locale with --fake
 *    (no Claude calls: it only swaps the fixed headings), and runs both
 *    validators there, so a change to a skill or to the validator that
 *    would break the generated plugin fails here first.
 *
 * Zero dependencies — uses only Node.js built-ins.
 *
 * Usage:
 *   node tests/i18n-pipeline.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (e) {
    console.log(`  FAIL: ${name}`);
    console.log(`    ${(e.stdout || e.message).toString().split('\n').slice(-20).join('\n    ')}`);
    failed++;
  }
}

async function main() {
  const { checkTranslation } = await import(pathToFileURL(path.join(ROOT, 'scripts/i18n/translate.mjs')).href);
  const config = { headings: { Checklist: 'Checklist', 'Key Principles': 'Princípios-Chave' } };

  const source = [
    '---',
    'name: cto',
    'description: "Use this for strategy decisions and more words here"',
    '---',
    '',
    '<HARD-GATE>',
    'Do NOT answer early.',
    '</HARD-GATE>',
    '',
    '## Checklist',
    '',
    '1. **Read** `.dev-agents/status.md`',
    '2. **Ask** with `/cto`',
    '',
    '## Key Principles',
    '',
    '```',
    'a -> b',
    '```',
    '',
  ].join('\n');

  const good = source
    .replace('Use this for strategy decisions and more words here', 'Use isto para decisões de estratégia')
    .replace('Do NOT answer early.', 'NÃO responda cedo.')
    .replace('**Read**', '**Ler**')
    .replace('**Ask** with', '**Perguntar** com')
    .replace('## Key Principles', '## Princípios-Chave');

  console.log('\n--- Translation Guard ---');

  test('accepts a faithful translation', () => {
    assert.deepStrictEqual(checkTranslation(source, good, config), []);
  });

  const broken = {
    'renamed frontmatter name': good.replace('name: cto', 'name: diretor-de-tecnologia'),
    'dropped HARD-GATE tag': good.replace('</HARD-GATE>', ''),
    'translated a .dev-agents/ path': good.replace('.dev-agents/status.md', '.agentes/status.md'),
    'translated a slash command': good.replace('`/cto`', '`/diretor`'),
    'lost a code fence': good.replace('```\na -> b\n```', 'a -> b'),
    'ignored a fixed heading': good.replace('## Princípios-Chave', '## Princípios Fundamentais'),
    'lost a numbered bold step': good.replace('2. **Perguntar**', '2. Perguntar'),
    'empty answer': '',
  };
  for (const [label, translated] of Object.entries(broken)) {
    test(`rejects: ${label}`, () => {
      assert(checkTranslation(source, translated, config).length > 0, 'should report a problem');
    });
  }

  console.log('\n--- Generated Plugin (offline) ---');

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-agents-i18n-'));
  try {
    fs.cpSync(ROOT, tmp, {
      recursive: true,
      filter: (src) => !path.relative(ROOT, src).split(path.sep).some((p) => p === '.git' || p === 'node_modules'),
    });
    // Start from a clean slate so the test covers a first generation.
    for (const locale of fs.readdirSync(path.join(tmp, 'i18n'))) {
      const cfg = JSON.parse(fs.readFileSync(path.join(tmp, 'i18n', locale, 'config.json'), 'utf-8'));
      fs.rmSync(path.join(tmp, cfg.outDir), { recursive: true, force: true });
    }

    const run = (script, ...args) => execFileSync('node', [path.join(tmp, script), ...args], { cwd: tmp, stdio: 'pipe' });

    test('generator runs with --fake', () => { run('scripts/i18n/translate.mjs', '--fake'); });
    test('generated plugins pass the skill validator', () => { run('tests/validate-skills.test.js'); });
    test('generated plugins pass the version check', () => { run('tests/check-versions.js'); });

    test('version check fails when a translated manifest falls behind', () => {
      const pluginPath = path.join(tmp, '.claude-plugin/plugin.json');
      const plugin = JSON.parse(fs.readFileSync(pluginPath, 'utf-8'));
      plugin.version = '9.9.9';
      fs.writeFileSync(pluginPath, JSON.stringify(plugin, null, 2));
      assert.throws(() => run('tests/check-versions.js'));
      // ...and --manifests-only (no login) brings everything back in line,
      // apart from the other platform manifests a release bumps by hand.
      run('scripts/i18n/translate.mjs', '--manifests-only');
      const out = (() => { try { return run('tests/check-versions.js').toString(); } catch (e) { return e.stdout.toString(); } })();
      assert(!/pt-BR\/.claude-plugin\/plugin.json version: 0\./.test(out), out);
      assert(!/dev-agents-pt-br\]\.version: 0\./.test(out), out);
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main();
