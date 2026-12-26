import { openSync, readSync, closeSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const SUMMARY_PATTERN = /^(?:#|ℹ)\s*(tests|pass|fail|skipped)\s+(\d+)\s*$/gm;
const TAP_FAILURE_PATTERN = /^not ok \d+ - (.+)$/gm;
const SPEC_FAILURE_PATTERN = /^✖ (.+?) \(\d+(?:\.\d+)?ms\)$/gm;
const SPEC_DETAIL_START = /^test at (.+):(\d+):(\d+)$/gm;

function collectFiles(paths) {
  const files = [];
  for (const path of paths) {
    let stat;
    try { stat = statSync(path); } catch { continue; }
    if (stat.isDirectory()) {
      for (const name of readdirSync(path)) files.push(...collectFiles([join(path, name)]));
    } else if (stat.isFile() && path.endsWith('.log')) {
      files.push(path);
    }
  }
  return files.sort();
}

function sourceLabel(source) {
  const normalized = String(source).replaceAll('\\', '/');
  const parts = normalized.split('/').filter(Boolean);
  return parts.length > 1 ? parts.slice(-2).join('/') : basename(normalized);
}

function classify(text) {
  if (/SyntaxError|ERR_INVALID_MODULE_SPECIFIER|Unexpected token/i.test(text)) return 'syntax';
  if (/ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND|Cannot find module|Cannot find package/i.test(text)) return 'module-resolution';
  if (/AssertionError|ERR_ASSERTION|assertion failed/i.test(text)) return 'assertion';
  if (/TimeoutError|timed?\s*out|test timed out/i.test(text)) return 'timeout';
  if (/ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOSPC|EACCES|EPERM|npm ERR!/i.test(text)) return 'environment-or-dependency';
  if (/PostgreSQL|database|migration|SQLSTATE|relation .* does not exist/i.test(text)) return 'database-or-migration';
  if (/\b(?:TypeError|ReferenceError|RangeError|URIError)\b/.test(text)) return 'runtime';
  return 'other';
}

function firstStackLocation(block) {
  const lines = block.split(/\r?\n/);
  for (const line of lines) {
    let match = line.match(/location:\s*['"]?((?:file:\/\/)?\/[^'"\s]+):\d+:\d+/);
    if (!match) match = line.match(/\bat\s+.*?\(?((?:file:\/\/)?\/[^()\s]+):\d+:\d+\)?/);
    if (match) return match[1].replace(/^file:\/\//, '').replaceAll('\\', '/').replace(/^.*\/candidate\//, 'candidate/');
  }
  return '';
}

function normalizeError(block) {
  const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const typed = lines.find(line => /\b(?:AssertionError|TypeError|SyntaxError|ReferenceError|RangeError|URIError)\b|\bError:/.test(line));
  const explicit = lines.find(line => /Cannot find (?:module|package)|ECONNREFUSED|ECONNRESET|ETIMEDOUT|SQLSTATE|unsupported_[a-z_]+/.test(line));
  const fallback = lines.find(line => !line.startsWith('not ok') && !line.startsWith('✖') && line !== '---' && !line.startsWith('code:') && !line.startsWith('error:'));
  return (typed || explicit || fallback || 'No detailed failure payload in reporter output').replace(/\s+/g, ' ').slice(0, 240);
}

function failureRecord(source, testName, block, location = '') {
  const category = classify(block);
  const error = normalizeError(block);
  const resolvedLocation = location || firstStackLocation(block);
  return {
    source: sourceLabel(source),
    test: testName.trim(),
    category,
    location: resolvedLocation,
    error,
    signature: [category, resolvedLocation, error].join('|')
  };
}

function parseSpecFailures(text, source) {
  const firstDetail = text.search(/^test at .+:\d+:\d+$/m);
  const summary = firstDetail >= 0 ? text.slice(0, firstDetail) : text;
  const detailText = firstDetail >= 0 ? text.slice(firstDetail) : '';
  const details = new Map();
  const starts = [...detailText.matchAll(SPEC_DETAIL_START)];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i].index;
    const end = starts[i + 1]?.index ?? detailText.length;
    const block = detailText.slice(start, end).slice(0, 12000);
    const testLine = block.match(/^✖ (.+?) \(\d+(?:\.\d+)?ms\)$/m);
    if (testLine) {
      details.set(testLine[1].trim(), {
        block,
        location: starts[i][1].replace(/^file:\/\//, '').replaceAll('\\', '/').replace(/^.*\/candidate\//, 'candidate/') + ':' + starts[i][2]
      });
    }
  }

  const failures = [];
  for (const match of summary.matchAll(SPEC_FAILURE_PATTERN)) {
    const name = match[1].trim();
    const detail = details.get(name);
    failures.push(failureRecord(source, name, detail?.block || '', detail?.location || ''));
  }
  return failures;
}

export function analyzeDiagnosticText(text, source = 'unknown.log', truncated = false) {
  const totals = { tests: null, pass: null, fail: null, skipped: null };
  for (const match of text.matchAll(SUMMARY_PATTERN)) totals[match[1]] = Number(match[2]);

  const failures = [];
  const tapMatches = [...text.matchAll(TAP_FAILURE_PATTERN)];
  for (let i = 0; i < tapMatches.length; i++) {
    const start = tapMatches[i].index;
    const end = tapMatches[i + 1]?.index ?? text.length;
    failures.push(failureRecord(source, tapMatches[i][1], text.slice(start, end).slice(0, 12000)));
  }

  if (!tapMatches.length) failures.push(...parseSpecFailures(text, source));
  return { source: sourceLabel(source), totals, failures, truncated };
}

export function buildFailureReport(results) {
  const files = results.map(result => ({
    source: result.source,
    ...result.totals,
    extractedFailures: result.failures.length,
    extractionMismatch: result.totals.fail !== null && result.totals.fail !== result.failures.length,
    extractionDelta: result.totals.fail === null ? null : result.totals.fail - result.failures.length,
    truncated: result.truncated
  }));
  const allFailures = results.flatMap(result => result.failures);
  const groups = new Map();
  for (const failure of allFailures) {
    const group = groups.get(failure.signature) || { category: failure.category, location: failure.location, error: failure.error, tests: [], sources: new Set() };
    group.tests.push(failure.test);
    group.sources.add(failure.source);
    groups.set(failure.signature, group);
  }
  const ranked = [...groups.values()].sort((a, b) => b.tests.length - a.tests.length || a.category.localeCompare(b.category));
  const lines = [
    '# CI failure analysis',
    '',
    '- Diagnostic files: **' + files.length + '**',
    '- Extracted failing tests: **' + allFailures.length + '**',
    '- Distinct failure signatures: **' + groups.size + '**',
    '',
    '## Test-file summaries',
    '',
    '| Diagnostic file | Tests | Passed | Failed | Skipped | Extracted failures | Extraction check | Input bounded |',
    '|---|---:|---:|---:|---:|---:|---|---|'
  ];
  for (const file of files) {
    const extractionCheck = file.fail === null ? 'unavailable' : file.extractionMismatch ? 'MISMATCH (' + (file.extractionDelta > 0 ? '+' : '') + file.extractionDelta + ')' : 'matched';
    lines.push('| ' + file.source + ' | ' + (file.tests ?? 'n/a') + ' | ' + (file.pass ?? 'n/a') + ' | ' + (file.fail ?? 'n/a') + ' | ' + (file.skipped ?? 'n/a') + ' | ' + file.extractedFailures + ' | ' + extractionCheck + ' | ' + (file.truncated ? 'yes' : 'no') + ' |');
  }
  const mismatches = files.filter(file => file.extractionMismatch);
  if (mismatches.length) {
    lines.push('', '## Diagnostic extraction warnings', '');
    for (const file of mismatches) {
      lines.push('- **' + file.source + '**: reporter says ' + file.fail + ' failed test(s), but the analyzer extracted ' + file.extractedFailures + '; delta ' + (file.extractionDelta > 0 ? '+' : '') + file.extractionDelta + '. Inspect the original job log; this report is incomplete.');
    }
  }
  lines.push('', '## Failure clusters', '');
  if (!ranked.length) lines.push('No TAP or spec-reporter failures were extracted from the available logs.');
  ranked.forEach((group, index) => {
    lines.push('### ' + (index + 1) + '. ' + group.category + ' — ' + group.tests.length + ' occurrence(s)');
    if (group.location) lines.push('- First failure location: ' + group.location);
    lines.push('- Error signature: ' + group.error.replaceAll(String.fromCharCode(96), "'"));
    lines.push('- Diagnostic sources: ' + [...group.sources].sort().join(', '));
    lines.push('- Tests:');
    for (const name of group.tests.slice(0, 12)) lines.push('  - ' + name);
    if (group.tests.length > 12) lines.push('  - … and ' + (group.tests.length - 12) + ' more');
    lines.push('');
  });
  lines.push(
    '## Interpretation guardrails',
    '',
    '- Clusters are evidence-based groupings, not proof of a shared root cause.',
    '- A missing diagnostic file, absent stack trace or non-TAP failure is reported as incomplete evidence; it is not treated as a passing test.',
    '- Environment, dependency and database labels are heuristic triage hints. Inspect the original job step before changing application code.',
    '- This report does not modify tests, suppress failures or change release acceptance.'
  );
  return lines.join('\n') + '\n';
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const args = process.argv.slice(2);
  const paths = args.filter(arg => !arg.startsWith('--'));
  const files = collectFiles(paths);
  if (!files.length) {
    process.stdout.write('# CI failure analysis\n\nNo diagnostic .log files were downloaded. The original CI failure remains unresolved.\n');
  } else {
    const results = files.map(file => {
      const size = statSync(file).size;
      const maxBytes = 10 * 1024 * 1024;
      if (size <= maxBytes) {
        const fd = openSync(file, 'r');
        try {
          const buffer = Buffer.alloc(size);
          readSync(fd, buffer, 0, size, 0);
          return analyzeDiagnosticText(buffer.toString('utf8'), file, false);
        } finally {
          closeSync(fd);
        }
      }

      const headBytes = 8 * 1024 * 1024;
      const tailBytes = 2 * 1024 * 1024;
      const fd = openSync(file, 'r');
      try {
        const head = Buffer.alloc(headBytes);
        const tail = Buffer.alloc(tailBytes);
        readSync(fd, head, 0, headBytes, 0);
        readSync(fd, tail, 0, tailBytes, size - tailBytes);
        const bounded = head.toString('utf8') + '\n[diagnostics middle section omitted to bound analysis]\n' + tail.toString('utf8');
        return analyzeDiagnosticText(bounded, file, true);
      } finally {
        closeSync(fd);
      }
    });
    process.stdout.write(buildFailureReport(results));
  }
}
