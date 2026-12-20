import { $, main, esc, state, save, notify, nav, download } from "./ui.js";
import lessons from "./lessons.js";
import topics from "./training.js";
state.checked ??= [];
state.passed ??= [];
state.notes ??= {};
let chapter = 0,
  topic = 0;
function stats() {
  $("#badge").textContent = state.checked.length + "/" + lessons.flatMap((l) => l.steps).length + " 步";
}
function menu(items, index) {
  return `<select aria-label="单元">${items.map((v, i) => `<option value="${i}" ${i === index ? "selected" : ""}>${i + 1} · ${esc(v)}</option>`).join("")}</select>`;
}
function lesson() {
  const c = lessons[chapter];
  main.innerHTML =
    menu(
      lessons.map((l) => l.phase),
      chapter,
    ) +
    c.steps
      .map(([tag, name, text], j) => {
        const id = chapter + "-" + j;
        return `<article><b>${j + 1} · ${esc(tag)}</b><h2>${esc(name)}</h2><p>${esc(text)}</p>
   <label><input type="checkbox" value="${id}" ${state.checked.includes(id) ? "checked" : ""}> 已验证这一步</label></article>`;
      })
      .join("") +
    '<h3>相关练习</h3><div class="row">' +
    topics
      .map((t, j) =>
        t.lessons.includes(c.id) ? `<button data-topic="${j}">${esc(t.name)}</button>` : "",
      )
      .join("") +
    "</div>";
  $("select").onchange = (e) => {
    chapter = +e.target.value;
    lesson();
  };
  for (const box of main.querySelectorAll("input"))
    box.onchange = () => {
      state.checked = state.checked.filter((v) => v !== box.value);
      if (box.checked) state.checked.push(box.value);
      save();
      stats();
    };
}
function practice() {
  const t = topics[topic];
  main.innerHTML =
    menu(
      topics.map((v) => v.name),
      topic,
    ) +
    `<article><h2>${esc(t.name)}</h2>${["input", "action", "output", "repair"].map((k, j) => `<b>${["准备", "操作", "交付", "排查"][j]}</b><p>${esc(t[k])}</p>`).join("")}
 <small>以下命令仅供阅读。请在单独的练习仓库核对路径后操作。</small></article>` +
    t.commands
      .map(
        (c) =>
          `<details><summary>${esc(c.goal)}</summary>${esc(c.where)}<pre>${esc(c.cmd)}</pre>示例结果<pre>${esc(c.sample)}</pre>${esc(c.read)}</details>`,
      )
      .join("") +
    t.items
      .map(
        (
          q,
          j,
        ) => `<article><b>练习 ${j + 1} ${state.passed.includes(topic + "-" + j) ? "✓" : ""}</b><p>${esc(q.ask)}</p>
 ${q.evidence ? "<pre>" + esc(q.evidence) + "</pre>" : ""}
 ${
   q.options
     ? q.options
         .map((op, n) => `<p><button data-q="${j}" data-n="${n}">${esc(op)}</button></p>`)
         .join("")
     : `<input placeholder="输入完整命令"><button data-q="${j}">核对命令</button><details><summary>提示</summary>${esc(q.tip)}<pre>${esc(q.parts.join(" "))}</pre></details>`
 }
 <p role="status"></p></article>`,
      )
      .join("");
  $("select").onchange = (e) => {
    topic = +e.target.value;
    practice();
  };
}
const go = nav(["课程", "专项练习", "项目手记"], (i) => {
  stats();
  if (!i) return lesson();
  if (i === 1) return practice();
  main.innerHTML = `<article><b>已通过 ${state.passed.length} / ${topics.flatMap((t) => t.items).length} 题</b>
 <label>练习项目<input value="${esc(state.project)}" placeholder="示例 · 报价工具"></label>
 ${lessons.map((l, j) => `<label>${esc(l.phase)}<textarea data-note="${j}" placeholder="记录起点、改动、验收结果和下一步">${esc(state.notes[j])}</textarea></label>`).join("")}
 <button id="export">导出进度和手记</button></article>`;
  $("input").oninput = (e) => {
    state.project = e.target.value;
    save();
  };
  for (const el of main.querySelectorAll("textarea"))
    el.oninput = () => {
      state.notes[el.dataset.note] = el.value;
      save();
    };
  $("#export").onclick = () => download("practice.json", JSON.stringify(state, null, 2));
});
main.onclick = (e) => {
  const { topic: id, q: j, n } = e.target.dataset;
  if (id != null) {
    topic = +id;
    go(1);
    window.scrollTo(0, 0);
  }
  if (j == null) return;
  const q = topics[topic].items[j],
    area = e.target.closest("article");
  const correct = q.options
    ? +n === q.answer
    : area.querySelector("input").value.trim().replace(/\s+/g, " ") === q.parts.join(" ");
  area.querySelector("[role=status]").textContent =
    (correct ? "正确。" : "再试试。") + (q.options ? q.reasons[n] : q.tip);
  const key = topic + "-" + j;
  if (correct && !state.passed.includes(key)) {
    state.passed.push(key);
    save();
    notify("练习已通过");
    area.querySelector("b").textContent += " ✓";
  }
};
