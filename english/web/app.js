import { $, main, esc, state, save, notify, nav, download } from "./ui.js";
import { addRating, gradeNames, localDay } from "./recall.js";
const starters = [
  ["take turns", "轮流", "We take turns cooking."],
  ["on time", "准时", "The train arrived on time."],
  ["look up", "查阅", "Look up the word in a dictionary."],
  ["pick up", "接人", "Can you pick me up at six?"],
  ["for a change", "换个花样", "Let’s walk for a change."],
  ["run out of", "用尽", "We ran out of milk."],
  ["take a break", "休息一下", "Shall we take a break?"],
  ["make sense", "讲得通", "That makes sense to me."],
  ["in advance", "提前", "Please book in advance."],
  ["by the way", "顺便一提", "By the way, where do you live?"],
  ["try on", "试穿", "May I try this on?"],
  ["check in", "登记入住", "We can check in at noon."],
  ["get along", "相处", "They get along well."],
  ["keep in touch", "保持联系", "Let’s keep in touch."],
  ["figure out", "弄清楚", "We can figure it out together."],
  ["carry on", "继续", "Please carry on with the story."],
];
const tasks = [
  ["问路", "Ask how to get to the nearest park.", "说明目的地，再确认一个转弯位置。"],
  ["商店", "Ask to try on a jacket in another size.", "描述物品，再说明想要的尺码。"],
  ["午餐", "Suggest a place for lunch and agree on a time.", "提出地点并确认时间。"],
  ["周末", "Describe a weekend plan and a backup option.", "说出原计划和下雨时的备选方案。"],
];
state.deck ??= starters.map(([word, meaning, example]) => ({ word, meaning, example }));
state.talk ??= {};
const due = () => state.deck.filter((c) => !c.review || c.review.due <= localDay());
function say(text) {
  const voice = window.speechSynthesis?.getVoices().find((v) => v.localService && /^en/i.test(v.lang));
  if (!voice) return notify("未找到本机英语语音，请按例句朗读。");
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.rate = 0.88;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
window.speechSynthesis?.getVoices();
function card() {
  const q = due(),
    c = q[0];
  $("#badge").textContent = q.length + " 待复习";
  if (!c) {
    main.innerHTML = "<article><h2>今日复习完成</h2>可以补充词条，或练一段口语。</article>";
    return;
  }
  main.innerHTML = `<article class="center"><small>先回忆意思，再核对</small><h2>${esc(c.word)}</h2>
 <button id="listen">本机朗读</button> <button class="primary" id="show">查看答案</button>
 <div hidden id="answer"><h3>${esc(c.meaning)}</h3><p>${esc(c.example)}</p><p>${esc(c.memo)}</p>
 ${[1, 2, 3].map((n) => `<button data-grade="${n}">${gradeNames[n]}</button>`).join(" ")}</div></article>`;
  $("#listen").onclick = () => say(c.word);
  $("#show").onclick = (e) => {
    e.target.hidden = true;
    $("#answer").hidden = false;
  };
  for (const b of main.querySelectorAll("[data-grade]"))
    b.onclick = () => {
      c.review = addRating(c.review, localDay(), +b.dataset.grade, Date.now());
      save();
      notify("下次复习 " + c.review.due);
      card();
    };
}
function add(rows) {
  const seen = new Set(state.deck.map((x) => x.word.toLowerCase()));
  let count = 0;
  for (const a of rows) {
    const [word, meaning, example = "", memo = ""] = a.split("\t").map((x) => x.trim());
    if (!word || !meaning || seen.has(word.toLowerCase())) continue;
    state.deck.push({ word, meaning, example, memo });
    seen.add(word.toLowerCase());
    count++;
  }
  save();
  notify("新增 " + count + " 条");
  go(1);
}
const go = nav(["今日复习", "词库", "口语练习"], (i) => {
  if (i === 0) return card();
  if (i === 2) {
    main.innerHTML = tasks
      .map(
        ([name, prompt, goal], j) => `<article><b>${name} · ${state.talk[j]?.count || 0} 次</b>
    <h2>${prompt}</h2><p>${goal}</p><textarea placeholder="练习后写下自己的回答">${esc(state.talk[j]?.text)}</textarea>
    <button data-say="${j}">朗读题目</button> <button data-done="${j}">记录练习</button></article>`,
      )
      .join("");
    return;
  }
  main.innerHTML = `<details><summary>添加或导入词条</summary>
 <form><input required placeholder="单词或短语"><input required placeholder="中文释义"><input placeholder="例句"><input placeholder="记忆提示"><button>添加</button></form>
 <label>导入 UTF-8 TSV，每行依次为词条、释义、例句、提示，用制表符分隔。<input type="file" accept=".tsv,.txt"></label>
 <button id="export">导出词库 TSV</button></details><input id="find" type="search" placeholder="搜索词库"><div id="list"></div>`;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    add([[...e.target.querySelectorAll("input")].map((x) => x.value).join("\t")]);
  };
  $("[type=file]").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 750000) return notify("文件过大");
    add((await f.text()).split(/\r?\n/));
  };
  $("#export").onclick = () =>
    download(
      "words.tsv",
      state.deck
        .map((c) =>
          [c.word, c.meaning, c.example, c.memo]
            .map((v) => (/^[=+@-]/.test(v) ? "'" + v : v))
            .join("\t"),
        )
        .join("\n"),
      "text/plain",
    );
  const filter = () =>
    ($("#list").innerHTML = state.deck
      .map((c, j) =>
        (c.word + c.meaning).toLowerCase().includes($("#find").value.toLowerCase())
          ? `<details><summary>${esc(c.word)} · ${esc(c.meaning)}</summary><p>${esc(c.example)}</p>
  <small>下次复习 ${c.review?.due || "今天"}</small><input data-memo="${j}" value="${esc(c.memo)}" placeholder="记忆提示"><button data-remove="${j}">移除</button></details>`
          : "",
      )
      .join(""));
  $("#find").oninput = filter;
  filter();
});
main.onchange = (e) => {
  const j = e.target.dataset.memo;
  if (j != null) {
    state.deck[j].memo = e.target.value;
    save();
  }
};
main.onclick = (e) => {
  const { done, say: index, remove } = e.target.dataset;
  if (index != null) say(tasks[index][1]);
  if (done != null) {
    state.talk[done] = {
      text: e.target.parentNode.querySelector("textarea").value,
      count: (state.talk[done]?.count || 0) + 1,
    };
    save();
    go(2);
  }
  if (remove != null && confirm("移除词条和复习记录？")) {
    state.deck.splice(+remove, 1);
    save();
    go(1);
  }
};
