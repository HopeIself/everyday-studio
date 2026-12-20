"use strict";

const STORAGE_KEY = "fieldwork.trainer.v1";
const FORMAT = "fieldwork-trainer";
const CASE_BY_ID = Object.fromEntries(CASES.map((item) => [item.id, item]));
const SKILL_BY_ID = Object.fromEntries(SKILLS.map((item) => [item.id, item]));
const INTENTS = {
  start: { label: "起步探索", lead: "先用一个小案例找出自己能独立作出的判断。" },
  route: { label: "方向选择", lead: "先做一项能留下证据的短练习，再用作品选择要深入的方向。" },
  kit: { label: "设备条件", lead: "先用应用里的案例练观察与判断，手边的条件已经足够开始。" },
  time: { label: "碎片时间", lead: "把问题缩成一个观察和一个判断，这次就能留下进展。" },
  doubt: { label: "能力积累", lead: "把注意力放在你能亲自核实、并愿意对结果负责的一个判断上。" },
  stuck: {
    label: "排查卡点",
    lead: "先定位证据在哪里中断，然后挑一次能区分两种原因的检查。",
    skills: ["diagnose", "observe"],
  },
  test: {
    label: "设计实验",
    lead: "先确定一对可比较的条件，把判断标准写在看结果之前。",
    skills: ["test"],
  },
  choice: {
    label: "方案决策",
    lead: "先把现场约束写成可比较的指标，再决定愿意承担哪项代价。",
    skills: ["trade"],
  },
  team: {
    label: "需求协作",
    lead: "先和实际使用者对齐一个具体事件，再约定怎样算完成。",
    skills: ["team"],
  },
  proof: {
    label: "项目作品",
    lead: "做一份别人能复查的项目证据，写清你看见了什么、作了哪项判断。",
    skills: ["explain"],
  },
  clarify: {
    label: "厘清问题",
    lead: "你的问题还可以再缩小一点。先挑最接近的方向，或从下面的案例整理一个可观察的现象。",
  },
};
const DEFAULT_PROFILE = Object.freeze({ gear: "desk", minutes: 15, track: "explore", updatedAt: 0 });
const blank = () => ({
  format: FORMAT,
  version: 1,
  profile: { ...DEFAULT_PROFILE },
  logs: [],
  questions: [],
  drafts: {},
});
const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const has = (obj, key) => typeof key === "string" && Object.hasOwn(obj, key);
const validTime = (value) => Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000;
const validId = (value) => typeof value === "string" && /^[a-zA-Z0-9_-]{8,90}$/.test(value);
const validMinutes = (value) => Number.isInteger(value) && value >= 1 && value <= 45;
const validText = (value, max) => typeof value === "string" && value.length <= max;
const uuid = () =>
  globalThis.crypto?.randomUUID?.() ||
  "fw-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const byNewest = (a, b) => b.at - a.at || b.updatedAt - a.updatedAt || a.id.localeCompare(b.id);
function goodProfile(p) {
  return (
    isObject(p) &&
    has(EQUIPMENT, p.gear) &&
    has(TRACKS, p.track) &&
    validMinutes(p.minutes) &&
    (p.updatedAt === 0 || validTime(p.updatedAt))
  );
}
function goodEvidence(v) {
  return (
    isObject(v) &&
    has(CASE_BY_ID, v.caseId) &&
    has(EQUIPMENT, v.gear) &&
    validMinutes(v.minutes) &&
    ["observation", "decision", "next"].every((k) => validText(v[k], 2400)) &&
    (v.result === "" || has(RESULTS, v.result)) &&
    validTime(v.updatedAt)
  );
}
function goodLog(v) {
  return (
    goodEvidence(v) &&
    validId(v.id) &&
    validTime(v.at) &&
    has(RESULTS, v.result) &&
    !!v.observation.trim() &&
    !!v.decision.trim()
  );
}
function goodQuestion(v) {
  return (
    isObject(v) &&
    validId(v.id) &&
    validTime(v.at) &&
    validTime(v.updatedAt) &&
    validText(v.text, 360) &&
    !!v.text.trim() &&
    has(CASE_BY_ID, v.caseId) &&
    has(EQUIPMENT, v.gear) &&
    has(TRACKS, v.track) &&
    validMinutes(v.minutes) &&
    has(INTENTS, v.intent) &&
    (v.basis === undefined || validText(v.basis, 520)) &&
    (v.personal === undefined || validPersonal(v.personal))
  );
}
function validate(raw) {
  if (
    !isObject(raw) ||
    raw.format !== FORMAT ||
    raw.version !== 1 ||
    !goodProfile(raw.profile) ||
    !Array.isArray(raw.logs) ||
    !Array.isArray(raw.questions) ||
    !isObject(raw.drafts) ||
    !raw.logs.every(goodLog) ||
    !raw.questions.every(goodQuestion) ||
    !Object.entries(raw.drafts).every(
      ([k, v]) => has(CASE_BY_ID, k) && goodEvidence(v) && v.caseId === k,
    )
  ) {
    throw new Error("文件内容不完整或版本不兼容，请选择" + APP_NAME + "导出的 JSON 备份。");
  }
  return {
    format: FORMAT,
    version: 1,
    profile: { ...raw.profile },
    logs: [...raw.logs].sort(byNewest),
    questions: [...raw.questions].sort(byNewest),
    drafts: { ...raw.drafts },
  };
}
function mergeItems(left, right) {
  const all = new Map(left.map((item) => [item.id, item]));
  for (const item of right) {
    const old = all.get(item.id);
    if (!old || item.updatedAt > old.updatedAt) all.set(item.id, item);
  }
  return [...all.values()].sort(byNewest);
}
function mergeBackup(current, incoming) {
  const fresh = validate(incoming);
  const out = {
    ...current,
    profile: fresh.profile.updatedAt > current.profile.updatedAt ? fresh.profile : current.profile,
    questions: mergeItems(current.questions, fresh.questions),
    logs: mergeItems(current.logs, fresh.logs),
    drafts: { ...current.drafts },
  };
  for (const [key, value] of Object.entries(fresh.drafts)) {
    if (!out.drafts[key] || value.updatedAt > out.drafts[key].updatedAt) out.drafts[key] = value;
  }
  for (const [key, value] of Object.entries(out.drafts)) {
    if (out.logs.some((entry) => entry.caseId === key && entry.updatedAt >= value.updatedAt))
      delete out.drafts[key];
  }
  return out;
}
function readState() {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === null ? blank() : validate(JSON.parse(stored));
}
function doneSet(state) {
  return new Set(state.logs.filter((v) => v.result !== "open").map((v) => v.caseId));
}
function stageOf(state) {
  const done = doneSet(state);
  return STAGES.findIndex((_, i) => CASES.some((c) => c.stage === i && !done.has(c.id)));
}
function latestOpen(state) {
  const seen = new Set();
  for (const log of [...state.logs].sort(byNewest)) {
    if (seen.has(log.caseId)) continue;
    if (log.result === "open") return log;
    seen.add(log.caseId);
  }
  return null;
}
function skillCounts(state) {
  return Object.fromEntries(
    SKILLS.map((skill) => [
      skill.id,
      new Set(state.logs.filter((l) => CASE_BY_ID[l.caseId].skill === skill.id).map((l) => l.caseId))
        .size,
    ]),
  );
}
function pick(
  state,
  {
    intent = "route",
    track = state.profile.track,
    exclude = "",
    review = true,
    background = null,
    question = "",
  } = {},
) {
  const open = latestOpen(state);
  const explicitTopic = background && TOPICS.some((t) => t.pattern.test(question));
  if (
    review &&
    open &&
    !exclude &&
    !explicitTopic &&
    ["start", "route", "doubt", "time", "kit"].includes(intent)
  )
    return CASE_BY_ID[open.caseId];
  const done = doneSet(state),
    counts = skillCounts(state),
    stage = stageOf(state),
    preferred = INTENTS[intent]?.skills || [];
  const trackSkills = TRACKS[track].skills;
  const contextScores = backgroundRanking(background, question);
  const weight = (c) =>
    (done.has(c.id) ? -220 : 0) +
    (preferred.includes(c.skill) ? 160 : 0) +
    (contextScores[c.id] || 0) +
    (c.stage === stage ? 32 : 0) -
    (stage >= 0 ? Math.abs(c.stage - stage) * 3 : 0) +
    (trackSkills.includes(c.skill) ? 48 - trackSkills.indexOf(c.skill) * 12 : 0) -
    counts[c.skill] * 2;
  return [...CASES].filter((c) => c.id !== exclude).sort((a, b) => weight(b) - weight(a))[0];
}
function cnNumber(text) {
  if (/^\d+$/.test(text)) return Number(text);
  const digits = { 零: 0, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (text.includes("十")) {
    const [a, b] = text.split("十");
    return (digits[a] || 1) * 10 + (digits[b] || 0);
  }
  return digits[text] || 0;
}
function parseQuestion(text, profile) {
  const q = text
    .trim()
    .toLowerCase()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248));
  let minutes = profile.minutes,
    gear = profile.gear,
    track = profile.track;
  const duration = q.match(
    /(\d{1,3}|[零一二两三四五六七八九十]{1,3})\s*(?:分钟|分鐘|分(?:钟)?(?=时间|時間|$)|mins?|minutes?)/,
  );
  if (duration) minutes = Math.max(1, Math.min(45, cnNumber(duration[1])));
  else if (/半小[时時]|半个小[时時]/.test(q)) minutes = 30;
  else if (/一刻[钟鐘]/.test(q)) minutes = 15;
  else if (/(?:一|1|两|2)\s*个?小[时時]/.test(q)) minutes = 45;
  const noRobot =
    /(没(?:有)?|无|沒有|买不起|暂时没有|没有可用的|不用|不碰)(?:真机|硬件|实物|设备|机器人|机械臂|小车)/.test(
      q,
    );
  const noSim = /(没(?:有)?|无|不用|没有可用的)(?:仿真|模拟器)/.test(q);
  if (noRobot || noSim || /纸笔|只有手机|仅用案例/.test(q)) gear = "desk";
  if (
    !noRobot &&
    /有(?:一[台个辆只])?(?:真实|实物)?(?:机械臂|机器人|小车|真机|设备)|在实验室|能用真机/.test(q)
  )
    gear = "robot";
  if (
    !noSim &&
    /(?:能用|可用|只能|能跑|可以用|会用|有|用|只有)(?:现成的)?(?:仿真|模拟器)|gazebo|webots/.test(q)
  )
    gear = "sim";
  if (/系统集成|集成调试/.test(q)) track = "integration";
  if (/可靠性|测试岗/.test(q)) track = "reliability";
  if (/交付岗|应用交付/.test(q)) track = "delivery";
  const matches = [
    ["proof", /作品|项目经验|项目经历|简历|面试|复盘|交接|表达/],
    ["team", /沟通|协作|需求|用户|伙伴|协商/],
    ["choice", /取舍|权衡|成本|方案.*选|选.*方案|预算/],
    ["test", /实验|对照|测量|可靠性|怎么验证|验证方案/],
    ["stuck", /排查|报错|故障|定位问题|失灵|不动|抖动|失败|漂移|卡住|偏差|抓不准/],
    ["doubt", /替代|取代|焦虑|ai|担心|害怕|淘汰/],
    ["kit", /设备|硬件|真机|仿真|机械臂|只有手机|没机器人/],
    ["time", /分钟|分鐘|时间少|没时间|碎片|半小时|一刻钟/],
    [
      "route",
      /方向|未来|路怎么走|下一步|接下来|练什么|学什么|职业|选岗|工作|转行|就业|系统集成|交付岗/,
    ],
    ["start", /开始|起步|入门|基础|训练|学习|迷茫|机器人|怎么走/],
  ];
  const intent = matches.find(([, pattern]) => pattern.test(q))?.[0] || "clarify";
  return { minutes, gear, track, intent };
}
function advise(state, text, override, background = null) {
  const ctx = { ...parseQuestion(text, state.profile), ...override };
  if (background && ctx.intent === "clarify" && TOPICS.some((t) => t.pattern.test(text)))
    ctx.intent = "start";
  const item = pick(state, { ...ctx, background, question: text }),
    now = Date.now();
  const result = {
    id: uuid(),
    text: text.trim(),
    at: now,
    updatedAt: now,
    caseId: item.id,
    basis: basisFor(state, item, ctx),
    ...ctx,
  };
  if (background) result.personal = personalAdvice(background, item, text, ctx.minutes);
  return result;
}
function basisFor(state, item, ctx) {
  const open = latestOpen(state),
    done = doneSet(state),
    skill = SKILL_BY_ID[item.skill];
  if (open?.caseId === item.id) {
    const pending = (open.next || open.decision).slice(0, 100);
    return "上次这项练习标记为待验证。你当时写下“" + pending + "”。先追完这一条，再换题。";
  }
  if (done.size === CASES.length)
    return "你已验证全部 16 个案例。挑一个真实场景复做这项练习，用新的运行记录或使用者反馈检验原先的结论。";
  const n = skillCounts(state)[item.skill];
  const link =
    ctx.track === "explore"
      ? "这道题练的是" + skill.name
      : "你正在探索“" + TRACKS[ctx.track].name + "”，这道题能练" + skill.name;
  if (!state.logs.length) return link + "。先交付一份能复查的小作品，给之后选择方向留一份自己的依据。";
  return (
    "你已留下 " +
    state.logs.length +
    " 篇手记，验证了 " +
    done.size +
    " 个不同案例。" +
    link +
    "，你在这个维度已记录 " +
    n +
    " 个案例。"
  );
}
function sessionSteps(item, minutes) {
  if (minutes <= 7)
    return [
      "从材料中挑出一条可以核对的记录，注明它来自哪一行。",
      "写下一个暂定判断，以及下一次想确认什么。",
    ];
  if (minutes <= 15) return item.steps;
  return [
    ...item.steps,
    item.stretch,
    ...(minutes >= 40 ? ["站在接手人的角度再读一遍，补上一条容易被忽略的条件。"] : []),
  ];
}
function gearNote(gear) {
  return gear === "sim"
    ? "可选仿真延伸：在你的仿真环境复现一个相近条件，标注模拟结果与案例的差别。"
    : gear === "robot"
      ? "可选实物延伸：用设备已有的运行记录或合规演示录像替换案例数据，记录来源和条件。"
      : "直接使用下方案例。引用试次或行号，就能让别人复核你的观察。";
}
function defaultDraft(caseId, profile) {
  return {
    caseId,
    minutes: profile.minutes,
    gear: profile.gear,
    observation: "",
    decision: "",
    next: "",
    result: "",
    updatedAt: Date.now(),
  };
}
