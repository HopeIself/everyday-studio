import type { ShaftGame } from '../assets/scripts/core/ShaftGame';

export type Checkpoint = { seed: number; station: number; depth: number };
type Score = { fastest: number; combo: number };
type Progress = {
  version: 1; started: boolean; bestDepth: number; bestCombo: number; testimony: boolean;
  stop: Checkpoint | null; scores: Record<string, Score>;
  sound: boolean; reducedMotion: boolean; mirrored: boolean;
};
const KEY = 'deep-shaft:side:1';
const natural = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0;
function read(): Progress {
  const data: Progress = { version: 1, started: false, bestDepth: 0, bestCombo: 0, testimony: false,
    stop: null, scores: {}, sound: true, mirrored: false, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved || saved.version !== 1) return data;
    for (const prop of ['started', 'testimony', 'sound', 'mirrored', 'reducedMotion'] as const) {
      if (typeof saved[prop] === 'boolean') data[prop] = saved[prop];
    }
    data.bestDepth = natural(saved.bestDepth);
    data.bestCombo = natural(saved.bestCombo);
    const stop = saved.stop;
    if (stop && Number.isSafeInteger(stop.seed) && Number.isSafeInteger(stop.station) && stop.station > 0 && natural(stop.depth)) {
      data.stop = { seed: stop.seed, station: stop.station, depth: stop.depth };
    }
    for (const [key, score] of Object.entries(saved.scores || {})) {
      if (/^\d+\/\d+$/.test(key) && score && typeof score === 'object') {
        const row = score as Score;
        data.scores[key] = { fastest: natural(row.fastest), combo: natural(row.combo) };
      }
    }
  } catch { /* A fresh session also works when the browser restricts storage. */ }
  return data;
}

export const progress = read();
export let storageAvailable = true;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); storageAvailable = true; }
  catch { storageAvailable = false; }
}
export function scoreFor(run: ShaftGame): Score | undefined { return progress.scores[run.seed + '/' + run.station]; }
export function settle(run: ShaftGame, base: number, practice: boolean) {
  const won = run.status === 'won';
  const key = run.seed + '/' + run.station;
  const prior = scoreFor(run);
  progress.scores[key] = {
    fastest: won ? Math.min(prior?.fastest || Infinity, run.elapsed) : prior?.fastest || 0,
    combo: Math.max(run.maxCombo, prior?.combo || 0)
  };
  progress.bestCombo = Math.max(progress.bestCombo, run.maxCombo);
  if (won && run.testimony) progress.testimony = true;
  if (!practice) {
    const depth = base + Math.floor(run.depth);
    progress.bestDepth = Math.max(progress.bestDepth, depth);
    progress.stop = won ? { seed: run.seed, station: run.station, depth } : null;
  }
  save();
}
