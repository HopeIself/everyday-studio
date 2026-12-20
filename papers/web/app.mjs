import { catalogVersion, combine, providers, readableBookmark, searchSource } from "./catalog.mjs";
import { icon, hydrateIcons } from "./icons.mjs";
import { $, esc, readStore, writeStore, card, charts, empty, toast } from "./ui.mjs";
import { hasBrief, onBrief, openPaper, readerAction, readerBack } from "./reader-ui.mjs";
hydrateIcons();
$("#today").textContent = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
}).format(new Date());
const names = { discover: "文献发现", saved: "我的收藏", topics: "关注主题" };
let saved = readStore("saved", []),
  topics = readStore("topics", []),
  picks = [],
  found = [],
  view = "discover",
  term = "";
let source = "",
  year = 0,
  pdfOnly = false,
  sort = "rank",
  ctrl = null,
  pending = [],
  failed = [],
  cacheShown = false;
function current() {
  return view === "saved" ? saved : term ? found : picks;
}
function getPaper(id) {
  return [...current(), ...saved, ...picks, ...found].find((p) => p.id === id);
}
const isFollowed = () => topics.some((t) => t.term.toLowerCase() === term.toLowerCase());
function render() {
  document.querySelectorAll("[data-nav]").forEach((b) => {
    b.classList.toggle("selected", b.dataset.nav === view);
    if (b.dataset.nav === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  $("#saved-count").textContent = saved.length ? String(saved.length) : "";
  $("#breadcrumb").textContent = names[view];
  $("#hero").hidden = view !== "discover";
  $("#view-title").hidden = view === "discover";
  $("#columns").hidden = view === "topics";
  $("#topic-list").hidden = view !== "topics";
  if (view !== "discover")
    $("#view-title").innerHTML =
      "<h1>" +
      names[view] +
      "</h1>" +
      (view === "topics" ? "<p>点选主题即可重新检索，查看新收录的论文。</p>" : "");
  if (view === "topics") {
    $("#topic-list").innerHTML = topics.length
      ? topics
          .map(
            (t) =>
              '<div class="topic-card">' +
              icon("radio") +
              '<button class="topic-open" data-query="' +
              esc(t.term) +
              '">' +
              esc(t.term) +
              '</button><button class="icon-btn" data-action="remove-topic" data-term="' +
              esc(t.term) +
              '" aria-label="取消关注 ' +
              esc(t.term) +
              '">' +
              icon("trash") +
              "</button></div>",
          )
          .join("")
      : empty("还没有关注主题", "在文献发现中检索关键词，再点击「关注主题」即可保存。");
    return;
  }
  $("#result-title").textContent = view === "saved" ? "已收藏论文" : term ? "检索结果" : "开始检索";
  const all = current(),
    base = all.filter((p) => (!source || source === p.source) && (!pdfOnly || p.pdfs.length)),
    shown = base.filter((p) => !year || p.year === year);
  if (sort !== "rank") shown.sort((a, b) => (sort === "new" ? -1 : 1) * (a.year - b.year));
  $("#result-count").textContent = shown.length + " 篇";
  $("#source-filter").value = source;
  $("#sort").value = sort;
  $("#pdf-filter").setAttribute("aria-pressed", String(pdfOnly));
  $("#year-filter").hidden = !year;
  $("#year-filter").textContent = year + " 年 ×";
  const follow = $("#follow-btn");
  follow.hidden = view !== "discover" || !term;
  follow.innerHTML = icon(isFollowed() ? "check" : "plus") + (isFollowed() ? "已关注" : "关注主题");
  const searchStatus = $("#search-status");
  searchStatus.replaceChildren();
  if (term && view === "discover") {
    const msgs = [];
    if (cacheShown) msgs.push("正在显示最近保存的结果");
    if (pending.length) msgs.push("正在检索 " + pending.join("、") + "…");
    if (failed.length) msgs.push(failed.join("、") + " 暂不可用");
    searchStatus.textContent = msgs.join(" · ");
    if (failed.length && !pending.length) {
      const b = document.createElement("button");
      b.dataset.action = "retry";
      b.textContent = "重新检索";
      searchStatus.append(" ", b);
    }
  }
  if (shown.length)
    $("#papers").innerHTML = shown
      .map((p) =>
        card(
          p,
          saved.some((s) => s.id === p.id),
          hasBrief(p.id),
        ),
      )
      .join("");
  else if (pending.length && !all.length && view === "discover")
    $("#papers").innerHTML = '<div class="empty"><p class="busy">正在等待论文来源响应…</p></div>';
  else if (all.length)
    $("#papers").innerHTML = empty("没有符合筛选条件的论文", "可以切换来源、年份或 PDF 筛选条件。");
  else if (view === "saved")
    $("#papers").innerHTML = empty(
      "收藏夹是空的",
      "点击论文卡片右上角的书签，可以把论文留在这台设备。",
    );
  else if (failed.length === providers.length)
    $("#papers").innerHTML = empty("暂时无法连接论文来源", "请检查网络，稍后重新检索。");
  else if (!term)
    $("#papers").innerHTML = empty(
      "输入关键词或打开本地 PDF",
      "检索词会发送给公共论文来源。阅读本地文件无需配置模型。",
    );
  else $("#papers").innerHTML = empty("没有找到论文", "试试英文关键词、完整 DOI 或 arXiv ID。");
  charts(base, year);
}
function resetFilters() {
  source = "";
  year = 0;
  pdfOnly = false;
  sort = "rank";
}
function nav(to) {
  view = to;
  resetFilters();
  render();
  window.scrollTo({ top: 0 });
}
function persistTopics() {
  if (!writeStore("topics", topics)) toast("设备存储已满，主题仅保留在本次会话。");
}
function toggleFollow() {
  if (!term) return;
  if (isFollowed()) topics = topics.filter((t) => t.term.toLowerCase() !== term.toLowerCase());
  else topics = [{ term }, ...topics];
  persistTopics();
  render();
}
async function search(query) {
  const q = query.trim().slice(0, 240);
  if (!q) return;
  ctrl?.abort();
  const run = new AbortController();
  ctrl = run;
  view = "discover";
  term = q;
  $("#query").value = q;
  resetFilters();
  const cache = readStore("last", null);
  const previous = cache?.version === catalogVersion && cache.term === q ? cache.papers : [];
  found = previous;
  cacheShown = previous.length > 0;
  failed = [];
  pending = [...providers];
  render();
  const batches = new Map();
  let successful = 0;
  await Promise.all(
    providers.map(async (name) => {
      try {
        const result = await searchSource(name, q, run.signal);
        if (ctrl !== run || run.signal.aborted) return;
        batches.set(name, result);
        successful++;
      } catch {
        if (ctrl === run && !run.signal.aborted) failed.push(name);
      } finally {
        if (ctrl === run && !run.signal.aborted) {
          pending = pending.filter((p) => p !== name);
          const live = combine(providers.map((p) => batches.get(p) || []));
          const retained = previous.filter((p) => !batches.has(p.source));
          found = combine([live, retained]);
          cacheShown = retained.length > 0;
          render();
        }
      }
    }),
  );
  if (ctrl !== run || run.signal.aborted) return;
  if (successful) writeStore("last", { version: catalogVersion, term: q, papers: found });
}
$("#search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  search($("#query").value);
});
$("#source-filter").onchange = (e) => {
  source = e.target.value;
  year = 0;
  render();
};
$("#sort").onchange = (e) => {
  sort = e.target.value;
  render();
};
$("#pdf-filter").onclick = () => {
  pdfOnly = !pdfOnly;
  year = 0;
  render();
};
$("#year-filter").onclick = () => {
  year = 0;
  render();
};
$("#follow-btn").onclick = toggleFollow;
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-nav],[data-query],[data-action]");
  if (!el) return;
  if (el.dataset.nav) {
    nav(el.dataset.nav);
    return;
  }
  if (el.dataset.query) {
    search(el.dataset.query);
    window.scrollTo({ top: 0 });
    return;
  }
  const action = el.dataset.action;
  if (action === "year") {
    const n = Number(el.dataset.year);
    year = year === n ? 0 : n;
    render();
    return;
  }
  if (action === "source") {
    source = source === el.dataset.source ? "" : el.dataset.source;
    year = 0;
    render();
    return;
  }
  if (action === "remove-topic") {
    topics = topics.filter((t) => t.term !== el.dataset.term);
    persistTopics();
    render();
    return;
  }
  if (action === "retry") {
    search(term);
    return;
  }
  if (["save", "detail", "pdf", "brief"].includes(action)) {
    const p = getPaper(el.dataset.id);
    if (!p) return;
    if (action === "save") {
      const removed = saved.some((s) => s.id === p.id);
      saved = removed ? saved.filter((s) => s.id !== p.id) : [p, ...saved];
      if (writeStore("saved", saved)) toast(removed ? "已取消收藏" : "已加入收藏");
      else toast("设备存储已满，收藏仅在本次会话可用。");
      render();
    } else openPaper(readableBookmark(p), action);
  } else readerAction(action, el);
});
document.addEventListener("keydown", (e) => {
  const node = e.target.closest("g.radar-point");
  if (node && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    const p = getPaper(node.dataset.id);
    if (p) openPaper(readableBookmark(p));
  }
});
window.radarBack = () => {
  if (readerBack()) return true;
  if (view !== "discover") {
    nav("discover");
    return true;
  }
  if (term) {
    ctrl?.abort();
    term = "";
    pending = [];
    failed = [];
    $("#query").value = "";
    resetFilters();
    render();
    return true;
  }
  return false;
};
onBrief(render);
const localButton = document.createElement("button");
localButton.textContent = "打开本地 PDF";
localButton.onclick = () => {
  openPaper(
    {
      id: "local-" + crypto.randomUUID(),
      title: "本地文档",
      authors: [],
      year: "",
      abstract: "",
      source: "PDF",
      pdfs: [],
    },
    "import",
  );
  document.querySelector("#import-pdf").click();
};
document.querySelector(".suggestions").append(localButton);
render();
