'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifestPath = path.join(root, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (!manifest.output || typeof manifest.output.file !== 'string' || !manifest.output.file.trim()) {
  throw new Error('manifest.json must declare output.file');
}
const releasePath = path.resolve(root, 'release', manifest.output.file);
if (!releasePath.startsWith(path.join(root, 'release') + path.sep)) {
  throw new Error('manifest output.file must resolve inside release/');
}
if (!fs.existsSync(releasePath)) throw new Error(`Active release is missing: ${releasePath}`);
module.exports = { root, releasePath, releaseFileName: path.basename(releasePath), manifestPath };
