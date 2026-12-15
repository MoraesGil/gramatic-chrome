'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const cwd = path.join(root, 'extension');
const manifest = require('../extension/manifest.json');
const files = [
  'manifest.json', ...Object.values(manifest.icons),
  ...manifest.content_scripts.flatMap(script => script.js),
  manifest.action.default_popup, 'popup.js', 'popup.css',
];
for (const name of files) {
  const file = path.resolve(cwd, name);
  if (!fs.realpathSync(file).startsWith(cwd + path.sep)) throw new Error('Invalid file ' + name);
  if (name.endsWith('.js')) execFileSync(process.execPath, ['--check', file]);
}
const target = path.join(root, 'dist', 'gramatic-' + manifest.version + '.zip');
fs.mkdirSync(path.dirname(target), { recursive: true });
const zip = execFileSync('zip', ['-Xq', '-', ...files], { cwd });
fs.writeFileSync(target, zip);
console.log('%d files, %d bytes, SHA-256 %s', files.length, zip.length, createHash('sha256').update(zip).digest('hex'));
