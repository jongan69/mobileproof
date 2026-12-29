import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectAuditResult } from './audit-report.mjs';

const counts = { info: 0, low: 0, moderate: 0, high: 0, critical: 0 };
const clean = { metadata: { vulnerabilities: counts }, advisories: {} };
const run = (report, status = 0, extras = {}) => inspectAuditResult({ status, signal: null, stdout: JSON.stringify(report), ...extras }, 'Production');

test('zero exit with complete clean native report is accepted', () => {
  const result = run(clean);
  assert.deepEqual(result.failures, []);
  assert.match(result.lines.join('\n'), /critical=0/);
});
test('nonzero exit, spawn failure and signal cannot masquerade as clean', () => {
  assert.ok(run(clean, 1).failures.length);
  assert.ok(run(clean, null, { error: new Error('private diagnostic'), signal: 'SIGTERM' }).failures.length);
  assert.ok(run(clean, 0, { error: new Error('timeout') }).failures.length);
});
test('missing, empty, malformed, partial and non-numeric reports are rejected', () => {
  for (const report of [{}, null, [], { advisories: {}, metadata: {} }, { advisories: {}, metadata: { vulnerabilities: { ...counts, high: '0' } } }, { advisories: [], metadata: { vulnerabilities: counts } }]) assert.ok(run(report).failures.length);
  for (const stdout of ['', 'not JSON', undefined]) assert.ok(run(clean, 0, { stdout }).failures.length);
});
test('valid vulnerability report prints safe severity and advisory metadata even on nonzero exit', () => {
  const report = { metadata: { vulnerabilities: { ...counts, high: 1, total: 1 } }, advisories: { 1: { github_advisory_id: 'GHSA-1111-2222-3333', module_name: 'fast-uri', severity: 'high' } } };
  const result = run(report, 1);
  assert.ok(result.failures.length >= 2);
  assert.match(result.lines.join('\n'), /high=1/);
  assert.match(result.lines.join('\n'), /GHSA-1111-2222-3333: fast-uri \(high\)/);
  assert.ok(run(report, 0).failures.length);
});
test('zero counts with advisory, inconsistent counts or malformed advisory all fail closed', () => {
  assert.ok(run({ ...clean, advisories: { a: { id: 1, module_name: 'x', severity: 'low' } } }).failures.length);
  assert.ok(run({ ...clean, metadata: { vulnerabilities: { ...counts, total: 1 } } }).failures.length);
  assert.ok(run({ ...clean, advisories: { a: { module_name: 'x', severity: 'unknown' } } }).failures.length);
});

// Exercise the real executable entry point with a local fake pnpm, never the registry.
// Windows .cmd shims are covered by the separate pure result fixtures; native Windows
// CI can run the actual audit with the installed package manager.
test('real gate exit code rejects nonzero and malformed subprocess responses', { skip: process.platform === 'win32' }, async () => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join, dirname, delimiter } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const dir = await mkdtemp(join(tmpdir(), 'mobileproof-audit-fixture-'));
  try {
    const gate = join(dirname(fileURLToPath(import.meta.url)), 'check-audit.mjs');
    const shim = join(dir, 'pnpm');
    const exec = () => spawnSync(process.execPath, [gate], { encoding: 'utf8', env: { ...process.env, PATH: `${dir}${delimiter}${dirname(process.execPath)}${delimiter}/usr/bin${delimiter}/bin` }, timeout: 10_000 });
    await writeFile(shim, `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(JSON.stringify(clean))});\n`, { mode: 0o700 });
    assert.equal(exec().status, 0);
    await writeFile(shim, `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(JSON.stringify(clean))});process.exitCode=1;\n`, { mode: 0o700 });
    const failed = exec();
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /command did not exit successfully/);
    await writeFile(shim, '#!/usr/bin/env node\nprocess.stdout.write("invalid report");\n', { mode: 0o700 });
    const malformed = exec();
    assert.equal(malformed.status, 1);
    assert.match(malformed.stderr, /invalid JSON/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
