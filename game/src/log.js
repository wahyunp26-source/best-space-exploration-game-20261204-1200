// Astral Chart — the discovery log. Every scan, docking and warning is written
// here with a mission timestamp, and the newest entries are what the right-hand
// panel shows.

export function createLog() {
  return { entries: [], maxKept: 40 };
}

export function formatMissionTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `T+${mm}:${ss}`;
}

export function addLogEntry(log, missionTime, title, body, kind) {
  log.entries.push({
    time: formatMissionTime(missionTime),
    title,
    body: body || '',
    kind: kind || 'info',
  });
  if (log.entries.length > log.maxKept) {
    log.entries.splice(0, log.entries.length - log.maxKept);
  }
  return log.entries[log.entries.length - 1];
}

export function recentEntries(log, count) {
  return log.entries.slice(-count).reverse();
}
