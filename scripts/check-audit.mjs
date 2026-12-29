import { spawnSync } from 'node:child_process';
import { inspectAuditResult } from './audit-report.mjs';

const scopes = [['Production', ['audit', '--prod', '--json']], ['Full', ['audit', '--json']]];
let failed = false;
for (const [scope, args] of scopes) {
  const options = { encoding: 'utf8', timeout: 120_000, maxBuffer: 8 * 1024 * 1024 };
  // Windows package-manager shims are .cmd files. All command words are fixed above.
  const result = process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/s', '/c', ['pnpm', ...args].join(' ')], options)
    : spawnSync('pnpm', args, options);
  const { failures, lines } = inspectAuditResult(result, scope);
  for (const line of lines) console.log(line);
  for (const failure of failures) console.error(failure);
  failed ||= failures.length > 0;
}
if (failed) process.exitCode = 1;
else console.log('Production and full dependency audits clean.');
