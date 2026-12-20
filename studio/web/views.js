"use strict";
const $ = (s) => document.querySelector(s);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const ico = (name) =>
  '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24">' + (Glyphs[name] || "") + "</svg>";
const btn = (label, action, icon = "", cls = "btn", arg = "") =>
  '<button type="button" data-act="' +
  esc(action) +
  '" data-arg="' +
  esc(arg) +
  '" class="' +
  cls +
  '">' +
  (icon ? ico(icon) : "") +
  esc(label) +
  "</button>";
const ib = (label, action, icon, arg = "") =>
  '<button type="button" class="iconbtn" aria-label="' +
  esc(label) +
  '" title="' +
  esc(label) +
  '" data-act="' +
  esc(action) +
  '" data-arg="' +
  esc(arg) +
  '">' +
  ico(icon) +
  "</button>";
const stages = ["选题", "脚本", "拍摄剪辑", "准备发布", "复盘"];
const categories = {
  生活观察: ["Coffee", "red"],
  学习笔记: ["BookOpen", "green"],
  动手制作: ["Wrench", "blue"],
  个人经历: ["NotebookPen", ""],
  其他: ["Lightbulb", ""],
};
const ideasRef = [
  {
    id: "start-tool",
    title: "用纸板做一个桌面支架",
    category: "动手制作",
    notes: "从材料准备说起，配一段能公开的实际演示。",
  },
  {
    id: "start-learn",
    title: "最近弄懂的一件事，我会怎样讲给以前的自己听",
    category: "学习笔记",
    notes: "挑一页笔记，用一个例子解释当时卡住的地方。",
  },
  {
    id: "start-life",
    title: "用镜头留住一个想记得的日常瞬间",
    category: "生活观察",
    notes: "先记录一个真实场景，再补上当时为什么想拍。",
  },
];
const defaults = {
  name: "我的频道",
  purpose: "从一个主题开始，记录过程与收获。",
  style: "按作品选择口播、分镜或旁白。",
  boundary: "每期由我决定哪些细节可以公开。",
  platform: "",
};
const pages = {
  home: ["工作台", "LayoutDashboard"],
  ideas: ["灵感箱", "Lightbulb"],
  episodes: ["我的作品", "Clapperboard"],
  profile: ["频道档案", "SlidersHorizontal"],
  devices: ["设备与备份", "MonitorSmartphone"],
  detail: ["单期工作页", "Clapperboard"],
};
const ui = {
  page: "home",
  episode: "",
  tab: 0,
  category: "全部",
  query: "",
  cal: new Date(),
  syncNote: "本机已保存",
  warn: false,
  linkInfo: null,
  remote: null,
};
function dateKey(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function shortDate(t) {
  return new Date(t).toLocaleDateString("zh-CN", {
    month: "short",
    day: "numeric",
  });
}
function profile() {
  return { ...defaults, ...(Studio.find("profile", "channel") || {}) };
}
function activeEpisode() {
  const all = Studio.list("episode");
  const selected = all.find((x) => x.id === localStorage.getItem("frame-current"));
  return selected || all.find((x) => x.published !== "1") || all[0];
}
function actionLink(label, action, arg = "") {
  return (
    '<button class="linkbtn" data-act="' +
    action +
    '" data-arg="' +
    esc(arg) +
    '">' +
    esc(label) +
    ico("ChevronRight") +
    "</button>"
  );
}
function head(title, sub, action = "") {
  return (
    '<header class="heading"><div><h1>' +
    esc(title) +
    "</h1>" +
    (sub ? '<div class="sub">' + sub + "</div>" : "") +
    "</div>" +
    action +
    "</header>"
  );
}
function field(label, key, value = "", type = "text", placeholder = "") {
  const attrs =
    ' name="' +
    key +
    '" placeholder="' +
    esc(placeholder) +
    '"' +
    (key === "title" ? ' required maxlength="180"' : ' maxlength="100000"');
  const control =
    type === "area" || type === "script"
      ? '<textarea class="' +
        (type === "script" ? "script" : "") +
        '"' +
        attrs +
        ">" +
        esc(value) +
        "</textarea>"
      : '<input type="' + type + '"' + attrs + ' value="' + esc(value) + '">';
  return '<label class="field">' + esc(label) + control + "</label>";
}
function selectField(value) {
  return (
    '<label class="field">分类<select name="category">' +
    Object.keys(categories)
      .map((k) => "<option" + (k === value ? " selected" : "") + ">" + k + "</option>")
      .join("") +
    "</select></label>"
  );
}
function titleRow(title, control = "") {
  return '<div class="headrow"><h2>' + esc(title) + "</h2>" + control + "</div>";
}
function categoryIcon(cat) {
  const [icon, tone] = categories[cat] || categories["其他"];
  return '<span class="rowicon ' + tone + '">' + ico(icon) + "</span>";
}
function ideaRow(i, suggestion = false) {
  return (
    '<button class="idearow" data-act="' +
    (suggestion ? "suggest" : "editIdea") +
    '" data-arg="' +
    esc(i.id) +
    '">' +
    categoryIcon(i.category) +
    '<span class="grow"><span class="ideatitle">' +
    esc(i.title) +
    '</span><span class="rowmeta">' +
    esc(i.category) +
    " · " +
    (suggestion ? "备选提案" : esc(shortDate(i.modified))) +
    '</span></span><span class="arrow">' +
    ico("ChevronRight") +
    "</span></button>"
  );
}
function navButton(n, small = false) {
  const isOn = ui.page === n || (n === "episodes" && ui.page === "detail");
  return (
    '<button data-act="nav" data-arg="' +
    n +
    '" class="' +
    (isOn ? "on" : "") +
    '"' +
    (isOn ? ' aria-current="page"' : "") +
    ">" +
    ico(pages[n][1]) +
    '<span class="navlabel">' +
    (small && n === "episodes" ? "作品" : pages[n][0]) +
    "</span>" +
    (n === "ideas" && !small ? '<span class="count">' + Studio.list("idea").length + "</span>" : "") +
    "</button>"
  );
}
function shell(content) {
  const brand =
    '<button class="brand" data-act="nav" data-arg="home"><img src="studio.svg" alt=""><span><strong>片刻</strong><small>视频创作室</small></span></button>';
  const saved =
    '<span class="saved"><i class="dot ' +
    (ui.warn ? "warn" : "") +
    '"></i>' +
    esc(ui.syncNote) +
    "</span>";
  const items = ["home", "ideas", "episodes", "profile"];
  return (
    '<div class="app"><aside class="side">' +
    brand +
    '<nav class="navs" aria-label="工作区">' +
    items.map((n) => navButton(n)).join("") +
    '</nav><div class="railfoot">' +
    navButton("devices") +
    '<div class="railuser"><span class="avatar">我</span><span><strong>' +
    esc(profile().name || "我的频道") +
    '</strong><small>个人工作空间</small></span></div></div></aside><div class="maincol"><div class="topbar"><span class="crumb">个人工作空间 ' +
    ico("ChevronRight") +
    " " +
    pages[ui.page][0] +
    "</span>" +
    saved +
    '</div><div class="mobiletop"><button class="brand" data-act="nav" data-arg="home"><img src="studio.svg" alt=""><strong>片刻</strong><em>视频创作室</em></button><span class="row">' +
    saved +
    ib("设备与备份", "nav", "MonitorSmartphone", "devices") +
    '</span></div><main id="main" tabindex="-1">' +
    content +
    '</main></div><nav class="bottomnav" aria-label="手机导航">' +
    items.map((n) => navButton(n, true)).join("") +
    "</nav></div>"
  );
}
function timeline(e) {
  const stage = e ? Math.max(0, Math.min(4, Number(e.stage) || 0)) : -1;
  const done = e?.published === "1" && Boolean(e?.review);
  let next = "";
  if (e && !done) {
    const remaining = Studio.list("shot").filter((s) => s.episode === e.id && s.done !== "1");
    next = [
      e.question ? "确定这期从哪个场景讲起" : "写下这期想回答的问题",
      e.script ? "读一遍稿子，改掉拗口的句子" : "写下第一段口播",
      remaining.length ? "拍摄「" + remaining[0].title + "」" : "核对镜头，检查是否需要补拍",
      e.intro ? "检查标题和封面，整理投稿文案" : "补上投稿简介",
      "记下这期最想保留的做法",
    ][stage];
  }
  return (
    '<section class="panel pad">' +
    titleRow("本期制作进度", '<span class="tiny">' + (done ? 5 : Math.max(0, stage)) + " / 5</span>") +
    '<ol class="timeline">' +
    stages
      .map((s, i) => {
        const current = i === stage && !done,
          complete = i < stage || done;
        return (
          '<li class="tstep ' +
          (complete ? "complete" : current ? "current" : "") +
          '"><span class="stepmark">' +
          (complete ? ico("Check") : String(i + 1).padStart(2, "0")) +
          "</span><span>" +
          s +
          "</span>" +
          (current ? '<span class="stepnote">进行中</span>' : "") +
          "</li>"
        );
      })
      .join("") +
    "</ol>" +
    (next
      ? '<div class="nextstep">' + actionLink("下一步 · " + next, "openEpisode", e.id) + "</div>"
      : "") +
    "</section>"
  );
}
function calendar() {
  const d = new Date(ui.cal.getFullYear(), ui.cal.getMonth(), 1),
    last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
    offset = (d.getDay() + 6) % 7;
  const all = Studio.list("episode"),
    today = dateKey(new Date()),
    current = activeEpisode();
  let cells = "<span></span>".repeat(offset);
  for (let day = 1; day <= last; day++) {
    const key = dateKey(new Date(d.getFullYear(), d.getMonth(), day));
    const due = all.some((e) => e.due === key);
    cells +=
      '<button class="' +
      (key === today ? "today " : "") +
      (due ? "due" : "") +
      '" data-act="day" data-arg="' +
      key +
      '" aria-label="' +
      key +
      (due ? " 有排期" : "") +
      '">' +
      day +
      "</button>";
  }
  return (
    '<section class="panel pad calendar">' +
    titleRow(
      "作品日历",
      '<span class="calctrl">' +
        ib("上个月", "month", "ChevronLeft", "-1") +
        ib("下个月", "month", "ChevronRight", "1") +
        "</span>",
    ) +
    '<div class="calweek"><span class="calmonth">' +
    d.getFullYear() +
    " 年 " +
    (d.getMonth() + 1) +
    " 月</span>" +
    actionLink("今天", "today") +
    '</div><div class="calgrid">' +
    ["一", "二", "三", "四", "五", "六", "日"].map((x) => "<span>" + x + "</span>").join("") +
    cells +
    '</div><div class="calinfo"><i></i>' +
    esc(current?.due ? "本期计划发布于 " + current.due : "点选日期可以安排本期发布") +
    "</div></section>"
  );
}
function homePage() {
  const e = activeEpisode(),
    ideas = Studio.list("idea"),
    now = new Date();
  const title = e?.title || ideasRef[0].title;
  const displayTitle = esc(title);
  const hero =
    '<section class="hero"><div class="hero-status"><i></i>' +
    (e ? (e.published === "1" ? "已发布" : "正在创作") : "首期提案") +
    "</div><div><h2>" +
    displayTitle +
    '</h2><div class="meta">' +
    ico("Clapperboard") +
    esc(e?.category || "动手制作") +
    "<span>·</span>" +
    esc(e?.due ? "计划 " + e.due : e ? "创作计划" : "试拍 3–5 分钟") +
    "</div></div>" +
    btn(
      e ? "继续创作" : "查看首期提案",
      e ? "openEpisode" : "suggest",
      "ArrowRight",
      "btn light",
      e?.id || ideasRef[0].id,
    ) +
    "</section>";
  let rows = ideas
    .slice(0, 3)
    .map((x) => ideaRow(x))
    .join("");
  if (!rows) rows = ideasRef.map((x) => ideaRow(x, true)).join("");
  return (
    head(
      "创作工作台",
      '<span class="meta">' +
        ico("CalendarDays") +
        esc(
          now.toLocaleDateString("zh-CN", {
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "long",
          }),
        ) +
        "</span>",
      btn("记灵感", "newIdea", "Plus", "btn primary"),
    ) +
    '<div class="homegrid">' +
    hero +
    timeline(e) +
    '<section class="panel pad">' +
    titleRow(ideas.length ? "最近灵感" : "灵感起点", actionLink("打开灵感箱", "nav", "ideas")) +
    '<div class="ideaList">' +
    rows +
    "</div></section>" +
    calendar() +
    "</div>"
  );
}
function ideasPage() {
  const original = Studio.list("idea");
  const list = original.filter(
    (i) =>
      (ui.category === "全部" || i.category === ui.category) &&
      (!ui.query ||
        ((i.title || "") + " " + (i.notes || "")).toLowerCase().includes(ui.query.toLowerCase())),
  );
  return (
    head(
      "灵感箱",
      esc("已收集 " + original.length + " 条灵感"),
      btn("记灵感", "newIdea", "Plus", "btn primary"),
    ) +
    '<label class="search">' +
    ico("Search") +
    '<input aria-label="搜索灵感" id="ideaSearch" placeholder="搜索标题或原话" value="' +
    esc(ui.query) +
    '"></label><div class="filters">' +
    ["全部", ...Object.keys(categories)]
      .map((c) => btn(c, "filter", "", "pill " + (ui.category === c ? "on" : ""), c))
      .join("") +
    '</div><section class="panel pad">' +
    (list.length
      ? list.map((x) => ideaRow(x)).join("")
      : '<p class="empty">' +
        (original.length
          ? "没有符合条件的灵感。"
          : "这里会留下你的原话和参考照片。可以先记一条，也可以从下方选题起步。") +
        "</p>") +
    "</section>" +
    (!original.length
      ? '<section class="panel pad sectiongap">' +
        titleRow("备选提案") +
        ideasRef.map((x) => ideaRow(x, true)).join("") +
        "</section>"
      : "")
  );
}
function episodesPage() {
  const all = Studio.list("episode");
  return (
    head(
      "我的作品",
      esc("共 " + all.length + " 期"),
      btn("新建一期", "newEpisode", "Plus", "btn primary"),
    ) +
    (all.length
      ? '<div class="cards">' +
        all
          .map(
            (e) =>
              '<button class="panel workcard" data-act="openEpisode" data-arg="' +
              esc(e.id) +
              '"><span class="tag ' +
              (e.published === "1" ? "" : "warm") +
              '">' +
              esc(e.published === "1" ? "已发布" : stages[Number(e.stage) || 0]) +
              "</span><h2>" +
              esc(e.title) +
              "</h2><p>" +
              esc(e.question || e.category || "单期工作页") +
              '</p><span class="tiny">' +
              esc(e.due ? "计划 " + e.due : "更新于 " + shortDate(e.modified)) +
              "</span></button>",
          )
          .join("") +
        "</div>"
      : '<section class="panel pad">' +
        titleRow("创建第一期") +
        '<p class="empty">可以从一句想说的话开始，也可以把已有脚本带进来。</p>' +
        btn("用首期提案开始", "suggest", "Clapperboard", "btn", ideasRef[0].id) +
        "</section>")
  );
}
function shotList(e) {
  const shots = Studio.list("shot")
    .filter((s) => s.episode === e.id)
    .sort((a, b) => a.id.localeCompare(b.id));
  return (
    '<div class="headrow"><h3>拍摄清单</h3><span class="tiny">' +
    shots.filter((s) => s.done === "1").length +
    " / " +
    shots.length +
    " 已拍</span></div>" +
    (shots.length
      ? shots
          .map(
            (s) =>
              '<div class="shot"><button type="button" class="check ' +
              (s.done === "1" ? "checked" : "") +
              '" data-act="toggleShot" data-arg="' +
              esc(s.id) +
              '" aria-label="' +
              esc((s.done === "1" ? "取消已拍 " : "标记已拍 ") + s.title) +
              '">' +
              (s.done === "1" ? ico("Check") : "") +
              '</button><button type="button" class="grow wrap ' +
              (s.done === "1" ? "doneword" : "") +
              '" style="text-align:left" data-act="editShot" data-arg="' +
              esc(s.id) +
              '">' +
              esc(s.title) +
              "</button>" +
              (s.photo ? '<img class="photothumb" src="' + esc(s.photo) + '" alt="镜头参考">' : "") +
              ib("编辑镜头", "editShot", "Pencil", s.id) +
              "</div>",
          )
          .join("")
      : '<p class="empty">先列出非拍不可的镜头，现场拍完就勾掉。</p>') +
    '<div class="actions">' +
    btn("加一个镜头", "newShot", "Plus") +
    "</div>"
  );
}
function episodePage() {
  const e = Studio.find("episode", ui.episode);
  if (!e || e.deleted === "1") {
    ui.page = "episodes";
    return episodesPage();
  }
  const stage = Number(e.stage) || 0;
  let inner = "";
  if (ui.tab === 0)
    inner =
      field("本期标题", "title", e.title) +
      selectField(e.category) +
      field("想回答的问题", "question", e.question, "area", "这期为什么值得讲？") +
      '<div class="twocol">' +
      field("想讲给谁听", "audience", e.audience) +
      field("从哪个场景开始", "scene", e.scene) +
      "</div>" +
      field("计划发布日期", "due", e.due, "date");
  if (ui.tab === 1)
    inner =
      field("脚本或口播提纲", "script", e.script, "script", "把原话、段落或已有的半成稿写在这里…") +
      field("资料与出处", "sources", e.sources, "area", "记下资料链接和需要核实的事实");
  if (ui.tab === 2) inner = shotList(e);
  if (ui.tab === 3)
    inner =
      field("投稿简介", "intro", e.intro, "area") +
      field("封面与标题备选", "cover", e.cover, "area") +
      field("作品链接", "url", e.url, "text", "发布后可补链接");
  if (ui.tab === 4)
    inner =
      field("本期复盘", "review", e.review, "area", "哪里最费劲？哪段最像自己？") +
      field("下期要改的一件事", "improve", e.improve, "area");
  const controls =
    (ui.tab !== 2
      ? '<button type="submit" class="btn primary">' +
        ico("Save") +
        "保存" +
        (ui.tab === 1 ? "脚本" : "") +
        "</button>"
      : "") +
    (ui.tab === stage && stage < 4 && stage !== 3
      ? btn("完成" + stages[stage] + "，进入" + stages[stage + 1], "advance", "ArrowRight")
      : "") +
    (ui.tab === 3 && e.published !== "1" ? btn("标记已发布", "publish", "Check") : "") +
    (ui.tab === 3 ? btn("导出投稿文案", "publishPack", "Download") : "") +
    (ui.tab === 1 ? btn("脚本历史", "history", "History") : "");
  return (
    '<div class="detailtop">' +
    actionLink("返回我的作品", "nav", "episodes") +
    "</div>" +
    head(
      e.title,
      '<span class="tag warm">' +
        esc(e.published === "1" ? "已发布" : "当前 · " + stages[stage]) +
        "</span>",
      btn("协作交接", "handoff", "Send"),
    ) +
    '<div class="tabs" role="tablist">' +
    stages
      .map(
        (s, i) =>
          '<button role="tab" aria-selected="' +
          (i === ui.tab) +
          '" data-act="tab" data-arg="' +
          i +
          '" class="' +
          (i === ui.tab ? "on" : "") +
          '">' +
          s +
          "</button>",
      )
      .join("") +
    '</div><section class="panel pad"><form id="episodeForm"><div class="fields">' +
    inner +
    '</div><div class="actions">' +
    controls +
    "</div></form></section>"
  );
}
function profilePage() {
  const p = profile();
  return (
    head("频道档案", "保存频道长期使用的表达习惯。") +
    '<section class="panel pad"><form id="profileForm"><div class="fields"><div class="twocol">' +
    field("频道名称", "name", p.name) +
    field("主要发布平台", "platform", p.platform, "text", "待定") +
    "</div>" +
    field("为什么做这个频道", "purpose", p.purpose, "area") +
    field("表达与拍摄偏好", "style", p.style, "area") +
    field("公开范围", "boundary", p.boundary, "area") +
    '</div><div class="actions"><button type="submit" class="btn primary">' +
    ico("Save") +
    "保存档案</button></div></form></section>"
  );
}
function devicePage() {
  return (
    head("设备与备份", "使用备份文件在不同设备之间合并作品。") +
    '<div class="stack"><section class="panel pad">' +
    titleRow("数据位置") +
    '<div class="spacer"></div>' +
    "作品仅保存在本机。备份可能包含私人照片，请妥善保存。" +
    '</section><section class="panel pad">' +
    titleRow("工作区备份") +
    '<p class="hint sectiongap">备份包含频道档案、灵感、脚本版本、镜头及参考照片。导入时按修改记录合并。</p><div class="actions">' +
    btn("导出备份", "export", "Download") +
    btn("导入并合并", "import", "Upload") +
    "</div></section></div>"
  );
}
