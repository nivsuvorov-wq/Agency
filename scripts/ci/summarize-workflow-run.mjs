const ACTIVE_STATUSES = new Set(['queued', 'in_progress', 'pending', 'waiting', 'requested']);
const KNOWN_STATUSES = new Set([...ACTIVE_STATUSES, 'completed']);
const KNOWN_CONCLUSIONS = new Set(['success', 'failure', 'cancelled', 'skipped', 'timed_out', 'action_required', 'neutral', 'stale', 'startup_failure']);
const FAILURE_CONCLUSIONS = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure', 'stale']);

function cleanText(value) {
  return typeof value === 'string' ? value : null;
}

export function summarizeWorkflowRun(run) {
  if (!run || typeof run !== 'object' || Array.isArray(run)) {
    throw new TypeError('workflow run must be an object');
  }
  if (!Array.isArray(run.jobs)) {
    throw new TypeError('workflow run jobs must be an array');
  }

  const jobs = run.jobs.map((job, index) => {
    if (!job || typeof job !== 'object' || Array.isArray(job)) {
      throw new TypeError('workflow job at index ' + index + ' must be an object');
    }
    const status = cleanText(job.status) || 'unknown';
    const conclusion = cleanText(job.conclusion);
    const steps = Array.isArray(job.steps) ? job.steps : [];
    const failedSteps = steps
      .filter(step => step && FAILURE_CONCLUSIONS.has(step.conclusion))
      .map(step => cleanText(step.name) || 'unnamed step');
    const active = ACTIVE_STATUSES.has(status) || !KNOWN_STATUSES.has(status) || (status === 'completed' && !KNOWN_CONCLUSIONS.has(conclusion));
    const failed = status === 'completed' && (FAILURE_CONCLUSIONS.has(conclusion) || failedSteps.length > 0);
    return {
      name: cleanText(job.name) || 'unnamed job',
      status,
      conclusion,
      active,
      failed,
      failedSteps
    };
  });

  const failedJobs = jobs.filter(job => job.failed);
  const unfinishedJobs = jobs.filter(job => job.active);
  const skippedJobs = jobs.filter(job => !job.active && job.conclusion === 'skipped');
  const successfulJobs = jobs.filter(job => !job.active && job.conclusion === 'success');
  const neutralJobs = jobs.filter(job => !job.active && job.conclusion === 'neutral');
  return {
    schemaVersion: 1,
    run: {
      id: run.databaseId ?? run.id ?? null,
      name: cleanText(run.name),
      status: cleanText(run.status),
      conclusion: cleanText(run.conclusion),
      headSha: cleanText(run.headSha)
    },
    counts: {
      total: jobs.length,
      successful: successfulJobs.length,
      skipped: skippedJobs.length,
      neutral: neutralJobs.length,
      failed: failedJobs.length,
      unfinished: unfinishedJobs.length
    },
    failedJobs,
    unfinishedJobs
  };
}

async function main() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  let run;
  try {
    run = JSON.parse(input);
  } catch {
    throw new Error('stdin must contain valid JSON from gh run view --json');
  }
  process.stdout.write(JSON.stringify(summarizeWorkflowRun(run), null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  main().catch(error => {
    process.stderr.write('summarize-workflow-run: ' + error.message + '\n');
    process.exitCode = 2;
  });
}
