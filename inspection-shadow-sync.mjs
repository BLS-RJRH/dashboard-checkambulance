// Phase 0 only: pure staging manifest, no network, credentials, writes, or scheduler.
import { createHash } from 'node:crypto';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const scalar = v => v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));
export function buildSnapshot({ rows, expectedRows, complete, sourceName }) {
  if (complete !== true || !Number.isSafeInteger(expectedRows) || expectedRows < 0 ||
      !Array.isArray(rows) || rows.length !== expectedRows ||
      typeof sourceName !== 'string' || !sourceName.trim()) throw new Error('INCOMPLETE_SOURCE');
  const seen = new Set();
  const staged = rows.map(({ rowNumber, cells }) => {
    if (!Number.isSafeInteger(rowNumber) || rowNumber < 2 || seen.has(rowNumber)) throw new Error('INVALID_ORDINAL');
    if (!Array.isArray(cells) || cells.length !== 43 || Array.from(cells).some(v => !scalar(v))) throw new Error('INVALID_CELLS');
    seen.add(rowNumber);
    return { row_number: rowNumber, raw_cells: [...cells], row_sha256: hash(cells) };
  }).sort((a,b) => a.row_number-b.row_number);
  return { source_name: sourceName, expected_rows: expectedRows, content_sha256: hash(staged.map(r => [r.row_number,r.row_sha256])), rows: staged };
}
// Same fingerprint = skip unchanged snapshot. Never delete data or promote here.
export function shouldStage(snapshot, previousVerified) {
  return !previousVerified || snapshot.source_name !== previousVerified.source_name ||
    snapshot.content_sha256 !== previousVerified.content_sha256;
}
