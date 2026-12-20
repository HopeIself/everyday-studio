"use strict";

const BACKGROUND_FILES = [];
const BACKGROUND_PATHS = BACKGROUND_FILES.map((n) => n.path);
const BACKGROUND_FORMAT = "fieldwork-notes";
const BG_LIMIT = 96 * 1024;
function safeNotePath(path) {
  return (
    typeof path === "string" &&
    path.length <= 300 &&
    /\.md$/i.test(path) &&
    path.split("/").every((p) => p && p[0] !== "." && !/[\\:\x00-\x1f]/.test(p))
  );
}
function bgDefinition(path) {
  return (
    BACKGROUND_FILES.find((n) => n.path === path) ||
    (safeNotePath(path) ? { path, kind: "other", label: "自选笔记" } : null)
  );
}

function noteFacts(path, markdown) {
  const kind = bgDefinition(path)?.kind;
  if (!kind || typeof markdown !== "string") return [];
  const lines = markdown.replace(/^\uFEFF/, "").split(/\r?\n/),
    facts = [];
  let front = lines[0]?.trim() === "---",
    fence = "",
    section = "";
  for (let i = front ? 1 : 0; i < lines.length && facts.length < 28; i++) {
    let line = lines[i].trim();
    if (front) {
      if (/^(---|\.\.\.)$/.test(line)) front = false;
      continue;
    }
    const marker = line.match(/^(\x60{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1][0];
      else if (fence === marker[1][0]) fence = "";
      continue;
    }
    if (!line || fence) continue;
    if (/^#{1,6}\s/.test(line)) {
      section = line.replace(/^#+\s*/, "");
      continue;
    }
    if (kind === "time" && !/时间|精力/.test(section)) continue;
    if (kind === "progress" && /接下来更新|待填|更新模板/.test(section)) continue;
    if (
      /^(?:[-:|\s]+|<!--.*|!\[.*|%%.*)$/.test(line) ||
      /^\|?\s*(?:经历|项目)\s*\|\s*(?:做过的内容|内容)/.test(line)
    )
      continue;
    if (line.startsWith("|"))
      line = line
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(" · ");
    line = line
      .replace(/^[-*+]\s+/, "")
      .replace(/^\d+[.)、]\s*/, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, "$2")
      .replace(/[*_\x60]/g, "")
      .trim();
    if (line.length < 3 || line === "---") continue;
    const text = line.length <= 360 ? line : line.slice(0, 359) + "…";
    facts.push({ line: i + 1, text });
  }
  return facts;
}
function makeSnapshot(vault, documents) {
  const notes = documents
    .filter((d) => safeNotePath(d.path))
    .map((d) => ({ path: d.path, facts: noteFacts(d.path, d.text) }))
    .filter((n) => n.facts.length);
  if (!notes.length) throw new Error("没有找到可用的背景笔记。请选择有正文的 Markdown 文件。");
  return {
    format: BACKGROUND_FORMAT,
    version: 1,
    vault: String(vault || "个人背景").slice(0, 100),
    savedAt: Date.now(),
    notes,
  };
}
function validRef(v) {
  return (
    isObject(v) &&
    validText(v.text, 360) &&
    !!v.text.trim() &&
    Number.isInteger(v.line) &&
    v.line > 0 &&
    v.line <= 200000
  );
}
function checkedSnapshot(raw) {
  if (
    !isObject(raw) ||
    raw.format !== BACKGROUND_FORMAT ||
    raw.version !== 1 ||
    !validText(raw.vault, 100) ||
    !validTime(raw.savedAt) ||
    !Array.isArray(raw.notes) ||
    !raw.notes.length ||
    raw.notes.length > 24 ||
    new Set(raw.notes.map((n) => n?.path)).size !== raw.notes.length ||
    !raw.notes.every(
      (n) =>
        isObject(n) &&
        !!bgDefinition(n.path) &&
        Array.isArray(n.facts) &&
        n.facts.length > 0 &&
        n.facts.length <= 28 &&
        n.facts.every(validRef),
    )
  ) {
    throw new Error("请选择" + APP_NAME + "导出的个人背景快照。");
  }
  return {
    format: BACKGROUND_FORMAT,
    version: 1,
    vault: raw.vault,
    savedAt: raw.savedAt,
    notes: raw.notes.map((n) => ({
      path: n.path,
      facts: n.facts.map((f) => ({ line: f.line, text: f.text })),
    })),
  };
}
function references(snapshot) {
  return (snapshot?.notes || []).flatMap((n) =>
    n.facts.map((f) => ({ ...f, path: n.path, kind: bgDefinition(n.path).kind })),
  );
}
const portraitQuestion = (text) =>
  /你(?:对我.{0,8}了解|了解我|知道我(?:的背景|是谁|是(?:个|一个)?(?:什么样|怎样)的人))|我(?:大概|到底)?是(?:一个|个)?(?:怎样|什么样)的人|我是谁|我(?:做过|有)哪些(?:项目|经历|经验)|我的(?:个人)?(?:背景|画像)(?:是什么|有哪些|怎么样)?[？?。！!]*$|介绍一下我|你眼中的我/.test(
    text.trim(),
  ) && !/适合|该练|该学|怎么练|怎么走|怎么选|推荐/.test(text);

const TOPICS = [
  {
    pattern: /RGB[\s-]?D|深度图|点云|坐标系|位姿|标定|三维视觉|相机内参|三维重建/i,
    cases: ["offset"],
    action:
      "给案例的两条读数补上原点、单位和时刻。手头有一帧深度图时，再用同样的格式标注它，留作视觉项目的一页验证记录。",
  },
  {
    pattern: /识别|检测|YOLO|光照|成像|分类|图像/i,
    cases: ["light", "boundary"],
    action:
      "沿用你熟悉的图像任务，挑两张条件不同的样本。写下唯一打算改变的条件，以及怎样判断识别结果有改善。",
  },
  {
    pattern: /ROS\s*2|网络|嵌入式|驱动|系统集成|通信|日志|信号链|运行记录/i,
    cases: ["chain", "timeline", "review"],
    action:
      "从你接触过的系统中挑一条消息，仿照案例写出发送、接收、响应三个观测点，并标明缺哪一段记录。",
  },
  {
    pattern: /测量|重复性|仪器|测试|示波器|对照|可靠性/i,
    cases: ["repeat", "light"],
    action:
      "把一次测量分成基线和复测两栏，写明仪器或样本条件。下一次看结果时，用事先写好的标准做判断。",
  },
  {
    pattern: /作品集|复现|交接|简历|面试|作品说明|展示.*产出/i,
    cases: ["replay", "decision"],
    action:
      "挑自己做过的一个项目，用这道题的记录方式补齐起始条件、你承担的部分和可复查的结果，留下能讲给面试官的一页。",
  },
  {
    pattern: /协作|组长|用户|需求|沟通|验收/i,
    cases: ["aisle", "handover", "scope"],
    action: "从一次实际协作中挑一句容易产生歧义的需求，写成两个人都能执行的验收条件。",
  },
  {
    pattern: /成本|预算|取舍|性能|采购|吞吐/i,
    cases: ["choice", "sensor", "release"],
    action: "给眼前的方案各写一项收益和代价，再说明哪条新的观测会让你改选。",
  },
];
const weightByKind = {
  near: 13,
  progress: 11,
  long: 9,
  experience: 8,
  identity: 5,
  preference: 2,
  time: 1,
  other: 8,
};
function backgroundRanking(snapshot, question = "") {
  const facts = references(snapshot);
  if (!facts.length) return {};
  const scores = {};
  for (const topic of TOPICS) {
    const matches = facts.filter((f) => topic.pattern.test(f.text));
    const directed = topic.pattern.test(question);
    if (!matches.length && !directed) continue;
    const weights = [...new Set(matches.map((f) => f.kind))].map((k) => weightByKind[k]);
    const strength =
      Math.min(
        46,
        weights.reduce((a, b) => a + b, 0),
      ) + (directed ? 42 : 0);
    topic.cases.forEach((id, i) => {
      scores[id] = Math.max(scores[id] || 0, strength - i * 3);
    });
  }
  return scores;
}
function personalAdvice(snapshot, item, question = "", minutes = 15) {
  const facts = references(snapshot);
  if (!facts.length) return undefined;
  const topics = TOPICS.filter((t) => t.cases.includes(item.id)).sort(
    (a, b) => Number(b.pattern.test(question)) - Number(a.pattern.test(question)),
  );
  const topic = topics.find((t) => facts.some((f) => t.pattern.test(f.text)));
  const vocabulary = TOPICS.filter((t) => t.pattern.test(question));
  const score = (f) =>
    (topic?.pattern.test(f.text) ? 30 : 0) +
    vocabulary.filter((t) => t.pattern.test(f.text)).length * 18 +
    weightByKind[f.kind];
  const ranked = [...facts].sort((a, b) => score(b) - score(a));
  const first = ranked[0];
  const second =
    ranked.find(
      (f) => f.path !== first.path && f.kind === "experience" && topic?.pattern.test(f.text),
    ) ||
    ranked.find(
      (f) => f.path !== first.path && (f.kind === "preference" || topic?.pattern.test(f.text)),
    );
  const refs = [first, second].filter(Boolean).map(({ path, line, text }) => ({ path, line, text }));
  const action =
    minutes <= 7
      ? "先从案例挑一条能核对的记录，再写一句它能怎样用到你当前的项目。"
      : topic?.action ||
        "挑你背景里正在推进的一件事，把这道题的判断标准用在其中一个具体环节，写明还缺哪项证据。";
  return { refs, action };
}
function validPersonal(p) {
  return (
    isObject(p) &&
    validText(p.action, 360) &&
    Array.isArray(p.refs) &&
    p.refs.length > 0 &&
    p.refs.length <= 2 &&
    p.refs.every((r) => validRef(r) && !!bgDefinition(r.path))
  );
}
function portraitRows(snapshot) {
  const facts = references(snapshot),
    first = (kind) => facts.find((f) => f.kind === kind);
  const recent =
    facts.find((f) => f.kind === "progress" && /计划做|正在做|正在推进/.test(f.text)) || first("near");
  return [
    ["目前的你", first("identity")],
    ["做过的事", first("experience")],
    ["接下来的方向", recent || first("long")],
    ["你的决策偏好", first("preference")],
    ["你补充的背景", first("other")],
  ].filter(([, f]) => f);
}
