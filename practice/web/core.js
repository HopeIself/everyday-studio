(function (root) {
  "use strict";
  const str = { type: "string", minLength: 1, pattern: "\\S" };
  const key = { type: "string", pattern: "^[a-z][a-z0-9-]{0,63}$" };
  const list = (items, minItems = 1) => ({ type: "array", minItems, items });
  const obj = (properties) => ({
    type: "object",
    additionalProperties: false,
    required: Object.keys(properties),
    properties,
  });
  const source = obj({
    id: key,
    title: str,
    url: { type: "string", pattern: "^https://[^\\s]+$" },
    finding: str,
    limit: str,
  });
  const lesson = obj({
    id: key,
    title: str,
    minutes: { type: "integer", minimum: 1, maximum: 180 },
    aim: str,
    why: str,
    steps: list(obj({ title: str, body: str })),
    example: str,
    exercise: str,
    fields: list(obj({ id: key, label: str, placeholder: str })),
    rubric: list(str),
    transfer: str,
    sourceIds: list(key),
  });
  lesson.properties.checkpoint = obj({
    question: str,
    options: list(obj({ text: str, feedback: str, correct: { type: "boolean" } }), 2),
  });
  const schema = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "知行练习室 · 教程包",
    ...obj({
      schemaVersion: { const: 1 },
      id: key,
      title: str,
      subtitle: str,
      category: str,
      accent: str,
      goal: str,
      baseline: str,
      metric: str,
      adaptation: str,
      sources: list(source, 2),
      lessons: list(lesson, 3),
    }),
  };
  schema.properties.speakingCards = list(obj({ situation: str, think: str, say: str }));
  function checkShape(rule, value, path) {
    const fail = (msg) => {
      throw new Error(path + " " + msg);
    };
    if ("const" in rule && value !== rule.const) fail("需要版本 " + rule.const);
    switch (rule.type) {
      case "object":
        if (!value || typeof value !== "object" || Array.isArray(value)) fail("需要对象");
        for (const k of rule.required) {
          if (!Object.hasOwn(value, k)) fail("缺少字段 " + k);
          checkShape(rule.properties[k], value[k], path + "." + k);
        }
        for (const k of Object.keys(value)) {
          if (!Object.hasOwn(rule.properties, k)) fail("不支持字段 " + k);
          if (!rule.required.includes(k)) checkShape(rule.properties[k], value[k], path + "." + k);
        }
        break;
      case "array":
        if (!Array.isArray(value) || value.length < rule.minItems)
          fail("至少需要 " + rule.minItems + " 项");
        value.forEach((v, i) => checkShape(rule.items, v, path + "[" + i + "]"));
        break;
      case "integer":
        if (!Number.isInteger(value) || value < rule.minimum || value > rule.maximum)
          fail("课时必须为 1–180 的整数");
        break;
      case "string":
        if (
          typeof value !== "string" ||
          (rule.minLength && value.length < rule.minLength) ||
          !new RegExp(rule.pattern).test(value)
        )
          fail("文本或格式有误");
        break;
      case "boolean":
        if (typeof value !== "boolean") fail("需要 true 或 false");
        break;
    }
  }
  function unique(items, path) {
    if (new Set(items).size !== items.length) throw new Error(path + " 出现重复标识");
  }
  function validateCourse(course) {
    checkShape(schema, course, "教程包");
    if (
      [course.id, ...course.lessons.flatMap((l) => [l.id, ...l.fields.map((f) => f.id)])].includes(
        "constructor",
      )
    )
      throw new Error("请更换保留标识 constructor");
    unique(
      course.sources.map((s) => s.id),
      "sources",
    );
    unique(
      course.lessons.map((l) => l.id),
      "lessons",
    );
    const ids = new Set(course.sources.map((s) => s.id));
    for (const s of course.sources) {
      let url;
      try {
        url = new URL(s.url);
      } catch {
        throw new Error(s.id + " 来源网址无效");
      }
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password)
        throw new Error(s.id + " 需要公开 HTTPS 来源");
    }
    unique(
      course.sources.map((s) => {
        const url = new URL(s.url);
        url.hash = "";
        return url.href;
      }),
      "来源网址",
    );
    for (const l of course.lessons) {
      if (l.checkpoint && l.checkpoint.options.filter((o) => o.correct).length !== 1)
        throw new Error(l.id + " 情境选择需要恰好一个最合适的选项");
      unique(
        l.fields.map((f) => f.id),
        l.id + ".fields",
      );
      unique(l.sourceIds, l.id + ".sourceIds");
      if (l.sourceIds.some((id) => !ids.has(id))) throw new Error(l.id + " 引用了不存在的来源");
    }
    return course;
  }
  const profile = {
    scene: "团队会议或日常交流",
    goal: "说清楚观察结果，约定可验证的下一步。",
    rhythm: "每天练习十分钟。",
    preference: "先列事实，再验证判断。",
  };
  const profileFields = [
    ["scene", "常用场景", "场景"],
    ["goal", "练习目标", "目标"],
    ["rhythm", "练习时间", "时间"],
    ["preference", "学习偏好", "偏好"],
  ];
  function catalogue(builtin, imported) {
    const retained = new Map(imported.map((c) => [c.id, c]));
    const ids = new Set(builtin.map((c) => c.id));
    return [...builtin.map((c) => retained.get(c.id) || c), ...imported.filter((c) => !ids.has(c.id))];
  }
  function localDate(date = new Date()) {
    return (
      date.getFullYear() +
      "-" +
      String(date.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(date.getDate()).padStart(2, "0")
    );
  }
  function blankState() {
    return {
      version: 1,
      profile: { ...profile },
      imported: [],
      records: [],
      drafts: {},
      baselines: {},
      current: "",
      mode: "full",
    };
  }
  function validateState(state, builtin) {
    if (
      !state ||
      state.version !== 1 ||
      !Array.isArray(state.imported) ||
      !Array.isArray(state.records) ||
      !state.drafts ||
      typeof state.drafts !== "object" ||
      Array.isArray(state.drafts) ||
      !state.profile ||
      !profileFields.every(([k]) => typeof state.profile[k] === "string") ||
      !["full", "light"].includes(state.mode) ||
      typeof state.current !== "string"
    )
      throw new Error("学习档案结构无效");
    state.imported.forEach(validateCourse);
    unique(
      state.imported.map((c) => c.id),
      "导入课程",
    );
    const courses = catalogue(builtin, state.imported);
    if (
      !state.baselines ||
      typeof state.baselines !== "object" ||
      Array.isArray(state.baselines) ||
      !Object.entries(state.baselines).every(
        ([id, v]) => courses.some((c) => c.id === id) && typeof v === "string",
      )
    )
      throw new Error("基线记录无效");
    function getLesson(c, l) {
      const result = courses.find((item) => item.id === c)?.lessons.find((item) => item.id === l);
      if (!result) throw new Error("记录中的课程或课时不存在");
      return result;
    }
    function checkPractice(data, l, finished) {
      if (
        !data.answers ||
        typeof data.answers !== "object" ||
        Array.isArray(data.answers) ||
        !Object.entries(data.answers).every(
          ([k, v]) => l.fields.some((f) => f.id === k) && typeof v === "string",
        ) ||
        !Array.isArray(data.checks) ||
        !data.checks.every((i) => Number.isInteger(i) && i >= 0 && i < l.rubric.length) ||
        new Set(data.checks).size !== data.checks.length ||
        !["light", "full"].includes(data.mode) ||
        typeof data.scene !== "string"
      )
        throw new Error("练习数据无效");
      if (
        finished &&
        !(data.mode === "light" ? l.fields.slice(0, 1) : l.fields).every((f) =>
          data.answers[f.id]?.trim(),
        )
      )
        throw new Error("练习缺少必填的作答");
    }
    for (const [k, v] of Object.entries(state.drafts)) {
      const [c, l, ...parts] = k.split("/");
      if (parts.length || !v) throw new Error("草稿索引无效");
      checkPractice(v, getLesson(c, l), false);
    }
    unique(
      state.records.map((r) => r.id),
      "练习记录",
    );
    for (const r of state.records) {
      const l = getLesson(r.course, r.lesson);
      if (
        typeof r.id !== "string" ||
        !r.id ||
        typeof r.ts !== "string" ||
        !Number.isFinite(Date.parse(r.ts))
      )
        throw new Error("练习日期或标识无效");
      if (r.followup !== undefined && typeof r.followup !== "string") throw new Error("迁移记录无效");
      checkPractice(r, l, true);
    }
    return state;
  }
  const api = {
    schema,
    validateCourse,
    validateState,
    blankState,
    catalogue,
    profileFields,
    profile,
    localDate,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.StudyCore = api;
})(globalThis);
