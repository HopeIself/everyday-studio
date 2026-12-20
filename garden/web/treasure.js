(() => {
  "use strict";

  const places = [
    {
      id: "oak",
      name: "橡树",
      number: 12,
      art: '<path fill="#b4895e" d="M27 24h7l1 16H24l4-8z"/><path fill="#80a864" d="M18 28c-12 1-13-11-5-14 0-10 12-14 18-7 9-6 18 0 17 8 8 6 2 17-8 14-5 5-15 3-16-1z"/><path d="m23 22 6 3 7-7"/>',
    },
    {
      id: "bridge",
      name: "木桥",
      number: 24,
      art: '<path stroke="#75a5ab" d="M5 34q6 4 12 0t12 0t12 0t11 0m-43 5q6 3 12 0t12 0t12 0"/><path fill="#d9a870" d="M6 26q23-23 46 0v7Q29 12 6 33z"/><path d="M9 25v-9m10 3v-8m11 6V8m10 12v-9m9 16v-9M9 17q20-16 40 2"/>',
    },
    {
      id: "cabin",
      name: "木屋",
      number: 18,
      art: '<path fill="#c2976a" d="M12 23h34v15H12z"/><path fill="#bb7954" d="m6 23 23-18 23 18H6z"/><path fill="#f6db99" d="M17 26h8v7h-8z"/><path fill="#886848" d="M32 26h8v12h-8z"/><path d="M9 39h40"/>',
    },
    {
      id: "pond",
      name: "池塘",
      number: 32,
      art: '<path fill="#92c5cf" d="M7 25q2-6 12-6c9-6 12 2 22 0 11 0 15 7 8 12-7 8-17 2-25 5-15 3-22-4-17-11z"/><path stroke="#477e86" d="M17 28q5 2 9 0m5 4q4 1 7-1"/><path stroke="#55794e" d="M40 20v-9m4 9 3-13"/><path stroke="#97694b" stroke-width="3.8" d="M40 12V7m7 2 1-4"/>',
    },
    {
      id: "sign",
      name: "路标",
      number: 36,
      art: '<path fill="#b2895e" d="M26 9h6v30h-6z"/><path fill="#e5bc76" d="M14 8h29l6 6-6 5H14z"/><path fill="#cfa374" d="m9 25 6-5h25v10H15z"/><path d="M21 13h15m-16 12h10M20 40h18"/>',
    },
    {
      id: "tower",
      name: "灯塔",
      number: 48,
      art: '<path fill="#faebcf" d="M24 18h10l7 21H18z"/><path fill="#c57d61" d="m22 27 14-5 2 6-18 6z"/><path fill="#edc26f" d="M23 10h13v9H23z"/><path fill="#8d9b82" d="m20 10 10-7 10 7z"/><path d="M20 19h18m-23 21h29M10 13h5m29 0h6"/>',
    },
    {
      id: "tent",
      name: "帐篷",
      number: 15,
      art: '<path fill="#dfad69" d="M6 35 27 8l24 27z"/><path fill="#efc78d" d="M27 8 36 35H7z"/><path fill="#826749" d="m21 35 6-14 5 14z"/><path d="m24 5 5 5 2-5M8 32l-4 6m45-7 5 7"/>',
    },
    {
      id: "mill",
      name: "风车",
      number: 27,
      art: '<path fill="#d5a076" d="m23 20 11-1 4 20H19z"/><path fill="#e9c978" d="m27 16-8-12-5 4 11 10m5-2L42 8l4 5-15 6m0 2 9 11-5 4-7-14m-3-2-13 9-3-6 14-6"/><circle cx="28" cy="19" r="3" fill="#87664d"/><path d="M16 39h24"/>',
    },
    {
      id: "cave",
      name: "山洞",
      number: 42,
      art: '<path fill="#a0a790" d="m5 35 8-17 8-10 12-3 11 10 9 20z"/><path fill="#687263" d="m17 35 5-13 7-5 8 4 6 14z"/><path stroke="#788772" d="m12 23 9-5m10-8 5 5"/><path d="M5 36h48"/>',
    },
  ];
  const rounds = [
    [
      {
        id: "trail-north-east",
        kind: "语文方向",
        target: "bridge",
        clue: "从池塘往上走一格，再往右走一格。你到了哪里？",
        hint: "手指先停在池塘。往上是橡树，从橡树再向右移一格。",
        explain: "池塘的上方是橡树，橡树右边紧挨着木桥。",
      },
      {
        id: "trail-english-tent",
        kind: "英语寻物",
        target: "tent",
        clue: "Find the tent. It is below the pond.",
        hint: "pond 是池塘，below 是“在……下方”。看看池塘下面。",
        explain: "tent 是帐篷。帐篷就在池塘的正下方。",
      },
      {
        id: "trail-three-dozen",
        kind: "数学门牌",
        target: "sign",
        clue: "三袋松果，每袋 12 颗。它们的总数藏在哪块门牌上？",
        hint: "先把两袋合起来得到 24 颗，还要加上第三袋。",
        explain: "12 × 3 = 36。挂着 36 号门牌的是路标。",
      },
    ],
    [
      {
        id: "trail-sign-corner",
        kind: "语文方向",
        target: "cabin",
        clue: "从路标向北一步，再向东一步。哪处是终点？",
        hint: "北在上，东在右。从路标向上先到木桥。",
        explain: "从中央路标先到木桥，再向右，就到了木屋。",
      },
      {
        id: "trail-eight-baskets",
        kind: "数学门牌",
        target: "tower",
        clue: "八个篮子里各放 6 颗榛子。哪扇门上的数字等于榛子总数？",
        hint: "可以先算四篮是 24 颗，再想两个 24 合起来是多少。",
        explain: "8 × 6 = 48。这是灯塔的门牌号。",
      },
      {
        id: "trail-english-pond",
        kind: "英语寻物",
        target: "pond",
        clue: "Find the pond. It is to the left of the sign.",
        hint: "sign 是路标。to the left of 表示“在……左边”。",
        explain: "pond 是池塘。地图中央的路标往左一格就是池塘。",
      },
    ],
    [
      {
        id: "trail-south-west",
        kind: "语文方向",
        target: "mill",
        clue: "从灯塔出发，先向南走一格，再向西走一格。宝物藏在哪里？",
        hint: "向南就是往下，向西就是往左。从灯塔下去会先到山洞。",
        explain: "灯塔往下走到山洞，再往左走便是风车。",
      },
      {
        id: "trail-english-tree",
        kind: "英语寻物",
        target: "oak",
        clue: "Look above the pond. Find the tree.",
        hint: "above 是“在……上方”。先在地图上找到池塘。",
        explain: "tree 是树。橡树长在池塘的正上方。",
      },
      {
        id: "trail-three-crates",
        kind: "数学门牌",
        target: "cave",
        clue: "三盒彩笔，每盒 14 支。找到和总支数相同的门牌。",
        hint: "先算 3 个 10，再算 3 个 4，最后把它们加起来。",
        explain: "30 + 12 = 42。山洞旁挂着 42 号门牌。",
      },
    ],
    [
      {
        id: "trail-two-neighbours",
        kind: "语文方向",
        target: "tent",
        clue: "我在池塘的正下方，又在风车的左边。找到同时满足两条线索的地方。",
        hint: "先看池塘的下方，再看你找到的地方是否挨着风车。",
        explain: "帐篷上方是池塘，右边是风车，两条线索都对上了。",
      },
      {
        id: "trail-english-cave",
        kind: "英语寻物",
        target: "cave",
        clue: "Find the cave. It is below the tower.",
        hint: "tower 是塔，below 是“在……下方”。从灯塔往下看。",
        explain: "cave 是山洞，山洞就在灯塔下面。",
      },
      {
        id: "trail-share-equally",
        kind: "数学门牌",
        target: "cabin",
        clue: "把 36 枚松果平均分给两只松鼠。每只分到的数量对应哪块门牌？",
        hint: "试着把 30 和 6 分别分成两份，再合起来。",
        explain: "30 的一半是 15，6 的一半是 3。15 + 3 = 18，对应木屋。",
      },
    ],
  ];
  const gem =
    '<svg class="tr-gem" viewBox="0 0 32 30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path fill="#f4bf61" d="m3 11 7-7h12l7 7-13 15z"/><path d="M3 11h26m-19-7 6 22 6-22"/></svg>';
  const arrow =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>';
  let session = null;
  let panel = null;

  function nextRound() {
    const counts = new Map();
    for (const record of window.Garden.getState().history || []) {
      if (record.subject !== "treasure") continue;
      for (const id of record.treasureIds || record.ids || [])
        counts.set(id, (counts.get(id) || 0) + 1);
    }
    const usage = (set) => set.reduce((score, clue) => score + (counts.get(clue.id) || 0), 0);
    return rounds.reduce((best, candidate) => (usage(candidate) < usage(best) ? candidate : best));
  }

  function icon(place) {
    return (
      '<svg class="tr-spot-art" viewBox="0 0 58 43" aria-hidden="true" focusable="false" fill="none" stroke="#4e5d48" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      place.art +
      "</svg>"
    );
  }

  function start() {
    panel = window.Garden.openPlay();
    session = {
      clues: nextRound(),
      index: 0,
      picked: null,
      finished: false,
      exitOpen: false,
      earned: 0,
    };
    panel.onclick = onClick;
    panel.onkeydown = dialogKeys;
    render();
    panel.querySelector("h1").focus({ preventScroll: true });
  }

  function close() {
    panel.onclick = null;
    panel.onkeydown = null;
    panel.innerHTML = "";
    session = null;
    panel = null;
    window.Garden.closePlay();
  }

  function back() {
    if (!session) return false;
    if (session.finished) {
      close();
      return true;
    }
    if (session.exitOpen) {
      dismissExit();
      return true;
    }
    session.exitOpen = true;
    const shell = panel.querySelector(".tr-shell");
    shell.setAttribute("inert", "");
    shell.setAttribute("aria-hidden", "true");
    panel.insertAdjacentHTML(
      "beforeend",
      '<div class="tr-shade"><section class="tr-dialog" role="dialog" aria-modal="true" aria-labelledby="tr-exit-title"><h2 id="tr-exit-title">先回学园吗？</h2><p>这张地图的进度会清除。找到全部 3 份宝物就能收下星星。</p><button class="tr-primary" data-tr="stay">继续寻宝</button><button class="tr-secondary" data-tr="leave">退出本局</button></section></div>',
    );
    panel.querySelector('[data-tr="stay"]').focus();
    return true;
  }

  function dismissExit() {
    session.exitOpen = false;
    panel.querySelector(".tr-shade").remove();
    const shell = panel.querySelector(".tr-shell");
    shell.removeAttribute("aria-hidden");
    shell.removeAttribute("inert");
    panel.querySelector('[data-tr="back"]').focus({ preventScroll: true });
  }

  function dialogKeys(event) {
    if (!session || !session.exitOpen || event.key !== "Tab") return;
    const stay = panel.querySelector('[data-tr="stay"]');
    const leave = panel.querySelector('[data-tr="leave"]');
    if (event.shiftKey && document.activeElement === stay) {
      event.preventDefault();
      leave.focus();
    }
    if (!event.shiftKey && document.activeElement === leave) {
      event.preventDefault();
      stay.focus();
    }
  }

  function board(found) {
    const cells = places
      .map((place, pos) => {
        const picked = place.id === session.picked;
        const label =
          "第" +
          (Math.floor(pos / 3) + 1) +
          "行第" +
          ((pos % 3) + 1) +
          "列，" +
          place.name +
          "，门牌" +
          place.number;
        return (
          '<button type="button" data-tr-place="' +
          place.id +
          '" aria-label="' +
          label +
          '" class="tr-cell tr-cell-' +
          place.id +
          (picked ? (found ? " tr-found" : " tr-try") : "") +
          '"' +
          (found ? " disabled" : "") +
          ">" +
          '<span class="tr-door">' +
          place.number +
          "</span>" +
          icon(place) +
          "<strong>" +
          place.name +
          "</strong></button>"
        );
      })
      .join("");
    return (
      '<section class="tr-board"><div class="tr-map-head"><strong>森林地图</strong><span>↑ 北　↓ 南　← 西　→ 东</span></div><div class="tr-grid" role="group" aria-label="从上往下、从左往右排列的九个地点">' +
      cells +
      "</div></section>"
    );
  }

  function render() {
    const clue = session.clues[session.index];
    const found = session.picked === clue.target;
    const finishedCount = session.finished ? 3 : session.index + (found ? 1 : 0);
    const status = '<span class="tr-count">' + gem + finishedCount + " / 3</span>";
    const head =
      '<header class="tr-header"><button type="button" class="tr-back" data-tr="back" aria-label="返回学园">' +
      arrow +
      '</button><h1 tabindex="-1">林间寻宝</h1>' +
      status +
      "</header>";
    if (session.finished) {
      const route = session.clues
        .map((item) => {
          const place = places.find((spot) => spot.id === item.target);
          return "<div>" + icon(place) + "<span>" + place.name + "</span></div>";
        })
        .join("");
      panel.innerHTML =
        '<div class="tr-stage"><div class="tr-shell">' +
        head +
        '<section class="tr-result"><div class="tr-prize">' +
        gem +
        '</div><h2 tabindex="-1">三份宝物找齐啦！</h2><p>' +
        clue.explain +
        '</p><div class="tr-route" aria-label="本局找到的地点">' +
        route +
        '</div><strong class="tr-stars">获得 ' +
        session.earned +
        ' 颗星星</strong><button class="tr-primary" data-tr="again">再寻一次宝</button><button class="tr-secondary" data-tr="home">回到学园</button></section></div></div>';
      return;
    }
    const wrong = session.picked && !found;
    let message = "";
    if (found)
      message =
        '<div class="tr-message tr-success" role="status"><strong>找到宝物！</strong><span>' +
        clue.explain +
        "</span></div>";
    if (wrong)
      message =
        '<div class="tr-message tr-hint" role="status"><strong>再找找</strong><span>' +
        clue.hint +
        "</span></div>";
    panel.innerHTML =
      '<div class="tr-stage"><div class="tr-shell">' +
      head +
      '<section class="tr-card"><div class="tr-kicker">线索 ' +
      (session.index + 1) +
      " / 3 <span>" +
      clue.kind +
      '</span></div><h2 tabindex="-1">' +
      clue.clue +
      '</h2><p class="tr-instruction">读线索，点地图上的地点找宝物。</p></section>' +
      board(found) +
      message +
      (found ? '<button class="tr-primary tr-next" data-tr="next">打开下一条线索　→</button>' : "") +
      "</div></div>";
  }

  function choose(id) {
    const clue = session.clues[session.index];
    if (session.picked === clue.target || !places.some((place) => place.id === id)) return;
    session.picked = id;
    if (id === clue.target && session.index === session.clues.length - 1) {
      session.finished = true;
      const result = window.Garden.complete({
        subject: "treasure",
        answers: [],
        treasureIds: session.clues.map((item) => item.id),
      });
      session.earned = Number(result && result.earned) || 0;
    }
    render();
    const focusTarget = session.finished
      ? ".tr-result h2"
      : id === clue.target
        ? '[data-tr="next"]'
        : '[data-tr-place="' + id + '"]';
    panel.querySelector(focusTarget).focus({ preventScroll: true });
    if (session.finished) window.scrollTo(0, 0);
    else {
      const message = panel.querySelector(".tr-message");
      if (message.getBoundingClientRect().bottom > window.innerHeight)
        message.scrollIntoView({ block: "nearest" });
    }
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!session || !button || button.disabled || !panel.contains(button)) return;
    const action = button.dataset.tr;
    if (session.exitOpen) {
      if (action === "stay") dismissExit();
      if (action === "leave") close();
      return;
    }
    if (action === "back") {
      back();
      return;
    }
    if (session.finished) {
      if (action === "again") start();
      if (action === "home") close();
      return;
    }
    if (button.dataset.trPlace) choose(button.dataset.trPlace);
    else if (action === "next" && session.picked === session.clues[session.index].target) {
      session.index++;
      session.picked = null;
      render();
      window.scrollTo(0, 0);
      panel.querySelector(".tr-card h2").focus({ preventScroll: true });
    }
  }

  window.Treasure = { start, back };
})();
