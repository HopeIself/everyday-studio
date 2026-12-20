import { $, main, esc, state, save, notify, nav, download } from "./ui.js";
state.items ??= [];
state.city ??= "";
state.topics ??= "";
state.source ??= "";
function validate(x) {
  if (!x || typeof x !== "object") throw Error("活动格式有误");
  const item = {};
  for (const k of ["title", "city", "place", "start", "tags", "url"]) {
    if (typeof (x[k] ?? "") !== "string" || (x[k]?.length || 0) > 250)
      throw Error("请检查字段类型和长度");
    item[k] = (x[k] || "").trim();
  }
  if (
    !item.title ||
    !item.city ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?:Z|[+-]\d\d:\d\d)?$/.test(item.start) ||
    !Number.isFinite(Date.parse(item.start))
  )
    throw Error("请提供名称、城市和有效时间");
  if (item.url) {
    const u = new URL(item.url);
    if (u.protocol !== "https:" || u.username || u.password) throw Error("请使用无凭据的 HTTPS 链接");
  }
  return item;
}
function merge(rows) {
  if (!Array.isArray(rows) || rows.length > 500) throw Error("请导入不超过 500 项的 JSON 数组");
  const entries = rows.map(validate);
  for (const item of entries) {
    const old = state.items.find(
      (x) => x.title === item.title && x.start === item.start && x.city === item.city,
    );
    if (old) Object.assign(old, item);
    else state.items.push({ ...item, id: crypto.randomUUID() });
  }
  state.items.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  save();
  go(0);
  notify("已处理 " + entries.length + " 项");
}
function calendar(x) {
  const stamp = (t) => new Date(t).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const field = (s) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/\r\n?|\n/g, "\\n")
      .replace(/[,;]/g, (c) => "\\" + c);
  const t = Date.parse(x.start);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Event Radar//Calendar//ZH",
    "BEGIN:VEVENT",
    "UID:" + x.id + "@events.invalid",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(t),
    "DTEND:" + stamp(t + 3600000),
    "SUMMARY:" + field(x.title),
    "LOCATION:" + field(x.city + " " + x.place),
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Event reminder",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  download(
    "event.ics",
    lines.map((l) => l.match(/.{1,18}/gu)?.join("\r\n ") || "").join("\r\n"),
    "text/calendar",
  );
}
function list(i) {
  const query = $("#query").value.toLowerCase();
  const keywords = state.topics
    .toLowerCase()
    .split(/[,，\s]+/)
    .filter(Boolean);
  const rows = state.items
    .filter((x) => (i === 1 ? x.star || x.registered : !state.city || x.city.includes(state.city)))
    .filter((x) => (x.title + x.tags + x.place + x.city).toLowerCase().includes(query))
    .map((x) => ({ x, match: keywords.filter((k) => (x.title + x.tags).toLowerCase().includes(k)) }))
    .sort(
      (a, b) =>
        Number(Date.parse(a.x.start) < Date.now()) - Number(Date.parse(b.x.start) < Date.now()) ||
        b.match.length - a.match.length,
    );
  $("#list").innerHTML =
    rows
      .map(
        ({ x, match }) => `<article data-id="${x.id}">
 <b>${new Date(x.start).toLocaleString()} ${Date.parse(x.start) < Date.now() ? "· 已开始" : ""}</b>
 <h2>${esc(x.title)}</h2><p>${esc(x.city)} · ${esc(x.place)}　${esc(x.tags)}</p>
 ${match.length ? "<p>符合兴趣 · " + esc(match.join(" / ")) + "</p>" : ""}
 ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">前往活动页面 ↗</a>` : ""}
 <div class="row"><button data-act="star">${x.star ? "取消收藏" : "收藏"}</button><button data-act="registered">${x.registered ? "撤销已报名标记" : "标记已报名"}</button>
 <button data-act="ics">导出日历</button><button data-act="remove">移除</button></div></article>`,
      )
      .join("") ||
    "<article>暂无匹配项。可在「录入」添加活动，或在「偏好与来源」导入活动清单。</article>";
}
const go = nav(["发现", "我的", "录入", "偏好与来源"], (i) => {
  $("#badge").textContent = state.city || "全部地区";
  if (i < 2) {
    main.innerHTML =
      '<input id="query" placeholder="搜索名称、地点、主题"><small>报名标记仅供个人记录。日历默认一小时，含提前半小时提醒。</small><div id="list"></div>';
    $("#query").oninput = () => list(i);
    list(i);
    return;
  }
  if (i === 2) {
    main.innerHTML =
      "<article><form>" +
      ["活动名称", "城市", "地点", "开始时间", "标签", "活动链接"]
        .map(
          (n, j) =>
            `<label>${n}<input name="${["title", "city", "place", "start", "tags", "url"][j]}" type="${j === 3 ? "datetime-local" : j === 5 ? "url" : "text"}" value="${j === 1 ? esc(state.city) : ""}" ${[0, 1, 3].includes(j) ? "required" : ""}></label>`,
        )
        .join("") +
      "<button>添加活动</button></form></article>";
    $("form").onsubmit = (e) => {
      e.preventDefault();
      try {
        merge([Object.fromEntries(new FormData(e.target))]);
      } catch (err) {
        notify(err.message);
      }
    };
    return;
  }
  main.innerHTML = `<article><label>城市（留空显示全部）<input id="city" value="${esc(state.city)}"></label>
 <label>兴趣词（以空格分隔）<input id="topics" value="${esc(state.topics)}"></label><button id="save">保存偏好</button></article>
 <article><label>从文件导入<input type="file" accept=".json"></label><button id="export">导出活动列表</button>
 <label>公开 JSON 地址<input id="source" type="url" value="${esc(state.source)}"></label>
 <p>仅手动拉取。目标站点会看到你的网络请求，需支持跨域读取。请勿填写带密钥的地址。</p>
 <button id="fetch">读取并记住来源</button> <button id="forget">忘记来源</button></article>`;
  $("#save").onclick = () => {
    state.city = $("#city").value.trim();
    state.topics = $("#topics").value.trim();
    save();
    go(0);
  };
  $("#export").onclick = () =>
    download("events.json", JSON.stringify(state.items.map(validate), null, 2));
  $("[type=file]").onchange = async (e) => {
    try {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 1048576) throw Error("文件大于 1 MiB");
      merge(JSON.parse(await f.text()));
    } catch (err) {
      notify(err.message);
    }
  };
  $("#forget").onclick = () => {
    state.source = "";
    save();
    go(3);
  };
  $("#fetch").onclick = async () => {
    try {
      const url = new URL($("#source").value);
      if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
        throw Error("请使用没有登录信息和查询参数的 HTTPS 地址");
      const res = await fetch(url, {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw Error("HTTP " + res.status);
      const reader = res.body.getReader(),
        parts = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if ((size += value.length) > 1048576) {
          await reader.cancel();
          throw Error("清单超过 1 MiB");
        }
        parts.push(value);
      }
      merge(JSON.parse(await new Blob(parts).text()));
      state.source = url.href;
      save();
    } catch {
      notify("读取失败，请检查 HTTPS 地址、跨域设置和 JSON 格式。");
    }
  };
});
main.onclick = (e) => {
  const act = e.target.dataset.act;
  if (!act) return;
  const x = state.items.find((x) => x.id === e.target.closest("article").dataset.id);
  if (act === "ics") return calendar(x);
  if (act === "remove") {
    if (!confirm("移除这条活动？")) return;
    state.items = state.items.filter((y) => y !== x);
  } else x[act] = !x[act];
  save();
  list(+$("nav .on").dataset.tab);
};
