import { $, main, esc, state, save, notify, nav } from "./ui.js";
import { games, gameCards, mountGame } from "./games.mjs";
import stories from "./stories.js";
let close;
state.favorites ??= [];
const go = nav(["小游戏", "短篇", "收藏", "休息时长"], (i) => {
  close?.();
  close = null;
  if (!i) main.innerHTML = '<div class="grid">' + gameCards() + "</div>";
  else if (i === 3)
    main.innerHTML =
      '<article><h2>到点提醒</h2><p>在本页打开时生效，游戏会自动保存。</p><div class="row">' +
      [5, 10, 20, 30, 0]
        .map((t) => `<button data-time="${t}">${t ? t + " 分钟" : "关闭"}</button>`)
        .join("") +
      "</div></article>";
  else
    main.innerHTML =
      stories
        .map(({ title, body }, j) => {
          const liked = state.favorites.includes(j);
          if (i === 2 && !liked) return "";
          return `<details><summary>${esc(title)}</summary><p>${esc(body).replaceAll("\n", "<br>")}</p><button data-star="${j}">${liked ? "取消收藏" : "收藏"}</button></details>`;
        })
        .join("") || "<article>打开短篇，收藏想重读的故事。</article>";
});
main.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { id, star, time } = b.dataset;
  if (id && Object.hasOwn(games, id)) {
    const g = games[id];
    main.innerHTML = `<section class="puzzle ${id}"><h1>${g.title}</h1><p>${g.hint}</p>
     <div class="puzzle-grid"></div><p class="puzzle-note"></p><div class="puzzle-tools"></div><button data-move="new">新游戏</button></section>`;
    close = mountGame(main.firstChild, id);
  }
  if (star != null) {
    const liked = state.favorites.includes(+star);
    state.favorites = liked ? state.favorites.filter((n) => n !== +star) : [...state.favorites, +star];
    b.textContent = liked ? "收藏" : "取消收藏";
    save();
    if (liked && $("nav .on").dataset.tab === "2") go(2);
  }
  if (time != null) {
    state.end = +time ? Date.now() + time * 60000 : 0;
    save();
    tick();
    go(0);
  }
};
function tick() {
  const left = Math.ceil((state.end - Date.now()) / 1000);
  if (state.end && left <= 0) {
    state.end = 0;
    save();
    notify("时间到了，放松眼睛，活动一下。");
  }
  $("#badge").textContent = state.end ? Math.floor(left / 60) + "分 " + (left % 60) + "秒" : "";
}
tick();
setInterval(tick, 1000);
