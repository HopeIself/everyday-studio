(function () {
  "use strict";
  const key = "fourSeasonsGarden.progress.v1";
  const retainedPrefix = key + ".retained.";
  const blank = () => ({ version: 1, stars: 0, history: [], mistakes: {} });
  const subjects = new Set(["math", "english", "chinese", "sport", "review", "treasure"]);
  const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  function parse(raw) {
    const value = JSON.parse(raw);
    if (
      !object(value) ||
      value.version !== 1 ||
      !Number.isSafeInteger(value.stars) ||
      value.stars < 0 ||
      !Array.isArray(value.history) ||
      !object(value.mistakes)
    ) {
      throw Error("档案格式或版本无法识别。");
    }
    for (const entry of value.history) {
      if (
        !object(entry) ||
        !subjects.has(entry.subject) ||
        typeof entry.day !== "string" ||
        !Array.isArray(entry.answers) ||
        !Array.isArray(entry.ids) ||
        !entry.answers.every((answer) => object(answer) && typeof answer.id === "string")
      ) {
        throw Error("历史记录内容不完整。");
      }
    }
    return value;
  }
  let original,
    writable = false;
  function load() {
    try {
      original = localStorage.getItem(key);
      const progress = original === null ? blank() : parse(original);
      writable = true;
      return progress;
    } catch {
      writable = false;
      return blank();
    }
  }
  function save(progress) {
    if (!writable) return false;
    const current = localStorage.getItem(key);
    if (current !== original) {
      writable = false;
      return false;
    }
    const next = JSON.stringify(progress);
    localStorage.setItem(key, next);
    original = next;
    return true;
  }
  function replace(raw, expected) {
    const value = parse(raw);
    const current = localStorage.getItem(key);
    if (current !== expected) throw Error("原档案在确认期间发生变化，请重新打开管理窗口。");
    if (current !== null && current !== raw) {
      const archive = retainedPrefix + Date.now() + "." + Math.random().toString(36).slice(2);
      localStorage.setItem(archive, current);
    }
    localStorage.setItem(key, raw);
    original = raw;
    writable = true;
    return value;
  }
  function archives() {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(retainedPrefix))
      .sort()
      .reverse();
  }
  window.GardenProgress = {
    blank,
    parse,
    load,
    save,
    replace,
    writable: () => writable,
    current: () => localStorage.getItem(key),
    archives,
    archived: (k) => (k.startsWith(retainedPrefix) ? localStorage.getItem(k) : null),
  };
})();
