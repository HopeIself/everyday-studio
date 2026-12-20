(() => {
  "use strict";
  const Core = window.StudyCore,
    builtins = window.COURSES;
  const storageKey = "zhixing.workbook.v1";
  const $ = (s) => document.querySelector(s);
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const glyph = {
    home: '<path d="M3 10l9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
    courses:
      '<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/>',
    records:
      '<path d="M6 3h12a1 1 0 0 1 1 1v17H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 3v18m3-13h5m-5 4h4"/>',
    studio: '<path d="M5 4h14v16H5zM2 8h3m-3 5h3m-3 5h3"/><path d="m11 9-2 3 2 3m3-6 2 3-2 3"/>',
    profile: '<circle cx="12" cy="8" r="3"/><path d="M5 20c0-4.2 3.2-6 7-6s7 1.8 7 6"/>',
    social: '<path d="M3 5h13v9H9l-4 4v-4H3z"/><path d="M18 9h3v9h-3v3l-4-3h-3"/>',
    stress: '<path d="M3 18c5 0 5-11 10-11 4 0 4 6 1 6-2 0-2-2-1-3m2 5c2 2 4 2 6 1M3 21h17"/>',
    focus: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/>',
    summary: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h4"/>',
    alignment: '<path d="M3 13h2l2-6 3 12 3-15 3 14 2-7 1 2h2"/>',
    framework:
      '<rect x="9" y="3" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/>',
    route:
      '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    book: '<path d="M3 5q4-2 9 1 5-3 9-1v14q-5-2-9 1-5-3-9-1zM12 6v14"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18"/>',
    arrow: '<path d="M5 12h13m-5-5 5 5-5 5"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    play: '<path fill="currentColor" stroke="none" d="M7 4.5v15l12-7.5z"/>',
    check: '<path d="m4 12 5 5 11-11"/>',
    leaf: '<path d="M4 18C3 9 7 5 20 3c0 12-5 18-13 15m-3 3L15 10"/>',
    source:
      '<path d="M10 14l4-4M8 16l-1 1a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m0 10a3.5 3.5 0 0 0 5 0l5-5a3.5 3.5 0 0 0-5-5l-1 1" transform="translate(1 0) scale(.9)"/>',
    edit: '<path d="m4 16 11-11 4 4L8 20H4zM13 7l4 4"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9m-9 4h4"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    mountain: '<path d="m2 19 7-12 4 6 3-4 6 10zM7 11l2 1 2-1"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    external: '<path d="M13 4h7v7m0-7-9 9m-1-7H4v14h14v-6"/>',
    layers: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    light: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
    pen: '<path d="m5 15 10-11 5 5L9 20l-6 1zM13 6l5 5"/>',
  };
  function icon(name, size = 20) {
    return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph[name] || glyph.book}</svg>`;
  }
  const labels = {
    home: "训练总览",
    courses: "能力地图",
    records: "练习手记",
    studio: "教程工坊",
    profile: "训练背景",
  };
  const palettes = {
    teal: ["#367567", "#e6f1eb"],
    orange: ["#a65832", "#faeadc"],
    blue: ["#466f90", "#e7eff4"],
    purple: ["#7a6286", "#f1ebf5"],
    gold: ["#94732a", "#f7efda"],
    rose: ["#a95e68", "#f8e9eb"],
  };
  const builtinPalette = {
    social: "teal",
    stress: "orange",
    focus: "blue",
    summary: "gold",
    alignment: "rose",
    framework: "purple",
  };
  function color(c) {
    return Object.hasOwn(palettes, builtinPalette[c.id] || c.accent)
      ? palettes[builtinPalette[c.id] || c.accent]
      : palettes.teal;
  }
  function sigil(c) {
    const [ink, bg] = color(c);
    return `<span class="sigil" style="color:${ink};background:${bg}">${icon(Object.hasOwn(builtinPalette, c.id) ? c.id : "book", 24)}</span>`;
  }
  function button(label, action, kind = "btn", attrs = "") {
    return `<button type="button" class="${kind}" data-action="${action}" ${attrs}>${label}</button>`;
  }
  function link(text, hash, classes = "btn") {
    return `<a class="${classes}" href="#${hash}">${text}</a>`;
  }
  const textBlock = (v) => `<p class="bodytext">${esc(v)}</p>`;
  let state = Core.blankState(),
    loadIssue = "",
    storageBlocked = false;
  function readWorkbook() {
    const native = window.NativeApp?.loadWorkbook?.();
    return native ?? localStorage.getItem(storageKey);
  }
  function writeWorkbook(raw) {
    if (window.NativeApp?.saveWorkbook) {
      if (!window.NativeApp.saveWorkbook(raw)) throw new Error("写入本机学习档案失败");
    } else localStorage.setItem(storageKey, raw);
  }
  try {
    const raw = readWorkbook();
    if (raw) state = Core.validateState(JSON.parse(raw), builtins);
  } catch (e) {
    loadIssue = "学习档案读取失败。请在教程工坊导出原档案，或恢复有效备份。";
    storageBlocked = true;
  }
  function save() {
    if (storageBlocked) {
      toast(loadIssue);
      return false;
    }
    try {
      writeWorkbook(JSON.stringify(state));
      return true;
    } catch {
      toast("设备存储写入失败，请在教程工坊导出当前档案。");
      return false;
    }
  }
  const courses = () => Core.catalogue(builtins, state.imported);
  const courseBy = (id) => courses().find((c) => c.id === id);
  const finished = (c, l) =>
    state.records.some((r) => r.course === c.id && r.lesson === l.id && r.mode === "full");
  const completed = (c) => c.lessons.filter((l) => finished(c, l)).length;
  const current = () => courseBy(state.current) || courses()[0];
  const nextLesson = (c) => c.lessons.find((l) => !finished(c, l)) || c.lessons[0];
  let journalFilter = "",
    routeScreen = "",
    confirmRestore = null,
    filteredMap = "all";
  function toast(message) {
    const el = $("#notice");
    el.textContent = message;
    el.classList.add("on");
    clearTimeout(toast.timeout);
    toast.timeout = setTimeout(() => el.classList.remove("on"), 4500);
  }
  function modal(title, html) {
    $("#dialog-title").textContent = title;
    $("#dialog-body").innerHTML = html;
    if (!$("#dialog").open) $("#dialog").showModal();
  }
  function goto(hash) {
    if (location.hash === "#" + hash) render();
    else location.hash = hash;
  }
  function nav(group) {
    const navItems = ["home", "courses", "records", "studio"];
    const active = (key) => (group === key ? ' aria-current="page" class="active"' : "");
    $("#side").innerHTML =
      `<a href="#home" class="brand"><img src="app-icon.svg?v=2" width="42" height="42" alt=""><span><b>知行练习室</b><small>个人通用能力训练</small></span></a>
  <div class="navtitle">学习空间</div><nav aria-label="主要导航">${navItems.map((k) => `<a href="#${k}"${active(k)}>${icon(k)}<span>${labels[k]}</span></a>`).join("")}</nav>
  <div class="sidebottom"><a class="profile-link ${group === "profile" ? "selected" : ""}" href="#profile" aria-label="我的训练背景"><span class="avatar">${icon("leaf", 20)}</span><span><b>我的训练背景</b><small>本机自定义</small></span>${icon("next", 15)}</a></div>`;
    $("#mobile").innerHTML = navItems
      .map((k) => `<a href="#${k}"${active(k)}>${icon(k, 20)}<span>${labels[k]}</span></a>`)
      .join("");
  }
  function top(title, subtitle, back = "") {
    const date = new Date();
    return `<header class="pagehead"><div>${back ? link(icon("back", 13) + " " + back[0], back[1], "crumb") : ""}<h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div><div class="dateline">${icon("calendar", 16)}<time>${date.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" })}</time></div></header>`;
  }
  function card(c) {
    const n = completed(c),
      tot = c.lessons.length;
    return `<a class="coursecard" href="#course/${c.id}"><div class="cardtop">${sigil(c)}<span class="category">${esc(c.category)}</span></div>
  <h3>${esc(c.title)}</h3><p>${esc(c.subtitle)}</p><div class="cardfoot"><span>${icon("layers", 14)} ${tot} 节练习</span><span>${n ? "已完成 " + n + "/" + tot : "查看路径"} ${icon("next", 12)}</span></div></a>`;
  }
  function speakingShortcut() {
    const c = courses().find((c) => c.speakingCards?.length);
    return c
      ? link(
          icon("alignment", 20) +
            "<span><b>发言速查卡</b><small>汇报、解释、建议与澄清</small></span>" +
            icon("next", 14),
          "course/" + c.id + "/cards",
          "quickcard",
        )
      : "";
  }
  function weekPanel() {
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      const key = Core.localDate(date);
      return { key, n: state.records.filter((r) => Core.localDate(new Date(r.ts)) === key).length };
    });
    const n = days.reduce((a, d) => a + d.n, 0),
      active = days.filter((d) => d.n).length;
    return `<section class="panel week"><div class="paneltitle">${icon("calendar", 19)}<h3>本周练习</h3></div>
  <div class="bigstat"><strong>${n}</strong><span>次练习</span><small>累计 ${active} 天</small></div><div class="weekstrip">${days.map((d, i) => `<div class="day ${d.key === Core.localDate(today) ? "today" : ""}" title="${d.key} · ${d.n} 次"><span>${"一二三四五六日"[i]}</span><b class="${d.n ? "done" : ""}">${d.n ? icon("check", 14) : "·"}</b></div>`).join("")}</div>
  ${link("查看练习手记 " + icon("next", 13), "records", "panelink")}</section>`;
  }
  function modePicker(mode, action) {
    return `<div class="modepicker">${[
      ["full", "完整练习", "route"],
      ["light", "轻量练习", "leaf"],
    ]
      .map(([v, t, ico]) =>
        button(
          icon(ico, 15) + t,
          action,
          mode === v ? "chosen" : "",
          `data-mode="${v}" aria-pressed="${mode === v}"`,
        ),
      )
      .join("")}</div>`;
  }
  function checkpoint(q) {
    if (!q) return "";
    return `<section class="checkpoint"><div class="paneltitle">${icon("route", 18)}<h3>试着判断</h3></div><p class="bodytext">${esc(q.question)}</p><div class="choices">${q.options.map((o, i) => button(`<b>${String.fromCharCode(65 + i)}</b><span>${esc(o.text)}</span>`, "answercheck", "choice", `data-i="${i}" aria-pressed="false"`)).join("")}</div><p id="choice-feedback" role="status" hidden></p></section>`;
  }
  function speakingCards(c) {
    if (!c.speakingCards) return "";
    return `<section id="speaking-cards" class="panel padded"><div class="paneltitle">${icon("alignment")}<h2>发言速查卡</h2></div><p class="bodytext">按对方需要的回应选一张，把括号里的内容换成眼前的事。</p>${c.speakingCards.map((v, i) => `<details class="speaking-card" ${i === 0 ? "open" : ""}><summary>${esc(v.situation)}</summary><div><strong>先想</strong>${textBlock(v.think)}<strong>开口说</strong>${textBlock(v.say)}</div></details>`).join("")}</section>`;
  }
  function profilePanel() {
    return `<section class="panel profilepanel"><div class="paneltitle">${icon("leaf", 19)}<h3>我的训练背景</h3></div><small class="tinylabel">当前场景</small><p>${esc(state.profile.scene)}</p>${link("查看或调整背景 " + icon("next", 13), "profile", "panelink")}</section>`;
  }
  function home() {
    const c = current(),
      l = nextLesson(c);
    return (
      top("训练总览", "从一个真实的小场景开始，把方法练成自己的能力。") +
      `<section class="hero"><canvas class="terrain" aria-hidden="true"></canvas><div class="hero-copy"><div class="hero-tag">${icon("route", 16)} 当前训练路径</div><h2>${esc(c.title)}</h2><p>${esc(l.aim)}</p>
    <div class="hero-cta">${link(icon("play", 15) + (completed(c) ? "继续练习" : "开始练习"), "lesson/" + c.id + "/" + l.id + "/learn", "hero-button")}${link("查看训练路径", "course/" + c.id, "hero-link")}</div></div></section>
    <div class="dashboard"><section class="maparea"><div class="secthead"><div><span class="overline">共 ${courses().reduce((n, c) => n + c.lessons.length, 0)} 节练习</span><h2>我的能力地图</h2></div>${link("全部 " + courses().length + " 条 " + icon("next", 13), "courses", "subtle-link")}</div>
    <div class="cardgrid">${courses().map(card).join("")}</div></section><aside class="rail">${weekPanel()}${speakingShortcut()}<section class="panel"><div class="paneltitle">${icon("light", 19)}<h3>今日练习节奏</h3></div>${modePicker(state.mode, "mode")}<p class="panelnote">${state.mode === "full" ? "完成全部练习项，留下一份可回看的作品。" : "只做第一项并保存，稍后可继续完整练习。"}</p></section>${profilePanel()}</aside></div>`
    );
  }
  function mapPage() {
    const all = courses();
    const list = all.filter(
      (c) =>
        filteredMap === "all" ||
        (filteredMap === "active"
          ? state.records.some((r) => r.course === c.id) ||
            Object.keys(state.drafts).some((k) => k.startsWith(c.id + "/"))
          : completed(c) === c.lessons.length),
    );
    return (
      top("能力地图", "选择一条路径，先看研究依据与起点，再进入练习。") +
      `<div class="filterbar">${[
        ["all", "全部路径"],
        ["active", "已练习或有草稿"],
        ["done", "已完成"],
      ]
        .map(([key, t]) =>
          button(
            t,
            "filtermap",
            key === filteredMap ? "chosen" : "",
            `data-filter="${key}" aria-pressed="${key === filteredMap}"`,
          ),
        )
        .join(
          "",
        )}</div><div class="cardgrid wide">${list.map(card).join("") || empty("这一栏还没有课程", "在全部路径中选择一个场景，完成后可以在这里找到。", "courses")}</div>`
    );
  }
  function empty(title, sub, ico) {
    return `<div class="empty">${icon(ico, 28)}<h3>${esc(title)}</h3><p>${esc(sub)}</p></div>`;
  }
  function sources(c, ids) {
    return c.sources
      .filter((s) => !ids || ids.includes(s.id))
      .map(
        (s) =>
          `<article class="source"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ${icon("external", 13)}</a><p>${esc(s.finding)}</p><small>适用边界 · ${esc(s.limit)}</small></article>`,
      )
      .join("");
  }
  function coursePage(c) {
    const n = completed(c),
      next = nextLesson(c);
    return (
      top(c.title, c.subtitle, ["返回能力地图", "courses"]) +
      `<div class="detailgrid"><div class="stack"><section class="panel padded"><div class="sectionline">${sigil(c)}<div><h2>训练路线</h2></div></div><p class="leadtext">${esc(c.goal)}</p>
    <div class="metricrow"><span>${icon("layers", 16)} ${c.lessons.length} 节练习</span><span>${icon("check", 16)} 完整完成 ${n}/${c.lessons.length}</span></div>
    <div class="lessonlist">${c.lessons.map((l, i) => `<a href="#lesson/${c.id}/${l.id}/learn"><b class="number ${finished(c, l) ? "passed" : ""}">${finished(c, l) ? icon("check", 17) : String(i + 1).padStart(2, "0")}</b><span><strong>${esc(l.title)}</strong><small>${esc(l.aim)}</small></span><em>${l.minutes} 分钟</em>${icon("next", 15)}</a>`).join("")}</div></section>
    ${speakingCards(c)}<section class="panel padded"><div class="paneltitle">${icon("source")}<h2>研究依据与边界</h2></div>${sources(c)}</section></div>
    <aside class="stack"><section class="panel padded accenttop"><h3>记录我的起点</h3>${textBlock(c.baseline)}<label class="field">基线样本<textarea id="baseline" data-course="${c.id}" placeholder="写下第一次尝试的原话、结果或用时">${esc(state.baselines[c.id] || "")}</textarea></label><small class="help">输入后自动保存在本机。</small>
    <h4>怎样看进步</h4>${textBlock(c.metric)}${link(icon("play", 15) + " 进入练习", "lesson/" + c.id + "/" + next.id + "/learn", "btn primary")}</section>
    <section class="panel padded"><div class="paneltitle">${icon("leaf")}<h3>为我调整</h3></div>${textBlock(c.adaptation)}<h4>我的当前目标</h4>${textBlock(state.profile.goal)}${link("调整训练背景", "profile", "panelink")}</section></aside></div>`
    );
  }
  function draftFor(c, l, create = false) {
    const key = c.id + "/" + l.id;
    const d = state.drafts[key] || {
      mode: state.mode,
      scene: state.profile.scene,
      answers: {},
      checks: [],
    };
    if (create) state.drafts[key] = d;
    return d;
  }
  const lessonRoute = (c, l, tab) => "lesson/" + c.id + "/" + l.id + "/" + tab;
  function lessonPage(c, l, tab) {
    const d = draftFor(c, l),
      index = c.lessons.indexOf(l);
    const tabs = [
      ["learn", "学方法"],
      ["example", "看示范"],
      ["work", "动手练"],
    ];
    const href = (t) => lessonRoute(c, l, t);
    const info =
      tab === "learn"
        ? `<h2>这节课怎么练</h2>${textBlock(l.why)}<ol class="method">${l.steps.map((s, i) => `<li><span>${i + 1}</span><div><h3>${esc(s.title)}</h3>${textBlock(s.body)}</div></li>`).join("")}</ol>
    <details><summary>查看本节的研究依据（${l.sourceIds.length}）</summary>${sources(c, l.sourceIds)}</details><div class="formfoot">${link("下一步 · 看示范", href("example"), "btn primary")}</div>`
        : tab === "example"
          ? `<h2>跟着示范走一遍</h2><div class="examplebox">${textBlock(l.example)}</div>${checkpoint(l.checkpoint)}<h3>换到我的场景</h3>${textBlock(l.exercise)}<div class="formfoot">${link("回看方法", href("learn"), "btn")}${link("开始动手练", href("work"), "btn primary")}</div>`
          : `<h2>留下这次练习的作品</h2>${textBlock(l.exercise)}
    <div class="workmode">${modePicker(d.mode, "draftmode")}<small>${d.mode === "light" ? "轻量模式只需完成第一项，之后可接着写。" : "完整模式需要填写本课全部练习项。"}</small></div>
    <label class="field">这次使用的场景<input id="draft-scene" value="${esc(d.scene)}"></label>
    ${(d.mode === "light" ? l.fields.slice(0, 1) : l.fields).map((f) => `<label class="field">${esc(f.label)}<textarea data-answer="${f.id}" placeholder="${esc(f.placeholder)}">${esc(d.answers[f.id] || "")}</textarea></label>`).join("")}
    <fieldset class="rubrics"><legend>对照标准自评</legend><p>勾选这次作品已经做到的项，留空也可保存。</p>${l.rubric.map((r, i) => `<label><input type="checkbox" data-rubric="${i}" ${d.checks.includes(i) ? "checked" : ""}><span>${esc(r)}</span></label>`).join("")}</fieldset>
    <div class="transfer"><b>${icon("route", 17)} 带到生活里</b>${textBlock(l.transfer)}</div><div class="formfoot"><small>输入时自动保存草稿</small>${button(icon("check", 16) + (d.mode === "light" ? "保存轻量练习" : "完成并保存"), "finish", "btn primary")}</div>`;
    return (
      top(l.title, c.title, ["返回训练路线", "course/" + c.id]) +
      `<div class="detailgrid"><section class="panel lessonpanel"><div class="lessontabs">${tabs.map(([id, t], i) => link(`<span>0${i + 1}</span>${t}`, href(id), id === tab ? "active" : "")).join("")}</div><div class="lessonbody">${info}</div></section><aside class="stack">
    <section class="panel padded accenttop"><div class="paneltitle">${icon("focus")}<h3>本节目标</h3></div>${textBlock(l.aim)}<div class="metricrow"><span>${icon("clock", 15)} 约 ${l.minutes} 分钟</span><span>第 ${index + 1} / ${c.lessons.length} 节</span></div></section>
    <section class="panel padded"><h3>这条训练路径</h3><div class="minilessons">${c.lessons.map((s, i) => link(`<b>${finished(c, s) ? "✓" : String(i + 1).padStart(2, "0")}</b><span>${esc(s.title)}</span>`, lessonRoute(c, s, "learn"), s.id === l.id ? "active" : "")).join("")}</div></section></aside></div>`
    );
  }
  function recordsPage() {
    const all = [...state.records]
      .reverse()
      .filter((r) => !journalFilter || r.course === journalFilter);
    const drafts = Object.entries(state.drafts).filter(
      ([k]) => !journalFilter || k.startsWith(journalFilter + "/"),
    );
    const entries = all
      .map((r) => {
        const c = courseBy(r.course),
          l = c.lessons.find((s) => s.id === r.lesson);
        return `<details class="entry panel"><summary>${sigil(c)}<div><strong>${esc(l.title)}</strong><small>${esc(c.title)} · ${new Date(r.ts).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", year: "numeric" })}</small></div><em>${r.mode === "light" ? "轻量" : "完整"}</em></summary>
    <div class="entrybody"><p class="help">练习场景 · ${esc(r.scene)}</p>${l.fields
      .filter((f) => r.answers[f.id])
      .map((f) => `<h4>${esc(f.label)}</h4>${textBlock(r.answers[f.id])}`)
      .join(
        "",
      )}<h4>当时的自评 · ${r.checks.length}/${l.rubric.length}</h4><ul>${l.rubric.map((v, i) => `<li>${r.checks.includes(i) ? "✓" : "○"} ${esc(v)}</li>`).join("")}</ul>
    ${state.baselines[c.id] ? `<h4>我的基线样本</h4>${textBlock(state.baselines[c.id])}` : ""}<div class="transfer"><b>迁移任务</b>${textBlock(l.transfer)}</div><label class="field">事后回看<textarea data-followup="${esc(r.id)}" placeholder="后来在哪件事情上用了？对方如何回应，或结果有什么变化？">${esc(r.followup || "")}</textarea></label>
    ${link("再练一遍", lessonRoute(c, l, "work"), "btn")}</div></details>`;
      })
      .join("");
    return (
      top("练习手记", "回看自己的原话、判断与行动，把练习带回真实生活。") +
      `<div class="journaltools"><label>训练路径 <select id="journal-filter"><option value="">全部路径</option>${courses()
        .map(
          (c) =>
            `<option value="${c.id}" ${journalFilter === c.id ? "selected" : ""}>${esc(c.title)}</option>`,
        )
        .join("")}</select></label><span>共 ${all.length} 次练习</span></div>
    ${
      drafts.length
        ? `<section class="panel padded draftlist"><h3>待继续的草稿</h3>${drafts
            .map(([k]) => {
              const [a, b] = k.split("/"),
                c = courseBy(a),
                l = c.lessons.find((s) => s.id === b);
              return link(esc(l.title) + " " + icon("next", 14), lessonRoute(c, l, "work"), "panelink");
            })
            .join("")}</section>`
        : ""
    }
    <div class="stack">${entries || empty("这里会留下你的练习作品", "保存一次轻量或完整练习后，就能回看当时的作答，并补记它在生活里有没有用上。", "records")}</div>`
    );
  }
  function profilePage() {
    return (
      top("我的训练背景", "维护一份简短背景，让下一次练习更贴近手头的事。", ["返回总览", "home"]) +
      `<div class="detailgrid"><section class="panel padded"><h2>我现在的情况</h2><p class="bodytext">场景会预填进新练习。教程工坊可以按你的选择，将这份摘要附在新教程的配置指令中。</p>
  <form id="profile-form">${Core.profileFields.map(([k, t, src]) => `<label class="field">${t}<small>自定义 · ${src}</small><textarea required maxlength="1600" name="${k}">${esc(state.profile[k])}</textarea></label>`).join("")}<div class="formfoot">${button("保存训练背景", "profile-save", "btn primary")}</div></form></section>
  <aside><section class="panel padded"><div class="paneltitle">${icon("book")}<h3>训练背景摘要</h3></div><p class="bodytext">这里提供的是虚构示例。可按需要在本机修改，生成指令之前请检查要分享的内容。</p></section></aside></div>`
    );
  }
  function studioPage() {
    return (
      top("教程工坊", "给 AI 一个主题，按同一份规范生成新的可视化教程。") +
      `<div class="detailgrid"><div class="stack"><section class="panel padded"><h2>生成教程配置指令</h2><ol class="simpleflow"><li>填写主题</li><li>交给 AI</li><li>导入教程</li></ol>
    <label class="field">我想训练的主题<input id="theme" placeholder="例如：在项目讨论中提出好问题" maxlength="160"></label>
    <label class="opt"><input id="with-profile" type="checkbox"><span>在待复制的指令中附上我的训练背景摘要</span></label>
    <p class="help">生成后可先查看指令，再复制给你选择的 AI。</p>${button(icon("pen", 16) + " 生成配置指令", "makeprompt", "btn primary")}</section>
    <section class="panel padded"><div class="paneltitle">${icon("plus")}<h2>导入新教程</h2></div><p class="bodytext">选择 AI 返回的课程 JSON。检查通过后，新教程会出现在本机的能力地图中。</p>${button("选择教程 JSON", "importcourse", "btn")}<div class="downloads">${button("下载格式规范", "schema", "textbtn")}${button("下载完整课程示例", "sample", "textbtn")}</div></section></div>
    <aside class="stack"><section class="panel padded accenttop"><div class="paneltitle">${icon("archive")}<h3>学习档案</h3></div><p class="bodytext">备份包含训练背景、基线、作答、草稿和导入的课程。可在另一台设备上恢复。</p><div class="smallbuttons">${button(icon("download", 15) + " 导出备份", "backup", "btn")}${button("恢复备份", "restore", "btn")}</div></section>
    <section class="panel padded"><div class="paneltitle">${icon("source")}<h3>新教程的要求</h3></div><ul class="bullets"><li>先核对至少两份可追溯来源，写明结论与适用边界。</li><li>从基线到分步练习，再安排真实情境迁移。</li><li>每节包含示范、可保存的产出和能观察的自评标准。</li></ul></section></aside></div>`
    );
  }
  function promptFor(theme, withProfile) {
    const background = withProfile
      ? Core.profileFields.map(([k, t]) => t + "：" + state.profile[k]).join("\n")
      : "使用中性生活场景，写明个性化待确认。";
    return `请为「知行练习室」配置完整的新教程。主题：${theme}

先查证至少两项与主题相关且能打开的一手研究或权威机构资料，再按用户的现实目标设计可执行路径。准确列出题名、作者或机构、链接、发现与适用边界，区分直接证据、间接迁移和教学设计，不要杜撰引文。资料不足时请先说明情况，不要填假链接。

当前训练背景
${background}

先确定可观察的目标、基线任务、测量口径和针对背景的调整。最少三节，依次覆盖基线、分解练习和迁移。每课提供具体示范、练习、至少一个可填写的作答项、自评标准和迁移任务。第一项可独立当作轻量练习。每节建议添加 checkpoint 情境判断，至少两个选项，恰好一个最合适，分别解释选择后果。sourceIds 只能引用本课程真实来源；示范事件请标清为示例。不要将单篇论文包装成整门课程的效果保证。若主题需要可随手查的发言模板，可在课程级 speakingCards 填 situation、think、say，把思考步骤与可开口的句式配对。避免资源下载、脚本、HTML 或模型密钥。

只交付一个 UTF-8 JSON 文件，文件名为 <id>.json，严格满足下面的 JSON Schema。id 为 1–64 位小写英文、数字或连字符，以字母开头；课程 id 不能与已有课程重复。每课的字段标识、课时标识、来源标识在各自作用域唯一。accent 可选 teal、orange、blue、purple、gold、rose。
本机已有课程 id：${courses()
      .map((c) => c.id)
      .join(", ")}
${JSON.stringify(Core.schema, null, 2)}`;
  }
  function lessonContext() {
    const [page, cid, lid] = location.hash.slice(1).split("/");
    const c = courseBy(cid),
      l = c?.lessons.find((x) => x.id === lid);
    return page === "lesson" && l ? { c, l } : null;
  }
  function render() {
    const [page = "home", cid, lid, tab] = location.hash.slice(1).split("/");
    const c = courseBy(cid),
      l = c?.lessons.find((s) => s.id === lid);
    const pages = {
      home,
      courses: mapPage,
      records: recordsPage,
      studio: studioPage,
      profile: profilePage,
    };
    let group = page,
      html;
    if (page === "course" && c) {
      group = "courses";
      html = coursePage(c);
    } else if (page === "lesson" && l) {
      group = "courses";
      if (state.current !== c.id) {
        state.current = c.id;
        save();
      }
      html = lessonPage(c, l, ["example", "work"].includes(tab) ? tab : "learn");
    } else if (Object.hasOwn(pages, page)) html = pages[page]();
    else {
      group = "home";
      html = home();
    }
    routeScreen = group;
    nav(group);
    $("#main").innerHTML = html;
    document.title =
      (page === "lesson" && l ? l.title : page === "course" && c ? c.title : labels[group]) +
      " · 知行练习室";
    if (group === "home") requestAnimationFrame(window.drawTerrain);
    if (page === "course" && lid === "cards")
      requestAnimationFrame(() => $("#speaking-cards")?.scrollIntoView({ block: "start" }));
    if (loadIssue) toast(loadIssue);
  }
  async function copyText(txt) {
    if (window.NativeApp?.copyText) {
      window.NativeApp.copyText(txt);
      return true;
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(txt);
        return true;
      } catch {}
    }
    const area = $("#prompt-output");
    if (area) {
      area.focus();
      area.select();
      if (document.execCommand("copy")) return true;
    }
    return false;
  }
  function download(name, contents) {
    if (window.NativeApp?.saveText) {
      window.NativeApp.saveText(name, contents);
      return;
    }
    const url = URL.createObjectURL(new Blob([contents], { type: "application/json;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function finish(c, l) {
    const d = draftFor(c, l, true);
    const required = d.mode === "light" ? l.fields.slice(0, 1) : l.fields;
    const missing = required.find((f) => !d.answers[f.id]?.trim());
    if (missing) {
      toast("请先填写「" + missing.label + "」。");
      document.querySelector('[data-answer="' + missing.id + '"]')?.focus();
      return;
    }
    const ts = new Date().toISOString();
    const r = {
      ...d,
      answers: { ...d.answers },
      checks: [...d.checks],
      id:
        globalThis.crypto?.randomUUID?.() ||
        Date.now().toString(36) + "-" + Math.random().toString(36).slice(2),
      ts,
      course: c.id,
      lesson: l.id,
    };
    if (d.mode === "light")
      r.answers = Object.fromEntries(required.map((f) => [f.id, d.answers[f.id]]));
    state.records.push(r);
    if (d.mode === "light") state.drafts[c.id + "/" + l.id] = { ...d, mode: "full" };
    else delete state.drafts[c.id + "/" + l.id];
    if (!save()) {
      state.records = state.records.filter((item) => item !== r);
      state.drafts[c.id + "/" + l.id] = d;
      return;
    }
    const next = c.lessons.find((s) => !finished(c, s)),
      light = d.mode === "light";
    journalFilter = "";
    goto("records");
    modal(
      light ? "轻量练习已保存" : "完整练习已保存",
      `<div class="savedicon">${icon("check", 25)}</div>${textBlock("你的作答已写入练习手记。")}<div class="transfer"><b>下次用到哪里</b>${textBlock(l.transfer)}</div><div class="formfoot">${button("查看手记", "close", "btn")}${light ? button("继续完整练习", "postnext", "btn primary", `data-to="${lessonRoute(c, l, "work")}"`) : next ? button("进入下一节", "postnext", "btn primary", `data-to="${lessonRoute(c, next, "learn")}"`) : button("回看整条路径", "postnext", "btn primary", `data-to="course/${c.id}"`)}</div>`,
    );
  }
  function saveProfile() {
    const form = $("#profile-form");
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    if (Object.values(values).some((v) => !v.trim())) {
      toast("请填写完整的训练背景。");
      return;
    }
    state.profile = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
    if (save()) toast("训练背景已保存，将用于新练习与配置指令。");
  }
  let readingFile = false;
  async function readFile(input, kind) {
    const f = input.files?.[0];
    input.value = "";
    if (!f || readingFile) return;
    readingFile = true;
    try {
      if (f.size > (kind === "course" ? 2 : 32) * 1024 * 1024) throw new Error("文件过大");
      const data = JSON.parse((await f.text()).replace(/^\uFEFF/, ""));
      if (kind === "course") {
        const c = Core.validateCourse(data);
        if (courseBy(c.id)) throw new Error("课程标识 " + c.id + " 已存在，请为新课程使用独立标识");
        state.imported.push(c);
        if (!save()) {
          state.imported.pop();
          return;
        }
        goto("course/" + c.id);
        toast("已导入「" + c.title + "」。");
      } else {
        if (data.format !== "zhixing-workbook") throw new Error("请选择知行练习室导出的学习档案");
        confirmRestore = Core.validateState(data.state, builtins);
        modal(
          "恢复学习档案",
          `<p class="bodytext">备份有 ${confirmRestore.records.length} 条练习和 ${confirmRestore.imported.length} 门扩展课程。确认后会替换本机的背景、练习和草稿。本机目前有 ${state.records.length} 条练习。</p><div class="formfoot">${button("保留本机档案", "close", "btn")}${button("确认恢复", "applyrestore", "btn primary")}</div>`,
        );
      }
    } catch (e) {
      modal(
        kind === "course" ? "教程导入失败" : "档案读取失败",
        textBlock(e.message || "请检查文件格式。") + button("返回", "close", "btn"),
      );
    } finally {
      readingFile = false;
    }
  }
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action,
      context = lessonContext();
    switch (action) {
      case "close":
        $("#dialog").close();
        confirmRestore = null;
        break;
      case "postnext":
        $("#dialog").close();
        goto(el.dataset.to);
        break;
      case "mode":
        state.mode = el.dataset.mode;
        save();
        render();
        break;
      case "draftmode":
        if (context) {
          draftFor(context.c, context.l, true).mode = el.dataset.mode;
          save();
          render();
        }
        break;
      case "finish":
        if (context) finish(context.c, context.l);
        break;
      case "answercheck": {
        const option = context?.l.checkpoint?.options[Number(el.dataset.i)];
        if (!option) break;
        for (const choice of document.querySelectorAll(".choice")) {
          choice.classList.remove("match", "try");
          choice.setAttribute("aria-pressed", "false");
        }
        el.classList.add(option.correct ? "match" : "try");
        el.setAttribute("aria-pressed", "true");
        const result = $("#choice-feedback");
        result.textContent = (option.correct ? "这一步合适。" : "再想一步。") + option.feedback;
        result.hidden = false;
        break;
      }
      case "filtermap":
        filteredMap = el.dataset.filter;
        render();
        break;
      case "profile-save":
        saveProfile();
        break;
      case "makeprompt": {
        const theme = $("#theme").value.trim();
        if (!theme) {
          $("#theme").focus();
          toast("先输入一个想训练的主题。");
          break;
        }
        const prompt = promptFor(theme, $("#with-profile").checked);
        modal(
          "给 AI 的配置指令",
          `<p class="bodytext">复制给能够查阅资料的 AI，让它返回课程 JSON，再到工坊导入。</p><textarea id="prompt-output" readonly aria-label="配置指令">${esc(prompt)}</textarea><div class="formfoot">${button("复制指令", "copy", "btn primary")}</div>`,
        );
        break;
      }
      case "copy":
        el.textContent = (await copyText($("#prompt-output").value))
          ? "已复制配置指令"
          : "已选中，可手动复制";
        break;
      case "importcourse":
        $("#course-file").click();
        break;
      case "restore":
        $("#backup-file").click();
        break;
      case "backup": {
        if (storageBlocked) {
          let raw;
          try {
            raw = readWorkbook();
          } catch {}
          if (raw) {
            download("知行练习室-原始档案.json", raw);
            break;
          }
        }
        download(
          "知行练习室-" + Core.localDate() + ".json",
          JSON.stringify({ format: "zhixing-workbook", state }, null, 2),
        );
        break;
      }
      case "schema":
        download("course.schema.json", JSON.stringify(Core.schema, null, 2));
        break;
      case "sample":
        download(builtins[0].id + ".json", JSON.stringify(builtins[0], null, 2));
        break;
      case "applyrestore": {
        if (!confirmRestore) break;
        const old = state,
          blocked = storageBlocked,
          issue = loadIssue;
        state = confirmRestore;
        storageBlocked = false;
        loadIssue = "";
        if (!save()) {
          state = old;
          storageBlocked = blocked;
          loadIssue = issue;
          break;
        }
        confirmRestore = null;
        journalFilter = "";
        $("#dialog").close();
        render();
        toast("学习档案已恢复。");
        break;
      }
    }
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id === "profile-form") {
      e.preventDefault();
      saveProfile();
    }
  });
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "baseline") {
      state.baselines[el.dataset.course] = el.value;
      save();
      return;
    }
    if (el.dataset.followup) {
      const r = state.records.find((r) => r.id === el.dataset.followup);
      if (r) {
        r.followup = el.value;
        save();
      }
      return;
    }
    const context = lessonContext();
    if (!context) return;
    if (el.dataset.answer !== undefined || el.id === "draft-scene" || el.dataset.rubric !== undefined) {
      const d = draftFor(context.c, context.l, true);
      if (el.dataset.answer !== undefined) d.answers[el.dataset.answer] = el.value;
      else if (el.id === "draft-scene") d.scene = el.value;
      else {
        const i = Number(el.dataset.rubric);
        d.checks = d.checks.filter((x) => x !== i);
        if (el.checked) d.checks.push(i);
      }
      save();
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "journal-filter") {
      journalFilter = e.target.value;
      render();
    }
    if (e.target.id === "course-file") readFile(e.target, "course");
    if (e.target.id === "backup-file") readFile(e.target, "backup");
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== storageKey || !e.newValue) return;
    try {
      state = Core.validateState(JSON.parse(e.newValue), builtins);
      storageBlocked = false;
      loadIssue = "";
      render();
      toast("已载入另一个窗口保存的练习。");
    } catch {
      toast("其他窗口保存的档案无法读取。");
    }
  });
  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo(0, 0);
    if (!$("#dialog").open) $("#main").focus({ preventScroll: true });
  });
  render();
})();
