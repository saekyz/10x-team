/**
 * Shared helpers for the generated translations (pt-BR/ and any future locale).
 *
 * Used by scripts/i18n/translate.mjs (the generator) and by the validators in
 * tests/. Zero dependencies — Node.js built-ins only.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..');
const I18N_DIR = path.join(ROOT, 'i18n');

// Bump when the translation prompt changes in a way that should retranslate
// every file, even if the English source did not change.
const PROMPT_VERSION = 1;

const LOCK_FILE = '.translation-lock.json';

function listLocales() {
  if (!fs.existsSync(I18N_DIR)) return [];
  return fs.readdirSync(I18N_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(I18N_DIR, d.name, 'config.json')))
    .map((d) => d.name);
}

function loadConfig(locale) {
  const config = JSON.parse(fs.readFileSync(path.join(I18N_DIR, locale, 'config.json'), 'utf-8'));
  config.locale = config.locale || locale;
  return config;
}

/** Every English file that gets translated, as repo-relative POSIX paths. */
function listSources(root = ROOT) {
  const out = [];
  function walk(rel) {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) return;
    for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
      const childRel = path.posix.join(rel, entry.name);
      if (entry.isDirectory()) walk(childRel);
      else if (entry.isFile() && entry.name.endsWith('.md')) out.push(childRel);
    }
  }
  walk('skills');
  walk('commands');
  return out.sort();
}

/**
 * Hash of everything that decides a file's translation: the English text,
 * the locale config (headings, keep-in-English rules) and the prompt version.
 */
function sourceHash(content, config) {
  const h = crypto.createHash('sha256');
  h.update(`prompt:${PROMPT_VERSION}\n`);
  h.update(`config:${JSON.stringify({ headings: config.headings, keepInEnglish: config.keepInEnglish, language: config.language })}\n`);
  h.update(content);
  return h.digest('hex');
}

function readLock(outDirAbs) {
  const file = path.join(outDirAbs, LOCK_FILE);
  if (!fs.existsSync(file)) return { files: {} };
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

/**
 * Compares the English sources with a locale's lock file.
 * Returns { missing, stale, orphaned, upToDate } lists of source paths.
 */
function translationStatus(locale, root = ROOT) {
  const config = loadConfig(locale);
  const outDirAbs = path.join(root, config.outDir);
  const lock = readLock(outDirAbs);
  const status = { missing: [], stale: [], orphaned: [], upToDate: [] };
  const sources = listSources(root);
  for (const rel of sources) {
    const content = fs.readFileSync(path.join(root, rel), 'utf-8');
    const entry = lock.files[rel];
    if (!entry || !fs.existsSync(path.join(outDirAbs, rel))) status.missing.push(rel);
    else if (entry.sourceHash !== sourceHash(content, config)) status.stale.push(rel);
    else status.upToDate.push(rel);
  }
  for (const rel of Object.keys(lock.files)) {
    if (!sources.includes(rel)) status.orphaned.push(rel);
  }
  return status;
}

/** Returns a function that maps an English heading/phrase to the locale's. */
function headingTranslator(config) {
  const map = (config && config.headings) || {};
  return (english) => map[english] || english;
}

module.exports = {
  ROOT,
  PROMPT_VERSION,
  LOCK_FILE,
  listLocales,
  loadConfig,
  listSources,
  sourceHash,
  readLock,
  translationStatus,
  headingTranslator,
};
