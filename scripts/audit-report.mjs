const severities = ['info', 'low', 'moderate', 'high', 'critical'];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function safeLabel(value) {
  return typeof value === 'string' && /^[A-Za-z0-9@._/-]{1,150}$/.test(value) ? value : 'unknown';
}

/** Verify subprocess and native pnpm audit report without echoing raw registry responses. */
export function inspectAuditResult(result, scope) {
  const failures = [];
  const lines = [];
  if (result.error || result.signal || result.status !== 0) {
    failures.push(`${scope} dependency audit command did not exit successfully.`);
  }
  let report;
  try { report = JSON.parse(result.stdout); }
  catch { failures.push(`${scope} dependency audit returned invalid JSON.`); return { failures, lines }; }
  const counts = report?.metadata?.vulnerabilities;
  const advisories = report?.advisories;
  if (!isRecord(report) || !isRecord(counts) || !isRecord(advisories) ||
      !severities.every(key => Number.isSafeInteger(counts[key]) && counts[key] >= 0)) {
    failures.push(`${scope} dependency audit report is missing valid severity or advisory data.`);
    return { failures, lines };
  }
  const total = severities.reduce((sum, key) => sum + counts[key], 0);
  if (!Number.isSafeInteger(total) || ('total' in counts && counts.total !== total)) {
    failures.push(`${scope} dependency audit report has inconsistent severity counts.`);
  }
  lines.push(`${scope} dependency audit: ${severities.map(key => `${key}=${counts[key]}`).join(', ')}.`);
  const entries = Object.values(advisories);
  for (const advisory of entries) {
    if (!isRecord(advisory) || typeof advisory.module_name !== 'string' || !severities.includes(advisory.severity)) {
      failures.push(`${scope} dependency audit has malformed advisory data.`);
      continue;
    }
    lines.push(`${safeLabel(advisory.github_advisory_id ?? String(advisory.id ?? 'unknown'))}: ${safeLabel(advisory.module_name)} (${advisory.severity})`);
  }
  if (total > 0 || entries.length > 0) failures.push(`${scope} dependency audit contains vulnerabilities.`);
  return { failures, lines };
}
