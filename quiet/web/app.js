import { $, main, esc, state, save, notify, nav, download } from "./ui.js";
import guides from "./guides.js";
state.logs ??= [];
state.days ??= [0];
let session, ctx, interval;
const dateKey = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
function audio(mode) {
  if (mode === "silent") return;
  try {
    ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    noise.buffer = buffer;
    noise.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = mode === "rain" ? 1800 : 470;
    gain.gain.value = mode === "rain" ? 0.09 : 0.17;
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
    if (mode === "water") {
      const lfo = ctx.createOscillator(),
        depth = ctx.createGain();
      lfo.frequency.value = 0.13;
      depth.gain.value = 165;
      lfo.connect(depth).connect(filter.frequency);
      lfo.start();
    }
  } catch {
    notify("音频不可用，已转为静音。");
  }
}
function stop() {
  clearInterval(interval);
  session = null;
  ctx?.close();
  ctx = null;
}
function play(guide) {
  stop();
  session = { guide, started: Date.now(), duration: guide.minutes * 60, paused: 0 };
  audio(state.sound || "silent");
  main.innerHTML = `<article class="center"><b>${guide.title}</b><div id="clock"></div>
 <h2 id="phase"></h2><p id="cue"></p><progress></progress>
 <button id="pause">暂停</button> <button id="end">提前结束</button></article>`;
  $("#pause").onclick = () => {
    if (session.paused) {
      session.started += Date.now() - session.paused;
      session.paused = 0;
      ctx?.resume();
    } else {
      session.paused = Date.now();
      ctx?.suspend();
    }
    $("#clock").style.animationPlayState = session.paused ? "paused" : "running";
    $("#pause").textContent = session.paused ? "继续" : "暂停";
  };
  $("#end").onclick = () => finish(false);
  interval = setInterval(tick, 250);
  tick();
}
function tick() {
  if (!session || session.paused) return;
  const t = Math.floor((Date.now() - session.started) / 1000),
    left = session.duration - t;
  if (left <= 0) {
    finish(true);
    return;
  }
  const [, title, text] = session.guide.cues.filter((c) => c[0] <= t).at(-1) || [
    0,
    "慢慢来",
    "让呼吸自然发生。",
  ];
  $("#clock").textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  $("#phase").textContent = title;
  $("#cue").textContent = text;
  $("progress").value = t / session.duration;
}
function finish(done) {
  const { guide, started, paused, duration } = session;
  const seconds = done ? duration : Math.max(0, Math.floor(((paused || Date.now()) - started) / 1000));
  stop();
  state.logs.unshift({ at: Date.now(), title: guide.title, seconds, done, note: "" });
  save();
  go(2);
  notify(done ? "练习完成，慢慢回来。" : "记录了本次停留时间。");
}
const go = nav(["引导练习", "独处计划", "手记"], (i) => {
  if (session) stop();
  $("#badge").textContent = state.logs.filter((x) => x.done).length + " 次完成";
  if (i === 2) {
    main.innerHTML =
      '<button id="export">导出手记</button>' +
      state.logs
        .map(
          (x, j) => `<article>
     <small>${new Date(x.at).toLocaleString()} · ${x.seconds} 秒</small><h3>${esc(x.title)} ${x.done ? "✓" : ""}</h3>
     <textarea data-index="${j}" placeholder="此刻有什么感受？">${esc(x.note)}</textarea><button data-del="${j}">移除记录</button></article>`,
        )
        .join("");
    $("#export").onclick = () => download("journal.json", JSON.stringify(state.logs, null, 2));
    return;
  }
  main.innerHTML =
    `<article>环境声 <select id="sound"><option value="silent">静音</option><option value="rain">细雨</option><option value="water">溪流</option></select>
 <small>请保持页面打开，切换栏目会结束当前练习。</small></article>` +
    (i
      ? `<article><h2>每周留白</h2><p>选定日期进入本页时显示提醒。</p><div class="row">${[..."日一二三四五六"].map((x, d) => `<button class="${state.days.includes(d) ? "on" : ""}" data-day="${d}">${x}</button>`).join("")}</div>
 <label>时长（分钟）<input id="minutes" type="number" value="${state.minutes || 10}" min="1" max="120"></label><button id="timer">开始独处</button></article>`
      : (state.days.includes(new Date().getDay()) &&
        !state.logs.some((x) => x.done && dateKey(new Date(x.at)) === dateKey(new Date()))
          ? "<p>今天是你选的独处日。</p>"
          : "") +
        guides
          .map(
            (g, j) =>
              `<article><b>${g.minutes} 分钟</b><h2>${g.title}</h2><p>${g.desc}</p><button class="primary" data-start="${j}">开始练习</button></article>`,
          )
          .join(""));
  $("#sound").value = state.sound || "silent";
  $("#sound").onchange = (e) => {
    state.sound = e.target.value;
    save();
  };
});
main.oninput = (e) => {
  if (e.target.dataset.index) {
    state.logs[e.target.dataset.index].note = e.target.value;
    save();
  }
};
main.onclick = (e) => {
  const { start, day, del } = e.target.dataset;
  if (start != null) play(guides[start]);
  if (day != null) {
    state.days = state.days.includes(+day)
      ? state.days.filter((d) => d !== +day)
      : [...state.days, +day];
    save();
    go(1);
  }
  if (del != null && confirm("删除这次记录和手记？")) {
    state.logs.splice(+del, 1);
    save();
    go(2);
  }
  if (e.target.id === "timer") {
    const minutes = +$("#minutes").value;
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120)
      return notify("请填写 1 到 120 的整数。");
    state.minutes = minutes;
    save();
    play({ title: "独处", minutes, cues: [] });
  }
};
