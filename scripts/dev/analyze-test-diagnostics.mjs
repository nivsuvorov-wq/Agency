import { openSync, readSync, closeSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const SUMMARY_PATTERN = /^# (tests|pass|fail|skipped)\s+(\d+)\s*$/gm;
const FAILURE_PATTERN = /^not ok \d+ - (.+)$/gm;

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

function classify(text) {
  if (/SyntaxError|ERR_INVALID_MODULE_SPECIFIER|Unexpected token/i.test(text)) return 'syntax';
  if (/ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND|Cannot find module|Cannot find package/i.test(text)) return 'module-resolution';
  if (/AssertionError|ERR_ASSERTION|Assertion failed|Expected .* to (?:equal|deepEqual|match)/i.test(text)) return 'assertion';
  if (/TimeoutError|timed?\s*out|test timed out/i.test(text)) return 'timeout';
  if (/ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOSPC|EACCES|EPERM|npm ERR!/i.test(text)) return 'environment-or-dependency';
  if (/PostgreSQL|database|migration|SQLSTATE|relation .* does not exist/i.test(text)) return 'database-or-migration';
  return 'other';
}

function firstStackLocation(block) {
  const lines = block.split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/\bat\s+(?:.+?\s+\()?((?:\/|[A-Za-z]:\\)[^()\s]+):\d+:\d+\)?/);
    if (match) return match[1].replaceAll('\\', '/').replace(/^.*\/candidate\//, 'candidate/');
  }
  return '';
}

function normalizeError(block) {
  const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const preferred = lines.find(line => /(?:AssertionError|SyntaxError|Error:|ERR_[A-Z_]+|Cannot find module)/.test(line));
  return (preferred || lines.find(line => !line.startsWith('not ok')) || 'Failure without an extracted error').replace(/\s+/g, ' ').slice(0, 240);
}

export function analyzeDiagnosticText(text, source = 'unknown.log', truncated = false) {
  const totals = { tests: null, pass: null, fail: null, skipped: null };
  for (const match of text.matchAll(SUMMARY_PATTERN)) totals[match[1]] = Number(match[2]);

  const failures = [];
  const matches = [...text.matchAll(FAILURE_PATTERN)];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = matches[i + 1]?.index ?? text.length;
    const block = text.slice(start, end).slice(0, 12000);
    const category = classify(block);
    const location = firstStackLocation(block);
    const error = normalizeError(block);
    failures.push({
      source: basename(source),
      test: matches[i][1].trim(),
      category,
      location,
      error,
      signature: [category, location, error.replace(/:\s*line \d+/i, '')].join('|')
    });
  }

  return { source: basename(source), totals, failures, truncated };
}

export function buildFailureReport(results) {
  const files = results.map(result => ({
    source: result.source,
    ...result.totals,
    extractedFailures: result.failures.length,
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
    '| Diagnostic file | Tests | Passed | Failed | Skipped | Extracted failures | Input bounded |',
    '|---|---:|---:|---:|---:|---:|---|'
  ];
  for (const file of files) {
    lines.push('| ' + file.source + ' | ' + (file.tests ?? 'n/a') + ' | ' + (file.pass ?? 'n/a') + ' | ' + (file.fail ?? 'n/a') + ' | ' + (file.skipped ?? 'n/a') + ' | ' + file.extractedFailures + ' | ' + (file.truncated ? 'yes' : 'no') + ' |');
  }
  lines.push('', '## Failure clusters', '');
  if (!ranked.length) lines.push('No TAP not-ok failures were extracted from the available logs.');
  ranked.forEach((group, index) => {
    lines.push('### ' + (index + 1) + '. ' + group.category + ' — ' + group.tests.length + ' occurrence(s)');
    if (group.location) lines.push('- First stack location: ' + group.location);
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
