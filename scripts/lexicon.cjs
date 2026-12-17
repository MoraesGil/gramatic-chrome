'use strict';

// Build once with npm ci && node scripts/lexicon.cjs. Only the generated word
// list and its complete upstream notice ship with the extension.
const fs = require('node:fs');
const path = require('node:path');
const directory = path.dirname(require.resolve('dictionary-en'));
const read = file => fs.readFileSync(path.join(directory, file), 'utf8');
const pkg = JSON.parse(read('package.json'));
if (pkg.version !== '4.0.0') throw new Error('Review the new dictionary format and notices first.');

// The pinned en_US dictionary uses single-character flags. We only need
// alphabetic forms: numbers, compounds and apostrophes are not spell targets.
const affixes = new Map();
const aff = read('index.aff');
const noSuggest = aff.match(/^NOSUGGEST (.)/m)[1];
const compoundOnly = aff.match(/^ONLYINCOMPOUND (.)/m)[1];
for (const line of aff.split(/\r?\n/)) {
  if (!/^[PS]FX /.test(line)) continue;
  const [kind, flag, strip, add, condition] = line.trim().split(/\s+/);
  if (!condition) {
    affixes.set(flag, { prefix: kind === 'PFX', cross: strip === 'Y', rules: [] });
    continue;
  }
  const { prefix, rules } = affixes.get(flag);
  const match = new RegExp(prefix ? '^' + condition : condition + '$');
  const trim = strip === '0' ? '' : strip;
  const insert = add === '0' ? '' : add;
  rules.push(word => {
    if (!match.test(word)) return;
    if (prefix && word.startsWith(trim)) return insert + word.slice(trim.length);
    if (!prefix && word.endsWith(trim)) return word.slice(0, word.length - trim.length) + insert;
  });
}

const candidates = new Set();
const accepted = new Set();
const [count, ...entries] = read('index.dic').trim().split(/\r?\n/);
if (entries.length !== Number(count)) throw new Error('Incomplete source dictionary');
for (const entry of entries) {
  const [root, flags = ''] = entry.split('/');
  if (!/^[A-Za-z]+$/.test(root) || flags.includes(compoundOnly)) continue;
  const forms = new Set([root]);
  const classes = [...flags].map(flag => affixes.get(flag)).filter(Boolean);
  const combinable = [];
  for (const { prefix, cross, rules } of classes) {
    for (const rule of rules) {
      const word = rule(root);
      if (!word) continue;
      forms.add(word);
      if (prefix && cross) combinable.push(word);
    }
  }
  for (const { prefix, cross, rules } of classes) {
    if (prefix || !cross) continue;
    for (const prefixed of combinable) {
      for (const rule of rules) {
        const word = rule(prefixed);
        if (word) forms.add(word);
      }
    }
  }

  // Capitalized entries and NOSUGGEST forms protect valid words from flags,
  // but never become suggestions merely because they appear in this list.
  const target = /[A-Z]/.test(root) || flags.includes(noSuggest) ? accepted : candidates;
  for (const form of forms) {
    if (/^[a-z]{4,25}$/i.test(form)) target.add(form.toLowerCase());
  }
}

for (const word of candidates) accepted.delete(word);
const words = [...candidates].sort().join('\n') + '\n\n' + [...accepted].sort().join('\n') + '\n';
const notice = `Gramatic English word list (words.txt)

Derived from dictionary-en ${pkg.version}, index.dic and index.aff ${pkg.license}.
Source: ${pkg.repository}
Rebuild with npm ci and node scripts/lexicon.cjs.
Gramatic expands affixes, filters to alphabetic forms, folds case, separates
words accepted only for recognition, sorts and deduplicates. This distribution
includes no JavaScript from dictionary-en. The original notice follows.

${read('license')}`;

for (const [file, data] of [['words.txt', words], ['dictionary-notice.txt', notice]]) {
  const target = path.join(__dirname, '..', 'extension', file);
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(target, 'utf8') !== data) throw new Error('Regenerate ' + file);
  } else {
    fs.writeFileSync(target, data);
  }
}
console.log('%d suggestions, %d recognition only', candidates.size, accepted.size);
