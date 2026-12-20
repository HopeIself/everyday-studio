/* A field-level operation journal lets two offline devices keep independent edits. */
(() => {
  "use strict";
  const names = {
    idea: ["title", "category", "notes", "photo", "deleted"],
    episode: [
      "title",
      "category",
      "question",
      "audience",
      "scene",
      "script",
      "sources",
      "intro",
      "cover",
      "url",
      "review",
      "improve",
      "due",
      "stage",
      "idea",
      "published",
      "deleted",
    ],
    shot: ["episode", "title", "done", "photo", "deleted"],
    profile: ["name", "purpose", "style", "boundary", "platform"],
  };
  const ops = new Map();
  const buckets = new Map();
  let db,
    clock = 0;
  const id = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
          v.toString(16).padStart(2, "0"),
        ).join("");
  function valid(op) {
    if (
      !op ||
      !Object.hasOwn(names, op.kind) ||
      typeof op.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,90}$/.test(op.id) ||
      typeof op.entity !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(op.entity) ||
      !Number.isSafeInteger(op.seq) ||
      op.seq < 1 ||
      op.seq > 1e12 ||
      !Number.isSafeInteger(op.time) ||
      op.time < 1 ||
      op.time > 1e14 ||
      !op.fields ||
      typeof op.fields !== "object" ||
      Array.isArray(op.fields)
    )
      return false;
    const keys = Object.keys(op.fields);
    return (
      keys.length > 0 &&
      keys.every(
        (k) =>
          names[op.kind].includes(k) &&
          typeof op.fields[k] === "string" &&
          op.fields[k].length <= (k === "photo" ? 350000 : 100000) &&
          (k !== "photo" ||
            !op.fields[k] ||
            /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(op.fields[k])),
      )
    );
  }
  function apply(op) {
    if (ops.has(op.id)) return;
    ops.set(op.id, op);
    clock = Math.max(clock, op.seq);
    const key = op.kind + "/" + op.entity;
    let row = buckets.get(key);
    if (!row) {
      row = { id: op.entity, kind: op.kind, modified: 0, cells: new Map() };
      buckets.set(key, row);
    }
    row.modified = Math.max(row.modified, op.time);
    for (const [field, value] of Object.entries(op.fields)) {
      const prev = row.cells.get(field);
      if (!prev || op.seq > prev.seq || (op.seq === prev.seq && op.id > prev.id)) {
        row.cells.set(field, { value, seq: op.seq, id: op.id });
      }
    }
  }
  function materialize(row) {
    if (!row) return null;
    const item = { id: row.id, kind: row.kind, modified: row.modified };
    row.cells.forEach((v, k) => {
      item[k] = v.value;
    });
    return item;
  }
  function transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("ops", mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("本机存储写入失败"));
      action(tx.objectStore("ops"), (value) => {
        result = value;
      });
    });
  }
  async function open() {
    db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("framejournal-studio", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("ops", { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("本机存储不可用"));
    });
    await reload();
  }
  async function reload() {
    const all = await transaction("readonly", (s, done) => {
      const r = s.getAll();
      r.onsuccess = () => done(r.result);
    });
    all.forEach(apply);
  }
  async function importOps(batch) {
    if (!Array.isArray(batch) || batch.length > 150000 || !batch.every(valid))
      throw Error("文件格式不兼容或数据不完整");
    const fresh = batch.filter((op) => !ops.has(op.id));
    if (fresh.length) {
      await transaction("readwrite", (s) => fresh.forEach((op) => s.put(op)));
      fresh.forEach(apply);
    }
    return fresh.length;
  }
  async function write(kind, entity, fields) {
    // Remove untouched form fields so simultaneous edits to different fields survive a merge.
    const current = materialize(buckets.get(kind + "/" + entity)) || {};
    const diff = Object.fromEntries(
      Object.entries(fields)
        .filter(([k, v]) => String(v) !== (current[k] ?? ""))
        .map(([k, v]) => [k, String(v)]),
    );
    if (!Object.keys(diff).length) return;
    const op = {
      id: id(),
      seq: ++clock,
      time: Date.now(),
      kind,
      entity,
      fields: diff,
    };
    await importOps([op]);
  }
  function list(kind) {
    return [...buckets.values()]
      .filter((r) => r.kind === kind)
      .map(materialize)
      .filter((r) => r.deleted !== "1")
      .sort((a, b) => b.modified - a.modified || a.id.localeCompare(b.id));
  }
  function find(kind, entity) {
    return materialize(buckets.get(kind + "/" + entity));
  }
  function history(kind, entity, field) {
    return [...ops.values()]
      .filter((o) => o.kind === kind && o.entity === entity && Object.hasOwn(o.fields, field))
      .sort((a, b) => b.seq - a.seq || b.id.localeCompare(a.id));
  }
  const backup = () => ({ format: "framejournal/1", ops: [...ops.values()] });
  window.Studio = {
    open,
    reload,
    write,
    importOps,
    list,
    find,
    history,
    backup,
    id,
  };
})();
