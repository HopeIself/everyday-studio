const DAY = 86400000;
export const gradeNames = ["已学待评", "忘记", "模糊", "认识"];
export const grades = { forgot: 1, hard: 2, good: 3 };
export const localDay = (stamp = Date.now()) =>
  new Date(stamp - new Date(stamp).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const dayNumber = (day) => Date.parse(day + "T00:00:00Z") / DAY;
export const isoDay = (number) => new Date(number * DAY).toISOString().slice(0, 10);
export const retention = (s, days) => (1 + ((19 / 81) * Math.max(0, days)) / s) ** -0.5;

// The same FSRS-5 long-term defaults, so a disconnected device can schedule immediately.
const w = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395,
  0.11, 0.29605, 2.2698, 0.2315,
];
const initialDifficulty = (grade) => w[4] + 1 - Math.exp(w[5] * (grade - 1));
const sixPlaces = (n) => Math.round(n * 1e6) / 1e6;
function advance(s, d, days, grade) {
  if (s == null) return [w[grade - 1], initialDifficulty(grade)];
  const r = retention(s, days);
  let next;
  if (grade === 1) {
    next = Math.min(s, w[11] * d ** -w[12] * ((s + 1) ** w[13] - 1) * Math.exp(w[14] * (1 - r)));
  } else {
    const growth = Math.exp(w[8]) * (11 - d) * s ** -w[9] * Math.expm1(w[10] * (1 - r));
    next = s * (1 + growth * (grade === 2 ? w[15] : 1));
  }
  const shifted = d - (w[6] * (grade - 3) * (10 - d)) / 9;
  return [
    Math.max(0.01, Math.min(36500, next)),
    Math.max(1, Math.min(10, w[7] * initialDifficulty(4) + (1 - w[7]) * shifted)),
  ];
}
export function addRating(state, day, grade, at, blind = false, attempt = "") {
  const entries = new Map((state?.history || []).map((e) => [e.day, { ...e }]));
  const item = entries.get(day) || { day, grade: 0, count: 0, last: 0, at: 0 };
  if (grade) {
    if (item.count === 1 && !item.first) {
      item.first = item.last;
      item.firstAt = item.at;
    }
    const firstTie = attempt && item.firstId ? attempt < item.firstId : grade < item.first;
    if (!item.count || (item.first && (at < item.firstAt || (at === item.firstAt && firstTie)))) {
      item.first = grade;
      item.firstAt = at;
      if (attempt) item.firstId = attempt;
      else delete item.firstId;
      if (blind) item.firstBlind = true;
      else delete item.firstBlind;
    } else if (!item.firstId && at === item.firstAt && grade === item.first && !blind)
      delete item.firstBlind;
    item.grade = item.first || item.grade || grade;
    item.count++;
    const lastTie = attempt && item.lastId ? attempt > item.lastId : grade <= item.last;
    if (!item.last || at > item.at || (at === item.at && lastTie)) {
      item.last = grade;
      item.at = at;
      if (attempt) item.lastId = attempt;
      else delete item.lastId;
    }
  }
  entries.set(day, item);
  return scheduleDays(entries.values());
}
export function amendRating(state, target, grade) {
  if (!state?.history) return state;
  let changed = false;
  const adjusted = state.history.map((entry) => {
    const item = { ...entry };
    for (const key of ["first", "last"]) {
      if (item[key + "Id"] === target && item[key] !== grade) {
        item[key] = grade;
        changed = true;
      }
    }
    return item;
  });
  return changed ? scheduleDays(adjusted) : state;
}
export function scheduleDays(entries) {
  const history = Array.from(entries, (e) => ({ ...e })).sort((a, b) => a.day.localeCompare(b.day));
  let stability = null,
    difficulty = null,
    lastRated = null;
  for (const entry of history) {
    entry.grade = entry.first || (entry.count === 1 ? entry.last : entry.grade);
    if (entry.grade) {
      const days = lastRated ? dayNumber(entry.day) - dayNumber(lastRated) : 0;
      [stability, difficulty] = advance(stability, difficulty, days, entry.grade);
      lastRated = entry.day;
    }
    entry.s = entry.grade ? sixPlaces(stability) : null;
  }
  const due = isoDay(
    dayNumber(lastRated || history.at(-1).day) + Math.max(1, Math.round(stability || 1)),
  );
  return {
    firstDaily: true,
    history,
    due,
    lastRated,
    stability: stability == null ? null : sixPlaces(stability),
    difficulty: difficulty == null ? null : sixPlaces(difficulty),
  };
}
