(function studioWorkspace() {
  "use strict";
  const { lessons, cases, sources } = window.COURSE_DATA;
  const icon = window.studioIcon;
  const asset = (name) => window.STUDIO_ASSETS?.[name] || "./assets/" + name;
  const $ = (sel) => document.querySelector(sel);
  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
    );
  const pad = (value) => String(value).padStart(2, "0");
  const stages = [
    {
      name: "提示词基础",
      line: "写清目标，补齐任务需要的背景。",
      image: "stage-one.svg",
      tone: "mint",
      symbol: "chat",
    },
    {
      name: "结构与示例",
      line: "设计输出格式，用示例传达要求。",
      image: "stage-two.svg",
      tone: "violet",
      symbol: "layers",
    },
    {
      name: "验证与迭代",
      line: "核对回答的依据，逐轮修正偏差。",
      image: "stage-three.svg",
      tone: "apricot",
      symbol: "target",
    },
  ];
  const nav = [
    { id: "home", label: "学习总览", icon: "grid" },
    { id: "lessons", label: "课程目录", icon: "book" },
    { id: "cases", label: "案例练习", icon: "flask" },
    { id: "notebook", label: "我的练习", icon: "notebook" },
    { id: "sources", label: "参考资料", icon: "library" },
  ];
  const caseLooks = {
    english: ["chat", "mint"],
    writing: ["mail", "violet"],
    planning: ["map", "apricot"],
  };
  const key = "prompt-studio.learning.v1";
  let storageAvailable = true;
  function readData() {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "{}");
      return data && typeof data.records === "object" && data.records !== null ? data : { records: {} };
    } catch {
      return { records: {} };
    }
  }
  let state = readData();
  let current = { page: "home" };
  let noticeTimer;
  function notify(text) {
    const el = $("#notice");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => el.classList.remove("show"), 2700);
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      storageAvailable = true;
    } catch {
      if (storageAvailable) notify("本机存储暂不可用，请复制练习稿留存。");
      storageAvailable = false;
    }
  }
  const record = (kind, id) => state.records[kind + "/" + id] || {};
  function amend(kind, id, values) {
    try {
      const latest = localStorage.getItem(key);
      if (latest && storageAvailable) {
        const saved = JSON.parse(latest);
        if (saved?.records && typeof saved.records === "object") state = saved;
      }
    } catch {
      /* The current session can keep editing when storage is unavailable. */
    }
    state.records[kind + "/" + id] = { ...record(kind, id), ...values, updated: Date.now() };
    if (kind === "lesson") state.lastLesson = id;
    persist();
  }
  const navigationFor = (kind, id) => `#${kind}/${id}`;
  const studied = () => lessons.filter((l) => record("lesson", l.id).done).length;
  const written = () =>
    [...lessons.map((l) => record("lesson", l.id)), ...cases.map((c) => record("case", c.id))].filter(
      (r) => r.draft?.trim(),
    ).length;
  const moduleLessons = (i) => lessons.slice(i * 2, i * 2 + 2);
  function nextLesson() {
    const last = lessons.find((l) => l.id === state.lastLesson && !record("lesson", l.id).done);
    return last || lessons.find((l) => !record("lesson", l.id).done) || lessons[0];
  }
  const isCase = () => current.page === "case";
  const isTrainer = () => current.page === "lesson" || isCase();
  function route() {
    const parts = location.hash.slice(1).split("/");
    const page = parts[0] || "home";
    if (page === "lesson" || page === "case") {
      const item = (page === "lesson" ? lessons : cases).find((x) => x.id === parts[1]);
      if (!item) return { page: page === "lesson" ? "lessons" : "cases" };
      const data = record(page, item.id);
      const first = page === "case" ? 2 : 0;
      const cap = Math.min(3, Math.max(first, Number(data.unlocked) || first));
      const req = parts[2] ? Number(parts[2]) - 1 : Number(data.step ?? first);
      const step = Number.isInteger(req) ? Math.max(first, Math.min(cap, req)) : first;
      const done = parts[2] === "done" ? !!data.done : !parts[2] && !!data.done;
      return { page, item, step, done };
    }
    if (nav.some((x) => x.id === page)) return { page, filter: parts[1] || "" };
    return { page: "home" };
  }
  function go(hash) {
    if (location.hash === hash) render(true);
    else location.hash = hash;
  }
  function dateLabel(value = Date.now()) {
    return new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric" }).format(value);
  }
  const dayLabel = () =>
    dateLabel() + " · " + new Intl.DateTimeFormat("zh-CN", { weekday: "long" }).format(new Date());
  function pageTitle(title, sub, side = "") {
    return `<div class="page-heading"><div><h1>${title}</h1><p>${sub}</p></div>${side}</div>`;
  }
  function linkButton(href, text, symbol = "list") {
    return `<a class="text-link" href="${href}">${icon(symbol, 16)}${text}</a>`;
  }
  function sideNavigation(page) {
    const selected = page === "lesson" ? "lessons" : page === "case" ? "cases" : page;
    const group = (list) =>
      list
        .map(
          (n) =>
            `<a href="#${n.id}" class="nav-link${selected === n.id ? " active" : ""}"${selected === n.id ? ' aria-current="page"' : ""}>${icon(n.icon, 20)}<span>${n.label}</span></a>`,
        )
        .join("");
    $("#sidebar").innerHTML =
      `<a class="brand" href="#home" aria-label="提示词工坊首页"><img src="${asset("mark.svg")}" alt="" width="45" height="45"><span><strong>提示词工坊</strong><small>PROMPT STUDIO</small></span></a>
      <nav><div class="nav-group"><div class="group-label">学习空间</div>${group(nav.slice(0, 3))}</div><div class="nav-group secondary"><div class="group-label">个人资料库</div>${group(nav.slice(3))}</div></nav>
      <div class="side-bottom"><div class="avatar" aria-hidden="true">${icon("user", 23)}</div><div><strong>本地学习者</strong><small>${storageAvailable ? "进度保存在此设备" : "本机存储不可用"}</small></div></div>`;
    const n = nav.find((v) => v.id === selected);
    $("#topbar").innerHTML =
      `<div class="top-left"><button class="menu-button icon-btn" data-action="menu-open" aria-label="打开菜单" aria-controls="sidebar" aria-expanded="false">${icon("menu")}</button>
      <nav class="crumb" aria-label="位置"><a href="#home" aria-label="回到学习总览">${icon("home", 16)}</a><span class="crumb-root">学习空间</span><span class="crumb-slash">/</span>${isTrainer() ? `<a href="#${selected}">${n.label}</a><span class="crumb-slash">/</span><span class="crumb-current">${escape(current.item.title)}</span>` : `<span class="crumb-current">${n.label}</span>`}</nav></div>
      <button class="guide-button" data-action="guide">${icon("help", 17)}<span>使用指南</span></button>`;
  }
  function sectionHead(title, sub, href, link) {
    return `<div class="section-heading"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${href ? linkButton(href, link) : ""}</div>`;
  }
  function progressPanel() {
    const count = studied(),
      percent = Math.round((count * 100) / lessons.length);
    return `<section class="progress-card panel"><h2>${icon("pie", 19)}学习进度</h2><div class="progress-body"><div class="ring" role="img" aria-label="课程完成 ${percent}%">
      <svg viewBox="0 0 108 108" aria-hidden="true"><circle cx="54" cy="54" r="46" fill="none" stroke="#e8ecf6" stroke-width="8"/><circle cx="54" cy="54" r="46" fill="none" stroke="${percent ? "#3159ed" : "transparent"}" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="${percent} 100" transform="rotate(-90 54 54)"/><circle cx="54" cy="8" r="3.6" fill="#3962ef"/></svg>
      <div><strong>${percent}<small>%</small></strong><span>总完成度</span></div></div>
      <div class="metric-pair"><div><strong>${count}<em> / ${lessons.length}</em></strong><span>已完成课程</span></div><div><strong>${written()}<em> 篇</em></strong><span>我的练习</span></div></div></div></section>`;
  }
  function stageCard(stage, i) {
    const items = moduleLessons(i);
    const count = items.filter((l) => record("lesson", l.id).done).length;
    return `<a href="#lessons/${i + 1}" class="stage-card panel ${stage.tone}">
      <div class="stage-art"><img alt="" src="${asset(stage.image)}"><span class="stage-tag">阶段 <b>${pad(i + 1)}</b></span></div>
      <div class="stage-info"><h3>${stage.name}</h3><p>${stage.line}</p><div class="stage-meta"><span>${icon("book", 15)}${items.length} 节课</span><i></i><span>${icon("clock", 15)}约 ${items.reduce((n, l) => n + l.minutes, 0)} 分钟</span>${count ? `<b class="tiny-progress">${count}/2</b>` : ""}</div></div>
      </a>`;
  }
  function caseCard(c, compact = false) {
    const [symbol, tone] = caseLooks[c.id] || ["file", "mint"];
    const r = record("case", c.id);
    return `<a class="case-card panel ${compact ? "compact" : ""}" href="#case/${c.id}"><div class="case-label"><span class="icon-tile ${tone}">${icon(symbol, 22)}</span><span class="muted">${escape(c.category)}</span></div><h3>${escape(c.title)}</h3>${compact ? "" : `<p>${escape(c.scenario)}</p>`}<span class="case-foot">${r.done ? icon("checkCircle", 15) + "已完成" : icon("pen", 15) + (r.draft ? "继续改写" : "动手写一写")}</span></a>`;
  }
  function homePage() {
    const l = nextLesson(),
      index = lessons.indexOf(l),
      r = record("lesson", l.id);
    const fresh = studied() === 0 && !state.lastLesson;
    const finished = studied() === lessons.length;
    const badge = finished ? "全部课程已完成" : fresh ? "新手第一课" : "当前课程";
    const title =
      index === 0 ? '写好<span class="hero-you">你的</span>第一条<br>AI 提示词' : escape(l.title);
    const sub = index === 0 ? "把一句模糊的想法，变成 AI 能执行的任务。" : escape(l.summary);
    const button = finished
      ? "回顾第一课"
      : !fresh && (r.unlocked || r.draft || state.lastLesson === l.id)
        ? "继续学习"
        : "开始学习";
    return `${pageTitle("学习总览", "跟着课程一步步练，把想法写成清晰、好用的提示词。", `<span class="date-chip">${icon("calendar", 16)}${dayLabel()}</span>`)}
      <div class="dashboard-hero"><section class="hero"><div class="hero-grid" aria-hidden="true"></div><span class="hero-cross c1" aria-hidden="true"></span><span class="hero-cross c2" aria-hidden="true"></span><span class="hero-cross c3" aria-hidden="true"></span>
      <div class="hero-art" aria-hidden="true"><img src="${asset("studio-computer.svg")}" alt="" fetchpriority="high"></div><div class="hero-content">
      <div class="hero-label"><span>${icon("compass", 14)}${badge}</span><b>LESSON ${pad(index + 1)} / ${pad(lessons.length)}</b></div><h2>${title}</h2><p>${sub}</p><div class="hero-actions"><a class="button hero-start" href="#lesson/${l.id}${finished ? "/1" : ""}">${icon("play", 15)}${button}</a><span>${icon("clock", 14)}约 ${l.minutes} 分钟</span></div></div></section>
      ${progressPanel()}</div>
      <section class="page-section">${sectionHead("学习路径", "从基础表达，到独立验证和改进。", "#lessons", "全部课程")}<div class="stage-grid">${stages.map(stageCard).join("")}</div></section>
      <section class="page-section">${sectionHead("实战案例", "换一个真实情境，试试刚学会的方法。", "#cases", "全部案例")}<div class="case-grid">${cases.map((c) => caseCard(c, true)).join("")}</div></section>`;
  }
  function lessonStatus(l) {
    const r = record("lesson", l.id);
    return r.done
      ? ["complete", "已完成"]
      : r.unlocked || r.updated
        ? ["running", "学习中"]
        : ["new", "未开始"];
  }
  function lessonRow(l) {
    const i = lessons.indexOf(l),
      [style, label] = lessonStatus(l);
    return `<a class="lesson-row" href="#lesson/${l.id}"><div class="lesson-number">${pad(i + 1)}</div><div class="row-content"><h3>${escape(l.title)}</h3><p>${escape(l.summary)}</p></div><span class="row-time">${icon("clock", 15)}${l.minutes} 分钟</span><span class="status ${style}">${label}</span></a>`;
  }
  function lessonsPage() {
    const idx = Number(current.filter);
    const chosen = idx >= 1 && idx <= stages.length ? idx : 0;
    return `${pageTitle("课程目录", `3 个阶段，${lessons.length} 节引导课程。每节完成一份自己的提示词。`)}
      <nav class="tabs" aria-label="课程阶段">${["全部课程", ...stages.map((x) => x.name)].map((x, i) => `<a class="${i === chosen ? "selected" : ""}" href="#lessons${i ? "/" + i : ""}"${i === chosen ? ' aria-current="true"' : ""}>${x}</a>`).join("")}</nav>
      <div class="catalog">${stages.map((s, i) => (chosen && chosen !== i + 1 ? "" : `<section class="catalog-section panel"><div class="catalog-band ${s.tone}"><span class="icon-tile">${icon(s.symbol, 22)}</span><div><span class="catalog-kicker">阶段 ${pad(i + 1)}</span><h2>${s.name}</h2></div><span class="catalog-count">${moduleLessons(i).length} 节课</span></div>${moduleLessons(i).map(lessonRow).join("")}</section>`)).join("")}</div>`;
  }
  function casesPage() {
    return `${pageTitle("案例练习", "把课程方法用到一个完整任务中，从阅读材料、独立改写到核对结果。")}<div class="case-grid full">${cases.map((c) => caseCard(c)).join("")}</div>`;
  }
  function notebookPage() {
    const filter = ["done", "draft"].includes(current.filter) ? current.filter : "all";
    const items = [
      ...lessons.map((item) => ({ kind: "lesson", item })),
      ...cases.map((item) => ({ kind: "case", item })),
    ]
      .map((v) => ({ ...v, r: record(v.kind, v.item.id) }))
      .filter((v) => v.r.draft?.trim() || v.r.done)
      .sort((a, b) => (b.r.updated || 0) - (a.r.updated || 0));
    const visible = items.filter((v) => filter === "all" || (filter === "done" ? v.r.done : !v.r.done));
    const tabs = [
      ["all", "全部"],
      ["draft", "草稿"],
      ["done", "已完成"],
    ];
    return `${pageTitle("我的练习", "在这里找回自己的初稿和修改稿，继续练习或复制到常用的 AI 对话中。")}
      <nav class="tabs" aria-label="练习状态">${tabs.map(([id, label]) => `<a class="${id === filter ? "selected" : ""}" href="#notebook${id === "all" ? "" : "/" + id}">${label}</a>`).join("")}</nav>
      ${
        visible.length
          ? `<div class="records">${visible.map(({ item, kind, r }) => `<article class="record-card panel"><div class="record-top"><span class="record-kind">${icon(kind === "lesson" ? "book" : "flask", 16)}${kind === "lesson" ? "课程练习" : "独立案例"}</span><span class="status ${r.done ? "complete" : "running"}">${r.done ? "已完成" : "草稿"}</span></div><h3><a href="#${kind}/${item.id}">${escape(item.title)}</a></h3><p class="record-excerpt">${escape(r.finalText || r.revision || r.draft)}</p><div class="record-foot"><span>${dateLabel(r.updated)}</span><a class="text-link" href="#${kind}/${item.id}">${r.done ? "查看作品" : "继续练习"}</a></div></article>`).join("")}</div>`
          : `<div class="empty-state panel"><span class="empty-icon">${icon("notebook", 35)}</span><h2>${items.length ? "这里暂时没有这类练习" : "你的练习会收在这里"}</h2><p>${items.length ? "切换上方选项，可以查看其他草稿或作品。" : "在课程或案例里写下第一版提示词，就可以随时回来继续。"}</p><a class="button primary" href="${items.length ? "#notebook" : "#lesson/" + nextLesson().id}">${items.length ? "查看全部练习" : "进入课程"}</a></div>`
      }`;
  }
  function sourcesPage() {
    return `${pageTitle("参考资料", "课程选取了三家模型厂商的官方指南，下面列出了每条建议如何改写成练习。")}
      <div class="source-list">${sources
        .map((s) => {
          const relevant = lessons.filter((l) => l.sourceIds.includes(s.id));
          const brand = s.publisher === "OpenAI" ? "O" : s.publisher === "Google" ? "G" : "A";
          return `<article class="source-card panel" id="source-${escape(s.id)}"><div class="source-top"><span class="source-brand ${brand}">${brand}</span><div><small>${escape(s.publisher)}</small><h2>${escape(s.title)}</h2></div></div><dl><dt>原文要点</dt><dd>${escape(s.takeaway)}</dd><dt>课程改编</dt><dd>${escape(s.adaptation)}</dd></dl><div class="source-foot"><div class="lesson-links">${relevant.map((l) => `<a href="#lesson/${l.id}">第 ${lessons.indexOf(l) + 1} 课</a>`).join("")}</div><a class="text-link" target="_blank" rel="noopener noreferrer" href="${escape(s.url)}">阅读原文${icon("external", 15)}</a></div></article>`;
        })
        .join("")}</div>
      <section class="art-study panel"><div class="art-study-img"><img src="${asset("studio-computer.svg")}" alt="米白色电脑，紫色屏幕上有终端符号。"></div><div><span class="step-kicker">实作案例 · 图像提示词</span><h2>怎样描述首页的电脑插图？</h2><p>这张插图由 SVG 基本图形绘制。试着向设计搭档描述主体、配色和阅读距离，再检查小屏幕上能否看清两个终端符号。</p><details class="disclosure"><summary>英文描述示例</summary><div><p lang="en">Draw a cream computer with a violet screen, dark outlines and a wide keyboard. Keep the screen legible at thumbnail size with only a white chevron and an underscore.</p></div></details></div></section>`;
  }
  const context = {
    icon,
    escape,
    pad,
    lessons,
    cases,
    sources,
    stages,
    record,
    amend,
    notify,
    go,
    navigationFor,
    pageTitle,
    caseLooks,
  };
  const trainer = window.createTrainer(context);
  function render(focus = false) {
    closeMenu();
    current = route();
    if (isTrainer()) {
      const previous = record(current.page, current.item.id);
      if (
        !current.done &&
        (previous.step !== current.step ||
          (current.page === "lesson" && state.lastLesson !== current.item.id))
      ) {
        amend(current.page, current.item.id, { step: current.step });
      }
    }
    sideNavigation(current.page);
    const pages = {
      home: homePage,
      lessons: lessonsPage,
      cases: casesPage,
      notebook: notebookPage,
      sources: sourcesPage,
    };
    $("#main").innerHTML = isTrainer() ? trainer.show(current) : pages[current.page]();
    $("#main").classList.toggle("in-trainer", isTrainer());
    const title = isTrainer() ? current.item.title : nav.find((n) => n.id === current.page).label;
    document.title = title + " · 提示词工坊";
    if (focus) {
      $("#main").focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }
  function refreshTrainer() {
    $("#main").innerHTML = trainer.show(current);
  }
  function closeMenu() {
    document.body.classList.remove("menu-open");
    $(".scrim").hidden = true;
    $(".menu-button")?.setAttribute("aria-expanded", "false");
    if (matchMedia("(max-width: 760px)").matches) $("#sidebar").inert = true;
  }
  function showGuide() {
    const d = $("#guide");
    d.innerHTML = `<div class="dialog-title"><span class="icon-tile blue">${icon("compass", 24)}</span><button class="icon-btn" data-action="guide-close" aria-label="关闭指南">${icon("close")}</button></div><h2>怎样使用提示词工坊</h2><ol class="guide-steps"><li><strong>从第一课开始</strong><p>先读方法，再并排看初稿、改写和示例回答。</p></li><li><strong>写自己的提示词</strong><p>用任务材料写初稿。应用按本课要点查找相关表述，给你修改线索。</p></li><li><strong>修改并验证</strong><p>复核终稿，也可以复制到常用的 AI 对话中试用，把实际回答贴回来。</p></li></ol><div class="small-note">${icon("notebook", 17)}草稿和进度保存在当前设备的应用或浏览器中。</div><button class="button primary" data-action="guide-close">知道了</button>`;
    d.setAttribute("aria-label", "使用指南");
    d.showModal();
  }
  async function copyText(value) {
    if (!value) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard");
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.className = "copy-buffer";
      textarea.value = value;
      document.body.append(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      textarea.remove();
      if (!ok) {
        notify("可以长按或选中文字复制。");
        return;
      }
    }
    notify("提示词已复制");
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest(".skip-link")) {
      event.preventDefault();
      $("#main").focus();
      return;
    }
    if (event.target.closest("#sidebar a")) closeMenu();
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "menu-open") {
      $("#sidebar").inert = false;
      document.body.classList.add("menu-open");
      $(".scrim").hidden = false;
      target.setAttribute("aria-expanded", "true");
      $("#sidebar .active")?.focus();
    } else if (action === "menu-close") {
      closeMenu();
      $(".menu-button")?.focus();
    } else if (action === "guide") showGuide();
    else if (action === "guide-close") $("#guide").close();
    else if (isTrainer()) trainer.act(action, current, target, refreshTrainer, copyText);
  });
  document.addEventListener("input", (event) => {
    if (isTrainer()) trainer.input(current, event.target);
  });
  document.addEventListener("change", (event) => {
    if (isTrainer()) trainer.change(current, event.target);
  });
  $("#guide").addEventListener("click", (ev) => {
    if (ev.target === $("#guide")) $("#guide").close();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && document.body.classList.contains("menu-open")) {
      closeMenu();
      $(".menu-button")?.focus();
    }
    if (ev.key === "Tab" && document.body.classList.contains("menu-open")) {
      const links = Array.from($("#sidebar").querySelectorAll("a"));
      if (ev.shiftKey && document.activeElement === links[0]) {
        ev.preventDefault();
        links.at(-1).focus();
      } else if (!ev.shiftKey && document.activeElement === links.at(-1)) {
        ev.preventDefault();
        links[0].focus();
      }
    }
  });
  matchMedia("(max-width: 760px)").addEventListener("change", (event) => {
    closeMenu();
    $("#sidebar").inert = event.matches;
  });
  window.addEventListener("hashchange", () => render(true));
  window.addEventListener("storage", (ev) => {
    if (ev.key === key) {
      state = readData();
      if (!isTrainer()) render();
    }
  });
  window.studioNativeBack = () => {
    if ($("#guide").open) {
      $("#guide").close();
      return true;
    }
    if (document.body.classList.contains("menu-open")) {
      closeMenu();
      return true;
    }
    if (isTrainer()) {
      const first = isCase() ? 2 : 0;
      if (!current.done && current.step > first)
        go("#" + current.page + "/" + current.item.id + "/" + current.step);
      else go(isCase() ? "#cases" : "#lessons");
      return true;
    }
    if (current.page !== "home") {
      go("#home");
      return true;
    }
    return false;
  };
  render();
})();
