// Nur feste Phasen und Zähler vom verbundenen Browser; keine Namen, Pfade oder Demo-Daten.
export const STATS_PROGRESS_CAPABILITY = 'stats-progress-v1';
export const STATS_PHASES = ['checking','downloading','analyzing','saving','done','error'];
export function createStatsProgress(now = Date.now) {
  const sessions = new Map();
  return {
    update(owner, input) {
      if (!/^[a-zA-Z0-9-]{1,64}$/.test(input?.id || '') || !STATS_PHASES.includes(input.phase)) throw new Error('Ungültiger Stats-Fortschritt.');
      const total = input.total, completed = input.completed;
      if (!Number.isInteger(total) || total < 0 || total > 50 || !Number.isInteger(completed) || completed < 0 || completed > total) throw new Error('Ungültige Stats-Zähler.');
      const percent = input.percent == null ? null : input.percent;
      if (percent !== null && (!Number.isFinite(percent) || percent < 0 || percent > 100)) throw new Error('Ungültiger Fortschritt.');
      sessions.set(owner, {id: input.id, phase: input.phase, total, completed, percent, at: now()});
    },
    state() {
      for (const [owner, s] of sessions) if (now() - s.at > 30 * 60_000) sessions.delete(owner);
      return [...sessions.values()].map(s => ({...s, paused: !['done','error'].includes(s.phase) && now() - s.at > 30_000}));
    },
  };
}
