import { icon } from "./icons.mjs";
export const $ = (s) => document.querySelector(s);
export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
export const dataId = (s) => esc(s);
export const badgeClass = (s) => (s === "arXiv" ? "ax" : s === "Europe PMC" ? "pmc" : "cross");
export function readStore(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("radar." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeStore(key, value) {
  try {
    localStorage.setItem("radar." + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export const authors = (p, limit = 2) =>
  p.authors?.length
    ? p.authors.slice(0, limit).join("、") + (p.authors.length > limit ? " 等" : "")
    : "作者未提供";
let toastTimer;
export function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2800);
}
export function empty(title, desc) {
  return '<div class="empty"><h3>' + esc(title) + "</h3><p>" + esc(desc) + "</p></div>";
}
export function card(p, saved, hasBrief) {
  const id = dataId(p.id);
  return `<article class="paper"><div class="paper-top"><span class="badge ${badgeClass(p.source)}">${esc(p.source)}</span>${p.tag ? '<span class="tag">' + esc(p.tag) + "</span>" : ""}<button class="icon-btn save ${saved ? "saved" : ""}" data-action="save" data-id="${id}" aria-label="${saved ? "取消收藏" : "收藏论文"}" aria-pressed="${saved}">${icon("bookmark")}</button></div>
<h3><button class="paper-title" data-action="detail" data-id="${id}">${esc(p.title)}</button></h3><div class="meta-line"><span>${esc(authors(p))}</span><span>${p.year || "年份未提供"}</span>${p.venue && p.venue !== p.source ? "<span>" + esc(p.venue) + "</span>" : ""}</div>
<div class="action-row"><button class="chip" data-action="pdf" data-id="${id}">${icon("file")}${p.pdfs.length ? "PDF 原文" : "查找原文"}</button><button class="chip ai" data-action="brief" data-id="${id}">${icon("spark")}${hasBrief ? "查看 AI 简介" : "AI 简介"}</button></div></article>`;
}
export function charts(papers, selectedYear) {
  const groups = new Map(),
    sources = new Map();
  papers.forEach((p) => {
    if (p.year) groups.set(p.year, (groups.get(p.year) || 0) + 1);
    sources.set(p.source, (sources.get(p.source) || 0) + 1);
  });
  const years = Array.from(groups.keys()).sort((a, b) => a - b),
    least = years[0],
    most = years.at(-1);
  if (years.length) {
    const max = Math.max(...groups.values());
    $("#years").innerHTML =
      '<div class="hist">' +
      years
        .map(
          (y) =>
            '<button class="' +
            (y === selectedYear ? "active" : "") +
            '" data-action="year" data-year="' +
            y +
            '" title="' +
            y +
            " 年 · " +
            groups.get(y) +
            ' 篇" aria-label="筛选 ' +
            y +
            " 年，" +
            groups.get(y) +
            ' 篇"><span style="height:' +
            Math.max(5, Math.round((groups.get(y) / max) * 95)) +
            '%"></span></button>',
        )
        .join("") +
      '</div><div class="chart-label"><span>' +
      least +
      "</span><span>" +
      most +
      '</span></div><p class="chart-note">每根柱对应一个发表年份，点击筛选。</p>';
  } else $("#years").innerHTML = '<p class="chart-note">暂无年份数据</p>';
  const pairs = [...sources.entries()].sort((a, b) => b[1] - a[1]);
  $("#sources").innerHTML = pairs.length
    ? '<div class="source-track">' +
      pairs
        .map(
          ([s, n]) =>
            '<i class="source-dot ' +
            badgeClass(s) +
            '" style="width:' +
            (n / papers.length) * 100 +
            '%"></i>',
        )
        .join("") +
      "</div>" +
      pairs
        .map(
          ([s, n]) =>
            '<button class="source-row" data-action="source" data-source="' +
            esc(s) +
            '"><span class="source-dot ' +
            badgeClass(s) +
            '"></span><span>' +
            esc(s) +
            "</span><b>" +
            n +
            " 篇</b></button>",
        )
        .join("")
    : '<p class="chart-note">暂无来源数据</p>';
  const points = papers
    .filter((p) => p.year)
    .slice(0, 60)
    .map((p, i) => {
      const r = most === least ? 54 : 19 + (65 * (most - p.year)) / (most - least);
      const angle = ((i * 137.5 - 55) * Math.PI) / 180;
      const x = (108 + r * Math.cos(angle)).toFixed(1),
        y = (98 + r * Math.sin(angle)).toFixed(1);
      return `<g class="radar-point" data-action="detail" data-id="${dataId(p.id)}" tabindex="0" role="button" aria-label="${esc(p.title)} · ${p.year}"><title>${esc(p.title)} · ${p.year}</title><circle cx="${x}" cy="${y}" r="8" fill="transparent"/><circle class="halo" cx="${x}" cy="${y}" r="5" fill="#bbf797" fill-opacity=".19"/><circle cx="${x}" cy="${y}" r="2.8" fill="#cdfc9c"/></g>`;
    })
    .join("");
  $("#radar-chart").innerHTML =
    `<svg viewBox="0 0 216 196" role="group" aria-label="按发表年份排列的论文"><defs><linearGradient id="sweep" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b7ef91" stop-opacity=".34"/><stop offset="1" stop-color="#b7ef91" stop-opacity=".02"/></linearGradient></defs><g fill="none" stroke="#93bea2" stroke-opacity=".38" stroke-width=".8"><circle cx="108" cy="98" r="86"/><circle cx="108" cy="98" r="64"/><circle cx="108" cy="98" r="42"/><circle cx="108" cy="98" r="20"/><path d="M12 98h192M108 2v192" stroke-dasharray="3 5"/><path d="m47 37 122 122m-122 0L169 37" stroke-opacity=".38"/></g><path d="M108 98L148 22A86 86 0 0 1 189 69z" fill="url(#sweep)"/><path d="M108 98 148 22" stroke="#d5fab1" stroke-opacity=".68"/><circle cx="108" cy="98" r="2" fill="#c6e7bf"/>${points}</svg>`;
}
