const courseEdition = "四年级上册";
(function initializeGarden() {
  "use strict";
  const paths = {
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16.1 7.9-2.5 5.7-5.7 2.5 2.5-5.7z"/>',
    book: '<path d="M3 5c3-1 6.8-.8 9 1.1 2.2-1.9 6-2.1 9-1.1v14c-3.3-.9-6.8-.6-9 1-2.2-1.6-5.7-1.9-9-1zM12 6v14"/>',
    sprout: '<path d="M12 21v-8C7 14 3 11 3 6c5 0 9 1 9 7 0-6 3-10 9-10 0 6-4 10-9 10M8 21h8"/>',
    star: '<path d="m12 2.3 3 6.1 6.7 1-4.9 4.7 1.2 6.6-6-3.1-6 3.1 1.2-6.6-4.9-4.7 6.7-1z"/>',
    map: '<path d="m3 5 6-2 6 2 6-2v15l-6 3-6-3-6 2zM9 3v15M15 5v16"/>',
    flag: '<path d="M5 21V4m0 1c5-4 9 3 15-1v10c-6 4-10-3-15 0"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    next: '<path d="m9 6 6 6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    shoe: '<path d="m3 16 1-7 4 2 3-4c1 5 4 7 9 8l1 3H3zm0 5h18m-8-10 2-1m0 4 2-1"/>',
    tick: '<path d="m4 12 5 5L20 6"/>',
    bag: '<rect x="4" y="6" width="16" height="15" rx="4"/><path d="M8 6V5a4 4 0 0 1 8 0v1M4 11h16m-9 0v3h2v-3"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    leaves: '<path d="M4 18c-1-8 5-13 16-13 0 11-6 16-14 13m-3 3L15 10"/>',
    ext: '<path d="M14 3h7v7m0-7-10 10m-1-8H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-4"/>',
    chest:
      '<path fill="#eeb866" d="M3 11V8c0-3 2-5 5-5h8c3 0 5 2 5 5v3z"/><path fill="#d5944a" d="M3 11h18v8c0 1-1 2-2 2H5c-1 0-2-1-2-2z"/><path d="M7 4v7m10-7v7"/><rect x="10" y="10" width="4" height="5" rx="1" fill="#ffe2a6"/>',
    tag: '<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="8" r="1"/>',
  };
  const ico = (name) => `<svg aria-hidden="true" class="ico" viewBox="0 0 24 24">${paths[name]}</svg>`;
  const escapeHtml = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const subjects = {
    chinese: { name: "语文", route: "妙语森林", detail: "字词积累 · 阅读表达" },
    math: { name: "数学", route: "数趣山谷", detail: "数与运算 · 图形推理" },
    english: { name: "英语", route: "英语小镇", detail: "生活词句 · 情景对话" },
    sport: { name: "运动", route: "活力草原", detail: "平衡协调 · 活动身体" },
  };
  const keys = Object.keys(subjects);
  const academic = keys.filter((k) => k !== "sport");
  const nav = {
    home: ["探险营地", "compass"],
    library: ["知识手册", "book"],
    growth: ["成长足迹", "sprout"],
  };
  const view = document.getElementById("view");
  const shell = document.getElementById("shell");
  const play = document.getElementById("play");
  const saveAlert = document.getElementById("save-alert");
  let page = "home",
    filter = "all",
    query = "",
    savedScroll = 0,
    activePlay = false;
  const dailyKey = (d = new Date()) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const progress = window.GardenProgress;
  const warning = "原学习档案暂时无法读取或已在其他页面更改。当前练习只在本次打开期间保留。";
  function showSaveWarning(message) {
    document.getElementById("save-alert-text").textContent = message;
    saveAlert.hidden = false;
  }
  let state = progress.load();
  if (!progress.writable()) showSaveWarning(warning);
  function complete({ subject, answers = [], sportId, treasureIds = [], review = false }) {
    const day = dailyKey();
    const earned =
      subject === "sport" ? 3 : subject === "treasure" ? treasureIds.length : answers.length;
    const entry = {
      day,
      subject,
      ids: sportId ? [sportId] : subject === "treasure" ? treasureIds : answers.map((a) => a.id),
      answers: answers.map((a) => ({ id: a.id, subject: a.subject || subject, correct: !!a.correct })),
      earned,
    };
    if (sportId) entry.sportId = sportId;
    if (subject === "treasure") entry.treasureIds = treasureIds;
    for (const a of entry.answers) {
      if (!a.correct) state.mistakes[a.id] = { subject: a.subject, day };
      else if (review) delete state.mistakes[a.id];
    }
    state.history.push(entry);
    state.stars += earned;
    try {
      if (progress.save(state)) saveAlert.hidden = true;
      else showSaveWarning(warning);
    } catch {
      showSaveWarning("设备存储暂时不可用，这次记录只能保留到关闭应用前。");
    }
    return { earned };
  }
  function today() {
    const h = state.history.filter((e) => e.day === dailyKey());
    return { learn: h.some((e) => e.subject !== "sport"), move: h.some((e) => e.subject === "sport") };
  }
  function nextSubject() {
    const last = { chinese: -1, math: -1, english: -1 };
    state.history.forEach((e, i) => {
      if (academic.includes(e.subject)) last[e.subject] = i;
    });
    return academic.slice().sort((a, b) => last[a] - last[b])[0];
  }
  function renderNav() {
    const html = Object.entries(nav)
      .map(
        ([k, [name, icon]]) =>
          `<button class="navbtn ${page === k ? "active" : ""}" data-page="${k}" ${page === k ? 'aria-current="page"' : ""}>${ico(icon)}<span>${name}</span></button>`,
      )
      .join("");
    for (const n of document.querySelectorAll(".topnav,.bottomnav")) n.innerHTML = html;
    document.getElementById("star-total").textContent = state.stars;
    document.querySelectorAll("[data-icon]").forEach((e) => {
      e.innerHTML = ico(e.dataset.icon);
    });
  }
  function pocket() {
    const n = Object.keys(state.mistakes).length;
    return `<button class="pocket" data-review><span class="pocket-icon">${ico("bag")}</span><span><strong>我的错题本</strong><span class="small-muted">${n ? `${n} 道题等你再试一次` : "暂时没有待复习的题"}</span></span>${ico("next")}</button>`;
  }
  function taskRow(done, subject, icon, label) {
    return `<button class="task ${done ? "done" : ""}" data-start="${subject}"><span class="taskmark">${ico(done ? "tick" : icon)}</span>${label}<span class="task-go">${done ? "已完成" : ico("next")}</span></button>`;
  }
  function home() {
    const flags = today(),
      n = Number(flags.learn) + Number(flags.move),
      date = new Date();
    const cards = keys
      .map(
        (k) =>
          `<button class="route ${k}" data-start="${k}"><img alt="" src="art/${k}.svg"><span class="route-info"><span class="subject-tag">${subjects[k].name}</span><strong>${subjects[k].route}</strong><span class="route-sub">${subjects[k].detail}</span></span><span class="route-go">${ico("arrow")}</span></button>`,
      )
      .join("");
    view.innerHTML = `<section class="hero"><img class="hero-art" src="art/forest.svg" alt=""><div class="hero-copy"><span class="eyebrow">${ico("flag")} ${courseEdition}</span><h1>森林探险营</h1><p>和小狐出发，收集学园印章。</p><button class="cta" data-start="${flags.learn && !flags.move ? "sport" : nextSubject()}">${n === 2 ? "自由探险" : "开始今日探险"} ${ico("arrow")}</button></div></section>
    <div class="home-grid"><section><div class="section-head"><h2>${ico("map")}学科探险</h2><span class="small-muted">选择一条路线出发</span></div><div class="routes">${cards}</div>
    <button class="treasure-entry" data-treasure><span class="treasure-medal">${ico("chest")}</span><span><strong>林间寻宝</strong><small>读线索，在地图上找出宝藏。</small></span><span class="treasure-arrow">去寻宝 ${ico("arrow")}</span></button></section>
    <aside class="home-side"><section class="panel"><div class="daily-head"><h2>${ico("flag")}今日任务</h2><span class="date-tag">${date.getMonth() + 1}月${date.getDate()}日</span></div><p class="progress-label"><b>${n} / 2</b> 项已完成</p><div class="track"><i style="width:${n * 50}%"></i></div>${taskRow(flags.learn, nextSubject(), "book", "完成一轮学习挑战")}${taskRow(flags.move, "sport", "shoe", "完成一次运动挑战")}</section>${pocket()}</aside></div>`;
  }
  function inFilter(subject) {
    return filter === "all" || filter === subject;
  }
  function matches(strings) {
    const q = query.trim().toLowerCase();
    return !q || strings.join(" ").toLowerCase().includes(q);
  }
  function renderLibraryResults() {
    const cards = window.FIELD_NOTES.filter(
      (item) =>
        inFilter(item.subject) &&
        matches([subjects[item.subject].name, item.title, item.body, item.tryIt]),
    );
    const found = [];
    if (query.trim())
      for (const subject of keys) {
        if (!inFilter(subject)) continue;
        for (const item of window.STUDY_CONTENT[subject]) {
          const title = item.prompt || item.title,
            text = item.explain || `${item.instruction} ${item.safety}`;
          if (
            matches([subjects[subject].name, item.topic, title, text, (item.options || []).join(" ")])
          )
            found.push({ subject, item, title, text });
        }
      }
    const resultList = found
      .map(
        ({ subject, item, title, text }) =>
          `<details class="result"><summary>${escapeHtml(title)}${ico("down")}</summary><p><strong>${subjects[subject].name} · ${escapeHtml(item.topic)}</strong><br>${item.options ? "参考答案：" + escapeHtml(item.options[item.answer]) + "<br>" : ""}${escapeHtml(text)}</p></details>`,
      )
      .join("");
    const notes = cards
      .map(
        (c) =>
          `<details class="note ${c.subject}"><summary><span class="subject-tag">${subjects[c.subject].name}</span>${escapeHtml(c.title)}${ico("down")}</summary><div class="body">${escapeHtml(c.body)}<b>动手试试</b>${escapeHtml(c.tryIt)}</div></details>`,
      )
      .join("");
    document.getElementById("library-results").innerHTML =
      `${cards.length ? `<h2>探险知识卡 <span class="small-muted">${cards.length} 张</span></h2><div class="note-list">${notes}</div>` : ""}${found.length ? `<section class="results"><h2>相关练习 <span class="small-muted">${found.length} 条</span></h2>${resultList}</section>` : ""}${cards.length || found.length ? "" : '<p class="empty">暂时没找到。试试“角”“天气”或“观察”。</p>'}`;
  }
  function library() {
    view.innerHTML = `<header class="subhead"><h1>知识手册</h1><p>翻一张知识卡，找个例子亲手试试。</p></header><label class="search">${ico("search")}<input id="query" type="search" autocomplete="off" aria-label="搜索知识卡与练习" placeholder="搜知识点，例如：角、天气、观察"></label><div class="filters" aria-label="学科筛选">${["all", ...keys].map((k) => `<button class="filter ${filter === k ? "selected" : ""}" aria-pressed="${filter === k}" data-filter="${k}">${k === "all" ? "全部" : subjects[k].name}</button>`).join("")}</div>
    <div class="library-layout"><section id="library-results"></section><aside class="panel resources"><h2>${ico("book")}网上查知识</h2><p>在系统浏览器中打开官方学习网站。可以和家人一起搜课程、听课文。</p><a class="resource-link" href="https://basic.smartedu.cn/">智慧中小学 · 搜课程 ${ico("ext")}</a><a class="resource-link" href="https://www.pep.com.cn/zslth/yyptzy/xypep/4s/">人教 PEP · 四上英语音频 ${ico("ext")}</a></aside></div>`;
    const input = document.getElementById("query");
    input.value = query;
    input.addEventListener("input", () => {
      query = input.value;
      renderLibraryResults();
    });
    renderLibraryResults();
  }
  function weekStart() {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return dailyKey(d);
  }
  function pendingTopics() {
    const groups = [];
    for (const subject of academic) {
      const counts = new Map();
      for (const item of window.STUDY_CONTENT[subject]) {
        if (state.mistakes[item.id]) counts.set(item.topic, (counts.get(item.topic) || 0) + 1);
      }
      for (const [topic, count] of counts) groups.push({ subject, topic, count });
    }
    if (!groups.length) return "";
    groups.sort((a, b) => b.count - a.count);
    const buttons = groups
      .map(
        (g) =>
          `<button class="topic-button" data-topic="${escapeHtml(g.topic)}" data-subject="${g.subject}">${escapeHtml(g.topic)} · ${g.count} 题 ${ico("next")}</button>`,
      )
      .join("");
    return `<div class="topic-list"><h3>错题里的知识点</h3><p class="small-muted">点知识点，查看相关例题和解释。</p><div>${buttons}</div></div>`;
  }
  function growth() {
    const cutoff = weekStart(),
      end = dailyKey(),
      week = state.history.filter((e) => e.day >= cutoff && e.day <= end);
    const rounds = week.filter((e) => e.subject !== "sport").length,
      moves = week.length - rounds;
    const done = new Set(state.history.map((e) => e.subject));
    const stamps = keys
      .map(
        (k) =>
          `<div class="badge ${k} ${done.has(k) ? "" : "lock"}"><div class="stamp"><img src="art/${k}.svg" alt=""></div><strong>${subjects[k].route}</strong><small>${done.has(k) ? "已收集" : "待点亮"}</small></div>`,
      )
      .join("");
    const answers = week
      .filter((e) => e.subject !== "review")
      .reduce((all, e) => all.concat(e.answers), []);
    const stats = academic
      .map((k) => {
        const a = answers.filter((a) => a.subject === k);
        return `<div class="subject-row ${k}"><span class="subject-tag">${subjects[k].name}</span><span>闯关作答</span><b>${a.length ? `答对 ${a.filter((x) => x.correct).length} / ${a.length} 题` : "尚无记录"}</b></div>`;
      })
      .join("");
    const logs = week
      .slice(-10)
      .reverse()
      .map((e) => {
        const name =
          e.subject === "review"
            ? "错题复习"
            : e.subject === "treasure"
              ? "林间寻宝"
              : subjects[e.subject].name;
        let summary;
        if (e.sportId) {
          const card = window.STUDY_CONTENT.sport.find((c) => c.id === e.sportId);
          summary = card ? card.title : "活动打卡";
        } else if (e.subject === "treasure") summary = `解开 ${e.ids.length} 条线索`;
        else summary = `答对 ${e.answers.filter((a) => a.correct).length} / ${e.answers.length} 题`;
        return `<div class="history-row"><strong>${name}</strong><span>${escapeHtml(summary)}</span><time>${Number(e.day.slice(5, 7))}月${Number(e.day.slice(8, 10))}日</time></div>`;
      })
      .join("");
    view.innerHTML = `<header class="subhead"><h1>成长足迹</h1><p>和家人一起看看，这周探索了什么。</p><button data-manage-progress>管理学习档案</button></header><div class="growth"><div class="stat-grid"><div class="stat math"><span>累计星星</span><strong>${state.stars}</strong></div><div class="stat english"><span>近七天练习轮数</span><strong>${rounds}</strong></div><div class="stat sport"><span>近七天运动次数</span><strong>${moves}</strong></div></div><div class="growth-grid"><section class="panel"><h2>${ico("tag")}学园印章</h2><p class="small-muted">每条路线完成一次，就能点亮一枚印章。</p><div class="badges">${stamps}</div></section><section class="panel"><h2>${ico("book")}近七天学科表现</h2>${stats}${pendingTopics()}${pocket()}</section></div><section class="panel"><h2>${ico("flag")}最近的探险</h2>${logs || '<p class="small-muted">完成第一轮挑战后，这里会留下你的第一条记录。</p>'}${logs ? '<p class="small-muted">显示近七天最近 10 次记录。</p>' : ""}</section></div>`;
  }
  function render() {
    renderNav();
    if (page === "home") home();
    else if (page === "library") library();
    else growth();
  }
  function navigate(target) {
    if (!nav[target]) return;
    page = target;
    render();
    window.scrollTo(0, 0);
  }
  function openPlay() {
    if (!activePlay) savedScroll = window.scrollY;
    activePlay = true;
    shell.hidden = true;
    play.hidden = false;
    window.scrollTo(0, 0);
    return play;
  }
  function closePlay() {
    activePlay = false;
    play.hidden = true;
    shell.hidden = false;
    render();
    window.scrollTo(0, savedScroll);
  }
  window.Garden = { getState: () => state, complete, openPlay, closePlay };
  window.studyBack = function () {
    if (window.closeProgressDialog && window.closeProgressDialog()) return true;
    if (activePlay) return (window.Treasure && window.Treasure.back()) || window.StudyPlay.back();
    if (page !== "home") {
      navigate("home");
      return true;
    }
    return false;
  };
  shell.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.hasAttribute("data-start")) window.StudyPlay.start(btn.dataset.start);
    else if (btn.hasAttribute("data-treasure")) window.Treasure.start();
    else if (btn.hasAttribute("data-review")) window.StudyPlay.review();
    else if (btn.hasAttribute("data-page")) navigate(btn.dataset.page);
    else if (btn.hasAttribute("data-topic")) {
      query = btn.dataset.topic;
      filter = btn.dataset.subject;
      navigate("library");
    } else if (btn.hasAttribute("data-filter")) {
      filter = btn.dataset.filter;
      library();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.defaultPrevented && window.studyBack()) e.preventDefault();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !activePlay && page === "home") home();
  });
  render();
})();
