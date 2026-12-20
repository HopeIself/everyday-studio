export const games = {
  bloom: {
    title: "合数花园",
    hint: "滑动或按方向键，让相同数字相遇。合到 96 的倍数会开花，清掉一个最小数字。",
    art: ["3", "6", "✿", "", "12", "", "", "24", "3"],
  },
  mines: {
    title: "扫雷",
    hint: "数字表示周围八格的雷数。第一步安全，按插旗键或右键标记。",
    art: ["⚑", "1", "", "1", "2", "", "", "1", "⚑"],
  },
  sudoku: {
    title: "数独",
    hint: "选格后填数字。每行、每列和每个九宫格内，1 到 9 各出现一次。",
    art: ["5", "", "7", "", "3", "9", "2", "", "6"],
  },
};
const key = (name) => "relax.puzzle.v1." + name;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function spatial(n, i) {
  return range(n * n).filter(
    (j) =>
      j !== i &&
      Math.abs((i % n) - (j % n)) <= 1 &&
      Math.abs(Math.floor(i / n) - Math.floor(j / n)) <= 1,
  );
}
function spawn(board) {
  const empty = range(25).filter((i) => !board[i]);
  if (empty.length) board[pick(empty)] = Math.random() < 0.85 ? 3 : 6;
}
export function slide(board, direction) {
  const next = Array(25).fill(0);
  let flowers = 0;
  for (let i = 0; i < 5; i++) {
    const row = range(5).map((j) => (["left", "right"].includes(direction) ? i * 5 + j : j * 5 + i));
    if (["right", "down"].includes(direction)) row.reverse();
    const values = row.map((j) => board[j]).filter(Boolean);
    let pos = 0;
    for (let j = 0; j < values.length; j++) {
      let n = values[j];
      if (n === values[j + 1]) {
        n *= 2;
        j++;
        if (n >= 96) flowers++;
      }
      next[row[pos++]] = n;
    }
  }
  return { next, flowers, changed: next.some((v, i) => v !== board[i]) };
}
function shift(state, direction) {
  const { next, flowers, changed } = slide(state.board, direction);
  if (!changed) return;
  state.undo = { board: state.board, blooms: state.blooms };
  for (let n = 0; n < flowers; n++) {
    const min = Math.min(...next.filter(Boolean));
    if (min < 96) next[next.indexOf(min)] = 0;
  }
  state.blooms += flowers;
  spawn(next);
  state.board = next;
  state.done = !["left", "right", "up", "down"].some((dir) => slide(next, dir).changed);
}

export function reveal(state, cell, mark) {
  const around = (i) => spatial(8, i);
  if (state.done || state.open.includes(cell)) return;
  if (mark) {
    if (state.flags.includes(cell)) state.flags = state.flags.filter((i) => i !== cell);
    else if (state.flags.length < 9) state.flags.push(cell);
    return;
  }
  if (state.flags.includes(cell)) return;
  if (!state.mines.length) {
    const safe = [cell, ...around(cell)];
    state.mines = shuffled(range(64).filter((n) => !safe.includes(n))).slice(0, 9);
  }
  if (state.mines.includes(cell)) {
    state.done = "hit";
    return;
  }
  const pending = [cell];
  while (pending.length) {
    const i = pending.pop();
    if (state.open.includes(i) || state.flags.includes(i)) continue;
    state.open.push(i);
    const neighbors = around(i);
    if (!neighbors.some((n) => state.mines.includes(n))) pending.push(...neighbors);
  }
  if (state.open.length === 55) state.done = "won";
}

const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
const peers = range(81).map((i) =>
  range(81).filter(
    (j) => i !== j && (i % 9 === j % 9 || Math.floor(i / 9) === Math.floor(j / 9) || box(i) === box(j)),
  ),
);
const digits = range(9).map((n) => n + 1);
// Removing a clue is safe only when the remaining grid has one solution.
export function solutions(board) {
  let cell = -1,
    options;
  for (let i = 0; i < 81; i++) {
    if (board[i]) continue;
    const used = new Set(peers[i].map((j) => board[j]));
    const allowed = digits.filter((n) => !used.has(n));
    if (!allowed.length) return 0;
    if (cell === -1 || allowed.length < options.length) {
      cell = i;
      options = allowed;
    }
    if (allowed.length === 1) break;
  }
  if (cell === -1) return 1;
  let count = 0;
  for (const n of options) {
    board[cell] = n;
    count += solutions(board);
    board[cell] = 0;
    if (count > 1) return 2;
  }
  return count;
}
export function newGame(name) {
  if (name === "bloom") {
    const board = Array(25).fill(0);
    for (let n = 0; n < 5; n++) spawn(board);
    return { board, blooms: 0 };
  }
  if (name === "mines") return { open: [], mines: [], flags: [] };
  const axis = () => shuffled(range(3)).flatMap((g) => shuffled(range(3)).map((n) => 3 * g + n));
  const rows = axis(),
    cols = axis(),
    order = shuffled(digits);
  const answer = rows.flatMap((r) => cols.map((c) => order[(r * 3 + Math.floor(r / 3) + c) % 9]));
  const clues = answer.slice();
  let blanks = 0;
  for (const i of shuffled(range(81))) {
    clues[i] = 0;
    if (solutions(clues) !== 1) clues[i] = answer[i];
    else if (++blanks >= 40) break;
  }
  return { answer, clues, board: clues.slice() };
}

function read(name) {
  try {
    const s = JSON.parse(localStorage.getItem(key(name)));
    if (!s || s.done) return null;
    if (name === "mines")
      return [s.open, s.flags, s.mines].every(
        (a) => Array.isArray(a) && a.every((i) => Number.isInteger(i) && i >= 0 && i < 64),
      )
        ? s
        : null;
    const valid = (a) =>
      Array.isArray(a) &&
      a.length === (name === "bloom" ? 25 : 81) &&
      a.every((n) => Number.isSafeInteger(n) && n >= 0);
    return valid(s.board) && (name === "bloom" || (valid(s.clues) && valid(s.answer))) ? s : null;
  } catch {
    return null;
  }
}
export function gameCards() {
  return Object.entries(games)
    .map(
      ([name, g]) => `<button class="puzzle-card ${name}" data-action="play-game" data-id="${name}">
    <span class="puzzle-art" aria-hidden="true">${g.art.map((n) => `<b>${n}</b>`).join("")}</span>
    <span><strong>${g.title}</strong><span>${{ bloom: "滑动合并，收集花朵", mines: "8 × 8 · 9 颗雷", sudoku: "9 × 9 · 轻松难度" }[name]}</span></span>
    <em>${read(name) ? "继续" : "开始"} ›</em></button>`,
    )
    .join("");
}

export function mountGame(root, name) {
  let s = read(name) || newGame(name),
    selected = s.clues?.indexOf(0),
    mark = false,
    start;
  const grid = root.querySelector(".puzzle-grid");
  const tools = root.querySelector(".puzzle-tools");
  const live = root.querySelector(".puzzle-note");
  const action = (code, text, on = false) =>
    `<button data-move="${code}" class="${on ? "marked" : ""}">${text}</button>`;
  function paint() {
    let msg = "";
    if (name === "bloom") {
      grid.innerHTML = s.board
        .map(
          (n) =>
            `<span class="seed tone${n ? Math.min(7, Math.log2(n / 3) + 1) : 0}">${n || ""}</span>`,
        )
        .join("");
      tools.innerHTML =
        ["left", "up", "down", "right"].map((k, i) => action(k, ["←", "↑", "↓", "→"][i])).join("") +
        action("undo", "撤销");
      msg = s.done ? "没有可移动的位置了，可撤销或换一局。" : "✿  已开花 " + s.blooms + " 次";
    } else if (name === "mines") {
      grid.innerHTML = range(64)
        .map((i) => {
          const open = s.open.includes(i);
          const count = open ? spatial(8, i).filter((n) => s.mines.includes(n)).length : 0;
          const symbol = s.done && s.mines.includes(i) ? "✹" : s.flags.includes(i) ? "⚑" : count || "";
          return `<button data-cell="${i}" class="${open ? "open" : ""} n${count}" aria-label="${Math.floor(i / 8) + 1}行${(i % 8) + 1}列 ${symbol || (open ? "空" : "未打开")}">${symbol}</button>`;
        })
        .join("");
      tools.innerHTML = action("dig", "翻开", !mark) + action("flag", "⚑ 插旗", mark);
      msg =
        s.done === "won"
          ? "全部安全格都找到了！"
          : s.done
            ? "碰到雷了，休息一下也好。"
            : "剩余旗子 " + (9 - s.flags.length) + " · 已翻开 " + s.open.length + " / 55";
    } else {
      grid.innerHTML = s.board
        .map((n, i) => {
          const clash = n && peers[i].some((j) => s.board[j] === n);
          const cls = [
            s.clues[i] ? "given" : "",
            selected === i ? "selected" : peers[selected]?.includes(i) ? "peer" : "",
            clash ? "clash" : "",
          ].join(" ");
          return `<button data-cell="${i}" class="${cls}" aria-label="${Math.floor(i / 9) + 1}行${(i % 9) + 1}列 ${n || "空"}">${n || ""}</button>`;
        })
        .join("");
      tools.innerHTML =
        digits.map((n) => action(n, n)).join("") + action("clear", "擦除") + action("hint", "提示");
      s.done = s.board.every((v, i) => v === s.answer[i]);
      msg = s.done
        ? "填完了，所有数字都正确！"
        : s.board.some((v, i) => v && peers[i].some((j) => s.board[j] === v))
          ? "红色数字重复了"
          : "还有 " + s.board.filter((n) => !n).length + " 格";
    }
    try {
      localStorage.setItem(key(name), JSON.stringify(s));
    } catch {
      msg += " · 无法保存";
    }
    live.textContent = msg;
  }
  function move(code, cell) {
    if (code === "new") {
      s = newGame(name);
      selected = s.clues?.indexOf(0);
      mark = false;
    } else if (name === "bloom") {
      if (code === "undo") {
        if (s.undo) {
          Object.assign(s, s.undo);
          delete s.undo;
          s.done = false;
        }
      } else if (["left", "up", "right", "down"].includes(code)) shift(s, code);
    } else if (s.done) return;
    else if (name === "mines") {
      if (cell !== undefined) reveal(s, cell, code === "flag" || mark);
      else mark = code === "flag";
    } else if (cell !== undefined) selected = cell;
    else if (code === "hint") {
      if (s.board[selected] === s.answer[selected])
        selected = s.board.findIndex((v, i) => v !== s.answer[i]);
      s.board[selected] = s.answer[selected];
    } else if (!s.clues[selected]) s.board[selected] = Number(code) || 0;
    paint();
  }
  root.addEventListener("click", (event) => {
    const { move: code, cell } = event.target.dataset;
    if (code || cell !== undefined) move(code, cell === undefined ? undefined : Number(cell));
  });
  grid.oncontextmenu = (e) => {
    if (name !== "mines" || e.target.dataset.cell === undefined) return;
    e.preventDefault();
    move("flag", Number(e.target.dataset.cell));
  };
  if (name === "bloom") {
    grid.onpointerdown = (e) => {
      start = [e.clientX, e.clientY];
      grid.setPointerCapture(e.pointerId);
    };
    grid.onpointercancel = () => {
      start = null;
    };
    grid.onpointerup = (e) => {
      if (!start) return;
      const dx = e.clientX - start[0],
        dy = e.clientY - start[1];
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= 18)
        move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
    };
  }
  const keyboard = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.hidden) return;
    if (name === "bloom" && /^Arrow/.test(e.key)) {
      e.preventDefault();
      move(e.key.slice(5).toLowerCase());
    }
    if (name === "sudoku" && /^(\d|Delete|Backspace)$/.test(e.key)) {
      e.preventDefault();
      move(e.key);
    }
  };
  window.addEventListener("keydown", keyboard);
  paint();
  return () => window.removeEventListener("keydown", keyboard);
}
