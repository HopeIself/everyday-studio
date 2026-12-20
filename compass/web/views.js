"use strict";

const NAV = [
  { id: "home", name: "训练工作台", short: "工作台", icon: "grid" },
  { id: "route", name: "成长路线", short: "路线", icon: "route" },
  { id: "skills", name: "能力图谱", short: "能力", icon: "radar" },
  { id: "journal", name: "训练手记", short: "手记", icon: "book" },
];
const PROMPTS = ["没有设备，怎么开始？", "怎样积累项目经验？"];
const navItem = (item, active, mobile = false) =>
  `<a href="#${item.id}" class="nav-item ${active === item.id ? "active" : ""}" ${active === item.id ? 'aria-current="page"' : ""}>${icon(item.icon, 20)}<span>${mobile ? item.short : item.name}</span></a>`;
const chip = (symbol, text) => `<span class="meta-chip">${icon(symbol, 14)}${esc(text)}</span>`;
const actionLink = (action, label, id = "") =>
  `<button class="text-btn" data-action="${action}" data-id="${esc(id)}">${esc(label)} ${icon("arrow", 15)}</button>`;
const panelHead = (title, right = "") => `<div class="section-head"><h2>${title}</h2>${right}</div>`;
function shell(page, content, storageIssue) {
  const active = page === "train" ? "" : page,
    name = NAV.find((x) => x.id === page)?.name || "训练现场";
  return `<div class="shell"><aside class="sidebar"><a class="brand" href="#home" aria-label="${APP_NAME}首页"><img src="assets/robot.svg" alt=""><span><strong>${APP_NAME}</strong><small lang="en">ROBOTICS COMPASS</small></span></a>
    <div class="nav-label">个人训练</div><nav class="primary-nav" aria-label="主导航">${NAV.map((n) => navItem(n, active)).join("")}</nav>
    <div class="side-bottom"><button class="profile-link" data-action="background">${icon("users", 19)}我的背景</button><button class="profile-link" data-action="settings">${icon("settings", 19)}训练设置</button><div class="workspace"><span class="workspace-mark">${icon("stack", 19)}</span><span><strong>个人工作区</strong><small><i class="status-dot"></i> 本机存储</small></span></div></div></aside>
    <div class="main-shell"><header class="topbar"><div class="breadcrumbs"><span class="desktop-crumb">${icon("grid", 15)} 个人工作区</span><span class="slash desktop-crumb">/</span><a class="mini-brand" href="#home" aria-label="${APP_NAME}首页"><img src="assets/robot.svg" alt="">${APP_NAME}</a><span class="current-crumb">${name}</span></div><div class="top-actions"><span class="save-badge ${storageIssue ? "issue" : ""}"><i class="status-dot"></i>${storageIssue ? "存储需检查" : "本地模式"}</span><button class="icon-btn mobile-settings" data-action="settings" aria-label="训练设置">${icon("settings", 19)}</button></div></header>
    <main id="main" class="main" tabindex="-1">${content}</main></div><nav class="bottom-nav" aria-label="移动主导航">${NAV.map((n) => navItem(n, active, true)).join("")}</nav></div>`;
}
function pageHeading(title, sub, right = "") {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${esc(sub)}</p></div>${right}</div>`;
}
function tagsFor(item, profile) {
  return (
    chip("clock", profile.minutes + " 分钟") +
    chip(
      profile.gear === "desk" ? "pages" : "monitor",
      profile.gear === "desk" ? "无需设备" : EQUIPMENT[profile.gear],
    )
  );
}
function caseFeature(item, state) {
  const skill = SKILL_BY_ID[item.skill],
    open = latestOpen(state),
    resuming = Object.hasOwn(state.drafts, item.id);
  return `<article class="card focus-card"><div class="focus-upper"><span class="task-icon ${skill.color}">${icon(skill.icon, 27)}</span><span class="skill-badge"><i></i>${skill.name}</span></div>
    <div class="stage-label">阶段 ${pad(item.stage + 1)} <span>/</span> ${STAGES[item.stage].name}</div><h3>${item.title}</h3><p class="case-desc">${esc(open?.caseId === item.id && open.next ? "上次留下的问题：" + open.next : item.intro)}</p>
    <div class="meta-line">${tagsFor(item, state.drafts[item.id] || state.profile)}</div><div class="focus-foot"><button class="btn primary" data-action="train" data-id="${item.id}">${resuming ? "继续训练" : open?.caseId === item.id ? "继续验证" : "开始训练"} ${icon("arrow", 16)}</button><span class="focus-foot-label">${icon("pen", 14)} 产出一份训练手记</span></div></article>`;
}
function homeView(state, ui) {
  const item = CASE_BY_ID[ui.pick] || pick(state, { background: backgroundInfo.snapshot }),
    counts = skillCounts(state);
  const touched = Object.values(counts).filter(Boolean).length,
    d = new Date();
  const stage = stageOf(state),
    complete = doneSet(state);
  return (
    pageHeading(
      "训练工作台",
      "把对未来的疑问，变成今天能验证的一步。",
      `<div class="date-line">${icon("calendar", 16)}${esc(dateText(d, true))}</div>`,
    ) +
    `<section class="hero"><img class="hero-art" src="assets/robot.svg" alt=""><div class="hero-content"><span class="hero-kicker">${icon("compass", 16)}方向指南</span>
    <h2>未来的路怎么走<span>？</span></h2><p>说说你的困惑、手头的设备，或今天可用的时间。</p>
    <form id="ask-form" class="ask-form"><label class="sr-only" for="ask">向方向指南提问</label><input id="ask" maxlength="360" autocomplete="off" required placeholder="我只有 15 分钟，能练什么？"><button type="submit" title="获取方向建议" aria-label="获取方向建议">${icon("arrow", 21)}</button></form>
    <div class="quick-asks">${PROMPTS.map((q) => `<button data-action="ask-prompt" data-id="${esc(q)}">${q} ${icon("upRight", 11)}</button>`).join("")}<button data-action="background">${icon("users", 12)} 我的背景</button></div></div></section>
    <div class="dashboard-grid"><section>${panelHead("今日训练", `<button class="text-btn quiet" data-action="switch">${icon("switch", 15)} 换一个</button>`)}${caseFeature(item, state)}</section>
    <section>${panelHead("能力图谱", actionLink("go", "查看图谱", "skills"))}<div class="card radar-card"><div class="radar-top"><span class="chart-legend"><i></i> 我的练习覆盖</span><span class="fraction"><b>${touched}</b> / 6 <small>项</small></span></div>${radarChart(state)}<div class="radar-foot">${touched ? "已在 " + touched + " 个维度留下训练记录" : "完成首篇手记，点亮第一个能力维度"}</div></div></section></div>
    <section class="route-preview">${panelHead("成长路线", actionLink("go", "查看路线", "route"))}<div class="card route-strip">${STAGES.map(
      (s, i) => {
        const all = CASES.filter((c) => c.stage === i),
          num = all.filter((c) => complete.has(c.id)).length;
        return `<button class="stage-stop ${i === stage ? "current" : num === all.length ? "complete" : ""}" data-action="stage" data-id="${i}"><span class="stop-node">${num === all.length ? icon("check", 14) : pad(i + 1)}</span><span><strong>${s.name}</strong><small>${num} / ${all.length} 项已验证</small></span></button>`;
      },
    ).join("")}</div></section>`
  );
}
function caseRow(item, state) {
  const done = doneSet(state).has(item.id),
    draft = Object.hasOwn(state.drafts, item.id),
    attempted = state.logs.some((l) => l.caseId === item.id),
    s = SKILL_BY_ID[item.skill];
  return `<button class="case-row" data-action="train" data-id="${item.id}"><span class="small-icon ${s.color}">${icon(s.icon, 20)}</span><span class="row-copy"><strong>${item.title}</strong><small>${s.name} · ${done ? "已验证" : draft ? "有草稿" : attempted ? "待验证" : "可开始"}</small></span>${icon(done ? "check" : "chevron", 17)}</button>`;
}
function routeView(state, ui) {
  const idx = ui.stage ?? Math.max(0, stageOf(state)),
    done = doneSet(state),
    active = stageOf(state),
    t = TRACKS[state.profile.track];
  const entries = CASES.filter((c) => c.stage === idx);
  return (
    pageHeading(
      "成长路线",
      "沿着一次真实项目的工作顺序，逐步积累可展示的证据。",
      `<button class="btn outline" data-action="settings">${icon("settings", 16)} 调整方向</button>`,
    ) +
    `<div class="route-summary card"><span class="tile-icon">${icon("route", 26)}</span><div><span class="stage-label">当前探索方向</span><h2>${t.path}</h2><p>${t.target}</p></div><div class="route-total"><b>${done.size}</b><span> / ${CASES.length}</span><small>已验证案例</small></div></div>
    <div class="split-view"><section>${panelHead("四个实践阶段")}<div class="card phase-list">${STAGES.map(
      (s, i) => {
        const entries = CASES.filter((c) => c.stage === i),
          n = entries.filter((c) => done.has(c.id)).length;
        return `<button data-action="select-stage" data-id="${i}" class="phase-row ${i === idx ? "selected" : ""}" aria-pressed="${i === idx}"><span class="phase-num">${pad(i + 1)}</span><span class="row-copy"><strong>${s.name}</strong><small>${i === active ? "当前阶段 · " : ""}${n} / ${entries.length} 项已验证</small></span>${icon("chevron", 16)}</button>`;
      },
    ).join("")}</div></section>
    <section>${panelHead("阶段训练")}<div class="card detail-panel"><div class="stage-label">阶段 ${pad(idx + 1)}</div><h2>${STAGES[idx].name}</h2><p>${STAGES[idx].goal}</p><div class="case-list">${entries.map((c) => caseRow(c, state)).join("")}</div></div></section></div>`
  );
}
function skillsView(state, ui) {
  const counts = skillCounts(state),
    skill = SKILL_BY_ID[ui.skill] || SKILLS[0],
    cases = CASES.filter((c) => c.skill === skill.id);
  return (
    pageHeading("能力图谱", "查看你亲自练过哪些判断，以及每个维度留下了哪些证据。") +
    `<div class="split-view skills-view"><section class="card chart-panel"><div class="card-title">${icon("radar", 20)}<h2>六维练习覆盖</h2></div>${radarChart(state, true)}<p class="chart-note">每个维度按已记录的不同案例数计算。重复练习保留在手记中。</p><div class="skill-select">${SKILLS.map((s) => `<button data-action="skill" data-id="${s.id}" aria-pressed="${s.id === skill.id}" class="${s.id === skill.id ? "selected" : ""}">${icon(s.icon, 15)}${s.name}<b>${counts[s.id]}</b></button>`).join("")}</div></section>
    <section class="card detail-panel"><span class="task-icon ${skill.color}">${icon(skill.icon, 26)}</span><h2>${skill.name}</h2><p>${skill.desc}</p><div class="detail-stat"><b>${counts[skill.id]}</b> / ${cases.length} 个案例有训练记录</div><div class="case-list">${cases.map((c) => caseRow(c, state)).join("")}</div></section></div>`
  );
}
function journalView(state, ui) {
  const isQ = ui.journal === "questions",
    isDraft = ui.journal === "drafts",
    query = ui.query.trim().toLowerCase();
  const rows = isDraft
    ? Object.values(state.drafts).sort((a, b) => b.updatedAt - a.updatedAt)
    : isQ
      ? state.questions
      : state.logs;
  const filtered = rows.filter((v) =>
    [v.text, CASE_BY_ID[v.caseId].title, v.observation, v.decision, v.next].some((s) =>
      String(s || "")
        .toLowerCase()
        .includes(query),
    ),
  );
  const tabs = [
    ["logs", "练习手记", state.logs.length],
    ["questions", "方向问答", state.questions.length],
    ["drafts", "草稿", Object.keys(state.drafts).length],
  ];
  return (
    pageHeading(
      "训练手记",
      "保留自己的问题、观察和判断，回来时能从上次停下的地方继续。",
      `<button class="btn outline" data-action="settings">${icon("folder", 16)} 数据管理</button>`,
    ) +
    `<div class="journal-tools"><div class="tabs" role="group" aria-label="记录类型">${tabs.map(([id, name, count]) => `<button data-action="journal-tab" data-id="${id}" aria-pressed="${ui.journal === id}" class="${ui.journal === id ? "selected" : ""}">${name} <small>${count}</small></button>`).join("")}</div><label class="search-field">${icon("search", 16)}<input id="journal-search" value="${esc(ui.query)}" maxlength="100" placeholder="搜索记录" aria-label="搜索记录"></label></div>
    <div class="journal-list">${
      filtered.length
        ? filtered
            .map((v) => {
              const c = CASE_BY_ID[v.caseId],
                s = SKILL_BY_ID[c.skill];
              return `<button class="card journal-entry" data-action="${isDraft ? "train" : isQ ? "past-answer" : "log"}" data-id="${esc(isDraft ? v.caseId : v.id)}"><span class="small-icon ${isQ ? "sage" : s.color}">${icon(isQ ? "compass" : s.icon, 21)}</span><span class="journal-copy"><small>${dateText(v.at || v.updatedAt)} · ${isQ ? "方向问答" : s.name}</small><strong>${esc(isQ ? v.text : c.title)}</strong><span>${esc(isQ ? "建议练习 · " + c.title : v.observation || "继续填写观察与判断")}</span></span><span class="entry-status">${isDraft ? "草稿" : isQ ? "查看建议" : RESULTS[v.result]}</span>${icon("chevron", 17)}</button>`;
            })
            .join("")
        : `<div class="card empty"><span class="empty-art">${icon(isQ ? "compass" : isDraft ? "pen" : "book", 37)}</span><h2>${query ? "没有找到符合的记录" : isQ ? "还没有方向问答" : isDraft ? "还没有训练草稿" : "写下你的第一篇手记"}</h2><p>${query ? "换个关键词，或清空搜索框。" : isQ ? "工作台上的提问和建议会保存在这里。" : isDraft ? "进入案例并填写内容后，草稿会自动保存。" : "从一个案例开始，把观察到的事实和你作出的判断留下来。"}</p>${query ? "" : `<button class="btn primary" data-action="${isQ ? "go" : "train"}" data-id="${isQ ? "home" : pick(state).id}">${isQ ? "去提问" : "开始一次训练"} ${icon("arrow", 16)}</button>`}</div>`
    }</div>`
  );
}
function trainView(state, item, ctx, form) {
  const s = SKILL_BY_ID[item.skill],
    steps = sessionSteps(item, ctx.minutes);
  const personal =
    (ui.session?.caseId === item.id && ui.session.personal) ||
    personalAdvice(backgroundInfo.snapshot, item, "", ctx.minutes);
  return `<button class="text-btn back-link" data-action="leave-train">${icon("back", 16)} 返回<span>${esc(NAV.find((n) => n.id === ui.returnPage)?.name || "训练工作台")}</span></button>
    ${pageHeading(item.title, item.intro)}<div class="session-meta">${chip(s.icon, s.name)}${tagsFor(item, ctx)}</div>
    <div class="training-grid"><div class="train-left"><section class="card task-panel"><div class="card-title">${icon("pages", 20)}<h2>现场材料</h2><span class="sub-tag">模拟案例</span></div><p>${gearNote(ctx.gear)}</p>
    <div class="table-wrap"><table><thead><tr>${item.columns.map((h) => "<th>" + esc(h) + "</th>").join("")}</tr></thead><tbody>${item.rows.map((r) => "<tr>" + r.map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>").join("")}</tbody></table></div></section>
    <section class="card task-panel"><div class="card-title">${icon("list", 20)}<h2>动手步骤</h2></div><ol class="steps">${steps.map((step, i) => `<li><span>${pad(i + 1)}</span><div>${esc(step)}</div></li>`).join("")}</ol><div class="deliverable"><strong>${icon("flag", 15)} 本次产出</strong><p>${ctx.minutes <= 7 ? "一条可核对的观察和一个暂定判断。" : item.output}</p></div>
    ${personal ? personalAdviceView(personal) : ""}${item.source ? `<a class="source-link" href="${SOURCES[item.source].url}" target="_blank" rel="noopener">${esc(SOURCES[item.source].name)} ${icon("upRight", 12)}</a>` : ""}</section></div>
    <section class="card evidence-panel"><div class="card-title">${icon("pen", 20)}<h2>我的训练手记</h2></div><p class="muted">可以随时离开，填写的内容会自动存为草稿。</p><form id="evidence-form">
    ${field("observation", "我观察到什么", "引用材料中的试次、数字，或自己的现场记录。", form.observation, true)}
    ${field("decision", "我的判断与依据", "我目前认为……，依据是……", form.decision, true)}
    <fieldset><legend>这次验证的结果</legend><div class="outcome-options">${Object.entries(RESULTS)
      .map(
        ([id, label]) =>
          `<label><input type="radio" name="result" value="${id}" required ${form.result === id ? "checked" : ""}><span>${label}</span></label>`,
      )
      .join("")}</div></fieldset>
    ${field("next", "下一步要验证什么", "下次我会固定哪个条件，再观察什么？", form.next, false)}
    <button type="submit" class="btn primary full">${icon("check", 17)} 保存训练手记</button></form></section></div>`;
}
function field(id, label, placeholder, value, required) {
  return `<label class="form-label" for="${id}">${label}${required ? "" : "<small>选填</small>"}</label><textarea id="${id}" name="${id}" rows="3" maxlength="2400" ${required ? "required" : ""} placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
}
function dialog(title, content, cls = "") {
  return `<div class="scrim"><section class="dialog ${cls}" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><header class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="关闭">${icon("close", 19)}</button></header><div class="dialog-body">${content}</div></section></div>`;
}
function answerView(q) {
  const item = CASE_BY_ID[q.caseId],
    s = SKILL_BY_ID[item.skill],
    intent = INTENTS[q.intent],
    target = TRACKS[q.track];
  const choices =
    q.intent === "clarify"
      ? `<div class="clarify"><span>现在最想解决哪件事？</span>${[
          ["route", "选方向"],
          ["stuck", "排查问题"],
          ["proof", "积累作品"],
        ]
          .map(
            ([k, v]) =>
              `<button class="btn outline compact" data-action="clarify" data-id="${k}">${v}</button>`,
          )
          .join("")}</div>`
      : "";
  return dialog(
    "方向指南",
    `<div class="question-quote">${icon("chat", 19)}<p>${esc(q.text)}</p></div><span class="stage-label">${intent.label} · 本地案例建议</span><h3 class="answer-lead">${intent.lead}</h3>${choices}
    <div class="answer-track"><div><i>1</i><section><small>今天 · ${q.minutes} 分钟 · ${EQUIPMENT[q.gear]}</small><h4>${item.title}</h4><p>${sessionSteps(item, q.minutes)[0]}</p></section></div>
    <div><i>2</i><section><small>练完后 · 留下证据</small><h4>${s.name}</h4><p>${q.minutes <= 7 ? "留下一条可核对的观察和自己的暂定判断。" : item.output}</p></section></div>
    <div><i>3</i><section><small>再往前 · ${target.path}</small><p>${target.target}</p></section></div></div>
    ${q.personal ? personalAdviceView(q.personal) : ""}
    ${q.basis ? `<div class="answer-basis"><strong>推荐依据</strong><p>${esc(q.basis)}</p></div>` : ""}
    <div class="dialog-actions"><button class="btn primary" data-action="answer-train" data-id="${esc(q.id)}">开始这项训练 ${icon("arrow", 16)}</button><button class="btn outline" data-action="answer-route" data-id="${item.stage}">看成长路线</button></div>`,
  );
}
function logView(log) {
  const c = CASE_BY_ID[log.caseId];
  return dialog(
    "训练手记",
    `<span class="stage-label">${esc(dateText(log.at, true))}</span><h3 class="dialog-hero-title">${c.title}</h3><div class="meta-line">${chip(SKILL_BY_ID[c.skill].icon, SKILL_BY_ID[c.skill].name)}${chip("check", RESULTS[log.result])}${chip("clock", "计划 " + log.minutes + " 分钟")}${chip("pages", EQUIPMENT[log.gear])}</div>
    ${[
      ["我观察到什么", log.observation],
      ["我的判断与依据", log.decision],
      ["下一步要验证什么", log.next],
    ]
      .filter(([, v]) => v)
      .map(([label, v]) => `<div class="written"><h4>${label}</h4><p>${esc(v)}</p></div>`)
      .join(
        "",
      )}<div class="dialog-actions"><button class="btn primary" data-action="train" data-id="${c.id}">再练一次 ${icon("arrow", 16)}</button></div>`,
  );
}
function settingsView(state) {
  const p = state.profile;
  const opts = (obj, sel) =>
    Object.entries(obj)
      .map(
        ([k, v]) =>
          `<option value="${esc(k)}" ${String(sel) === k ? "selected" : ""}>${esc(typeof v === "string" ? v : v.name)}</option>`,
      )
      .join("");
  const minuteOptions = Object.fromEntries(
    [...new Set([5, 15, 30, 45, p.minutes])].sort((a, b) => a - b).map((m) => [m, m + " 分钟"]),
  );
  return dialog(
    "训练设置",
    `<form id="settings-form"><div class="setting-row"><label for="track"><strong>探索方向</strong><small>影响工作台优先推荐的案例</small></label><select name="track" id="track">${opts(TRACKS, p.track)}</select></div>
    <div class="setting-row"><label for="gear"><strong>手头的条件</strong><small>决定训练材料和延伸方式</small></label><select name="gear" id="gear">${opts(EQUIPMENT, p.gear)}</select></div>
    <div class="setting-row"><label for="minutes"><strong>每次可用时间</strong><small>用于安排练习步骤</small></label><select name="minutes" id="minutes">${opts(minuteOptions, p.minutes)}</select></div>
    <button type="submit" class="btn primary full">保存训练设置</button></form><div class="data-tools"><button class="btn outline" data-action="background">${icon("users", 16)} 我的背景与自选笔记</button></div><div class="data-tools"><h3>数据迁移</h3><p>记录保存在当前设备。可用 JSON 备份在电脑与手机间合并手记、问答、草稿和训练设置。</p><div class="dialog-actions"><button data-action="export" class="btn outline">${icon("download", 16)} 导出备份</button><button data-action="import" class="btn outline">${icon("upload", 16)} 导入合并</button></div><input type="file" id="backup-file" accept=".json,application/json" hidden></div>`,
  );
}
