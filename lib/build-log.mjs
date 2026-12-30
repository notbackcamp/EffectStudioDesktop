// Small, session-local build journal. No raw command lines, environment or credentials.
export const BUILD_LOG_LIMIT = 128;
function safeDetail(value) {
  return String(value ?? '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\b(?:[a-z]:[\\/]|\\\\)[^,;'"<>]+/gi, '[local path]')
    .replace(/(?:\/(?:home|Users|tmp|var)\/)[^,;'"<>]+/g, '[local path]')
    .replace(/\b(Bearer\s+|(?:api[_-]?key|token|password|secret)\s*[:=]\s*)[^\s,;]+/gi, '$1[redacted]')
    .slice(0, 360);
}
export function appendBuildLog(job, entry) {
  const previous = job.logs ?? [];
  if (previous.length && previous.at(-1).seq >= entry.seq) return;
  job.logs = [...previous, entry].slice(-BUILD_LOG_LIMIT);
}
export function recordBuildLog(job, code, detail = '', level = 'info', now = Date.now()) {
  if (!job) return;
  const entry = {
    seq: (job.logs?.at(-1)?.seq ?? 0) + 1,
    at: now,
    elapsedMs: Math.max(0, now - (job.created ?? now)),
    code,
    detail: safeDetail(detail),
    level
  };
  appendBuildLog(job, entry);
  return entry;
}
export function recordBuildWarnings(job) {
  if(job.stockProjectiles?.length)recordBuildLog(job,'stock-projectiles',job.stockProjectiles.length);
  if(job.animationFallbacks?.length)recordBuildLog(job,'stock-animations',job.animationFallbacks.length);
  const warnings = [...new Set([...(job.unsupportedNative ?? []), ...(job.warnings ?? [])])];
  for (const warning of warnings.slice(0, 16)) recordBuildLog(job, 'warning', warning, 'warn');
  if (warnings.length > 16) recordBuildLog(job, 'warning', '+' + (warnings.length - 16), 'warn');
}
