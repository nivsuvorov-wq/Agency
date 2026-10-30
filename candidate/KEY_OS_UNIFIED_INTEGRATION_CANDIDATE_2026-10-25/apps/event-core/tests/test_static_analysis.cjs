'use strict';
// Static regression gate for the active KEY OS assembled JSX.
// This intentionally reports findings instead of performing risky automated deletion.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');

const file = releasePath;
if (!fs.existsSync(file)) {
  console.error(`Static analysis failed: missing active bundle: ${file}`);
  process.exit(1);
}

const options = {
  allowJs: true,
  checkJs: false,
  noEmit: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  jsx: ts.JsxEmit.React,
  target: ts.ScriptTarget.ES2022,
  skipLibCheck: true,
};
const host = ts.createCompilerHost(options);
const program = ts.createProgram([file], options, host);
const diagnostics = ts.getPreEmitDiagnostics(program);

if (diagnostics.length) {
  for (const d of diagnostics) {
    const location = d.file && d.start !== undefined
      ? `${d.file.fileName}:${d.file.getLineAndCharacterOfPosition(d.start).line + 1}`
      : file;
    console.error(`${location} TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
  }
  console.error(`Static analysis failed: ${diagnostics.length} diagnostic(s).`);
  process.exit(1);
}

const source = fs.readFileSync(file, 'utf8');
const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
if (parsed.parseDiagnostics.length) {
  console.error(`Static analysis failed: ${parsed.parseDiagnostics.length} JSX parser diagnostic(s).`);
  process.exit(1);
}

console.log('Static analysis: PASS (0 parser diagnostics; 0 unused locals/parameters)');
