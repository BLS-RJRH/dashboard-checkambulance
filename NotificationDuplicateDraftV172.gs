// REVIEW ONLY — not the deployed "เช็ครถ" Apps Script.
// Input must be an actual Date returned by getValues()/new Date().
function dutyDayForDuplicateV172(value) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new Error('Invalid inspection timestamp; verify source before accepting submission');
  }
  // Bangkok UTC+07:00 and the 07:00 cutoff cancel, so UTC date = Bangkok duty day.
  return value.toISOString().slice(0, 10);
}
