/**
 * Checks that every plugin manifest declares the same version.
 *
 * Zero dependencies — uses only Node.js built-ins.
 *
 * Usage:
 *   node tests/check-versions.js
 */

const fs = require('fs');
const path = require('path');

const i18n = require('../scripts/i18n/lib.cjs');

const ROOT = path.join(__dirname, '..');

// Each entry: manifest path (relative to repo root) and a function that
// returns the list of { label, version } pairs found in it.
const MANIFESTS = [
  { file: '.claude-plugin/plugin.json', read: (j) => [{ label: 'version', version: j.version }] },
  {
    file: '.claude-plugin/marketplace.json',
    read: (j) => {
      const found = [];
      if (j.version !== undefined) found.push({ label: 'version', version: j.version });
      if (j.metadata && j.metadata.version !== undefined) {
        found.push({ label: 'metadata.version', version: j.metadata.version });
      }
      for (const p of j.plugins || []) {
        found.push({ label: `plugins[${p.name}].version`, version: p.version });
      }
      return found;
    },
  },
  { file: '.cursor-plugin/plugin.json', read: (j) => [{ label: 'version', version: j.version }] },
  { file: 'gemini-extension.json', read: (j) => [{ label: 'version', version: j.version }] },
  // Generated translations (e.g. pt-BR/), once they exist.
  ...i18n.listLocales().map((locale) => ({
    file: `${i18n.loadConfig(locale).outDir}/.claude-plugin/plugin.json`,
    read: (j) => [{ label: 'version', version: j.version }],
  })),
];

let errors = 0;
const entries = [];

for (const { file, read } of MANIFESTS) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) {
    console.log(`  ! ${file} not found, skipping`);
    continue;
  }
  let json;
  try {
    json = JSON.parse(fs.readFileSync(full, 'utf-8'));
  } catch (e) {
    console.log(`  ✗ ${file}: invalid JSON (${e.message})`);
    errors++;
    continue;
  }
  for (const { label, version } of read(json)) {
    if (typeof version !== 'string' || version.trim() === '') {
      console.log(`  ✗ ${file} ${label}: missing`);
      errors++;
      continue;
    }
    entries.push({ where: `${file} ${label}`, version });
  }
}

if (entries.length === 0) {
  console.log('  ✗ no manifest versions found');
  errors++;
}

const versions = [...new Set(entries.map((e) => e.version))];
for (const e of entries) {
  const mark = versions.length === 1 ? '✓' : '•';
  console.log(`  ${mark} ${e.where}: ${e.version}`);
}

if (versions.length > 1) {
  console.log(`\n✗ Manifest versions do not match: ${versions.join(', ')}`);
  console.log('  After bumping the version, run `node scripts/i18n/translate.mjs --manifests-only`');
  console.log('  to sync the translated plugins (no Claude login needed).');
  errors++;
}

if (errors > 0) process.exit(1);
console.log(`\n✓ All manifests at version ${versions[0]}`);
