(function () {
  "use strict";

  const subjects = {
    chinese: { name: "语文", icon: "book" },
    math: { name: "数学", icon: "shapes" },
    english: { name: "英语", icon: "chat" },
    sport: { name: "运动", icon: "shoe" },
    review: { name: "错题复习", icon: "leaf" },
  };
  const academic = ["chinese", "math", "english"];
  const roundSize = 3;
  const shapes = {
    back: '<path d="m14 6-6 6 6 6"/>',
    next: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    book: '<path d="M12 6C9 4 5 4 2.5 5v14c3-1 6.5-1 9.5 1 3-2 6.5-2 9.5-1V5C19 4 15 4 12 6Zm0 0v14"/>',
    shapes: '<path d="m7.5 3 5.5 9H2l5.5-9Z"/><rect x="11" y="13" width="9" height="8" rx="1.5"/>',
    chat: '<path d="M20.5 11a8 8 0 0 1-8.4 8.5H8L3.5 22l1.1-5A8.5 8.5 0 1 1 20.5 11Z"/><path d="M8.5 9h7m-7 4h4.5"/>',
    shoe: '<path d="m5.5 7 4 2 3-3c1.4 4.6 3 6.8 7 8 1.8.6 2 1.8 2 3H3.3c-.6-2.3-.3-5.8 2.2-10Z"/><path d="M3.5 20h17m-8-9.3 2-1.2m.4 3.6 2-1.2"/>',
    leaf: '<path d="M5 17C.8 6.7 12.5 4 21 4c0 10.5-4.5 17.6-13.5 14.5M3 21 15 10"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    bulb: '<path d="M8.5 16c0-2-3-3.5-3-7a6.5 6.5 0 0 1 13 0c0 3.5-3 5-3 7m-7 .5h7m-6 3h5"/>',
    star: '<path d="m12 2.6 2.9 5.9 6.5 1-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-1L12 2.6Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    shield:
      '<path d="m12 3 8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z"/><path d="m8.5 11.5 2.5 2.5 4-4"/>',
    play: '<path d="m8 4 12 8-12 8V4Z"/>',
    pause: '<path d="M8 5v14m8-14v14"/>',
    exit: '<path d="M10 4H5v16h5m-1-8h12m-5-5 5 5-5 5"/>',
  };
  let panel;
  let session;
  let timerHandle;

  function icon(name, size) {
    return (
      '<svg aria-hidden="true" focusable="false" width="' +
      (size || 22) +
      '" height="' +
      (size || 22) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      shapes[name] +
      "</svg>"
    );
  }

  function escapeText(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function action(id, label, kind, symbol) {
    return (
      '<button type="button" class="sp-button sp-' +
      kind +
      '" data-sp="' +
      id +
      '">' +
      (symbol ? icon(symbol, 19) : "") +
      "<span>" +
      label +
      "</span></button>"
    );
  }

  function showPanel() {
    stopTicker();
    panel = window.Garden.openPlay();
    panel.onclick = function (event) {
      const button = event.target.closest("button[data-sp]");
      if (button && panel.contains(button) && !button.disabled) activate(button.dataset.sp);
    };
    panel.onkeydown = function (event) {
      if (!session || !session.confirming || event.key !== "Tab") return;
      const buttons = panel.querySelectorAll('[role="dialog"] button');
      if (event.shiftKey && document.activeElement === buttons[0]) {
        event.preventDefault();
        buttons[1].focus();
      } else if (!event.shiftKey && document.activeElement === buttons[1]) {
        event.preventDefault();
        buttons[0].focus();
      }
    };
  }

  function title() {
    const info = subjects[session.subject];
    return session.subject === "review" ? info.name : info.name + "挑战";
  }

  function layout(body) {
    panel.innerHTML =
      '<div class="sp-stage sp-theme-' +
      session.subject +
      '"><div class="sp-shell">' +
      '<header class="sp-head"><button type="button" data-sp="back" class="sp-back" aria-label="返回">' +
      icon("back") +
      "</button>" +
      '<span class="sp-head-title">' +
      title() +
      "</span><span></span></header>" +
      body +
      "</div></div>";
    panel.scrollTop = 0;
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    const heading = panel.querySelector("h1");
    if (heading) heading.focus({ preventScroll: true });
  }

  function bank(subject) {
    return window.STUDY_CONTENT[subject] || [];
  }

  function pastFirst(subject) {
    const counts = new Map();
    const lastSeen = new Map();
    const state = window.Garden.getState();
    (state.history || []).forEach(function (entry, ix) {
      if (entry.subject !== subject && entry.subject !== "review") return;
      (entry.ids || []).forEach(function (id) {
        counts.set(id, (counts.get(id) || 0) + 1);
        lastSeen.set(id, ix);
      });
    });
    return bank(subject)
      .slice()
      .sort(function (a, b) {
        return (
          (counts.get(a.id) || 0) - (counts.get(b.id) || 0) ||
          (lastSeen.get(a.id) || 0) - (lastSeen.get(b.id) || 0)
        );
      });
  }

  function start(subject) {
    if (!academic.includes(subject) && subject !== "sport") return;
    showPanel();
    const ordered = pastFirst(subject);
    if (!ordered.length) {
      session = { subject: subject, view: "empty" };
      layout(
        '<section class="sp-card sp-summary"><h1 tabindex="-1">这一站还在准备</h1>' +
          action("home", "回到学园", "primary") +
          "</section>",
      );
      return;
    }
    if (subject === "sport") {
      session = { subject: subject, view: "sport", items: ordered, index: 0 };
      resetSport();
    } else {
      beginQuiz(
        subject,
        ordered.slice(0, roundSize).map(function (item) {
          return { subject: subject, item: item };
        }),
      );
    }
  }

  function mistakes() {
    const stored = window.Garden.getState().mistakes || {};
    const items = [];
    academic.forEach(function (subject) {
      bank(subject).forEach(function (item) {
        if (Object.prototype.hasOwnProperty.call(stored, item.id))
          items.push({ subject: subject, item: item });
      });
    });
    return items;
  }

  function review() {
    showPanel();
    session = { subject: "review", view: "review", filter: "all", items: mistakes() };
    showReview();
  }

  function matchingReview() {
    return session.items.filter(function (record) {
      return session.filter === "all" || record.subject === session.filter;
    });
  }

  function showReview() {
    const available = session.items.length;
    if (!available) {
      layout(
        '<section class="sp-card sp-summary"><div class="sp-stamp">' +
          icon("leaf", 38) +
          '</div><h1 tabindex="-1">错题本是空的</h1><p class="sp-muted">完成挑战后，答错的题会收在这里。</p>' +
          action("home", "回到学园", "primary") +
          "</section>",
      );
      return;
    }
    const filtered = matchingReview();
    const chips = ["all"]
      .concat(academic)
      .map(function (subject) {
        const count =
          subject === "all"
            ? available
            : session.items.filter(function (item) {
                return item.subject === subject;
              }).length;
        const name = subject === "all" ? "全部" : subjects[subject].name;
        return (
          '<button type="button" data-sp="filter-' +
          subject +
          '" class="sp-filter" aria-pressed="' +
          (session.filter === subject) +
          '">' +
          name +
          " " +
          count +
          "</button>"
        );
      })
      .join("");
    const items = filtered
      .map(function (record) {
        return (
          '<li class="sp-review-row"><span class="sp-row-icon">' +
          icon(subjects[record.subject].icon) +
          "</span><div><small>" +
          subjects[record.subject].name +
          " · " +
          escapeText(record.item.topic) +
          "</small><p>" +
          escapeText(record.item.prompt) +
          "</p></div></li>"
        );
      })
      .join("");
    layout(
      '<section class="sp-card"><div class="sp-kicker">' +
        icon("book", 18) +
        ' 我的错题本</div><h1 tabindex="-1">再试一次</h1><p class="sp-muted">完成一轮复习，答对的题会从这里移走。</p>' +
        '<div class="sp-filters" role="group" aria-label="选择复习学科">' +
        chips +
        "</div>" +
        (filtered.length
          ? action(
              "review-go",
              "开始复习（" + Math.min(roundSize, filtered.length) + " 题）",
              "primary",
              "play",
            ) +
            '<ul class="sp-review-list">' +
            items +
            "</ul>"
          : '<p class="sp-no-items">这门学科暂时没有错题。</p>') +
        "</section>",
    );
  }

  function beginQuiz(subject, records) {
    session = { subject: subject, view: "quiz", items: records, index: 0, answers: [], selected: null };
    showQuestion();
  }

  function showQuestion() {
    const record = session.items[session.index];
    const item = record.item;
    const number = session.index + 1;
    const progress = session.items
      .map(function (_, ix) {
        return (
          '<span class="' +
          (ix < session.index ? "sp-complete" : ix === session.index ? "sp-current" : "") +
          '"></span>'
        );
      })
      .join("");
    const answered = session.selected !== null;
    const options = item.options
      .map(function (option, ix) {
        const isRight = answered && ix === item.answer;
        const isWrong = answered && ix === session.selected && !isRight;
        const label = String.fromCharCode(65 + ix);
        return (
          '<button type="button" data-sp="option-' +
          ix +
          '" class="sp-option' +
          (isRight ? " sp-right" : isWrong ? " sp-wrong" : "") +
          '"' +
          (answered ? " disabled" : "") +
          '><span class="sp-letter">' +
          label +
          "</span><span>" +
          escapeText(option) +
          "</span>" +
          (isRight || isWrong
            ? '<span class="sp-mark" aria-label="' +
              (isRight ? "正确选项" : "本次选择，答错了") +
              '">' +
              icon(isRight ? "check" : "close", 21) +
              "</span>"
            : "") +
          "</button>"
        );
      })
      .join("");
    let feedback = "";
    if (answered) {
      const correct = session.selected === item.answer;
      feedback =
        '<section class="sp-feedback' +
        (correct ? "" : " sp-retry") +
        '" tabindex="-1"><div class="sp-fb-title">' +
        icon(correct ? "check" : "bulb", 20) +
        (correct ? "答对了！" : "一起看看这道题") +
        "</div>" +
        (correct
          ? ""
          : "<p><strong>正确答案是 " + String.fromCharCode(65 + item.answer) + "。</strong></p>") +
        "<p>" +
        escapeText(item.explain) +
        '</p></section><div class="sp-next">' +
        action(
          "next",
          number === session.items.length ? "完成本轮" : "下一题",
          "primary",
          number === session.items.length ? "check" : "next",
        ) +
        "</div>";
    }
    layout(
      '<div class="sp-progress"><span>第 <strong>' +
        number +
        "</strong> / " +
        session.items.length +
        ' 题</span><div aria-hidden="true" class="sp-progress-track">' +
        progress +
        '</div></div><section class="sp-card sp-question" aria-label="选择题"><div class="sp-kicker">' +
        icon(subjects[record.subject].icon, 18) +
        "<span>" +
        (session.subject === "review" ? subjects[record.subject].name + " · " : "") +
        escapeText(item.topic) +
        '</span></div><h1 tabindex="-1">' +
        escapeText(item.prompt) +
        '</h1><div class="sp-options">' +
        options +
        "</div>" +
        feedback +
        "</section>",
    );
    if (answered) {
      const node = panel.querySelector(".sp-feedback");
      node.focus({ preventScroll: true });
      if (node.getBoundingClientRect().bottom > window.innerHeight)
        node.scrollIntoView({ block: "center" });
    }
  }

  function selectAnswer(index) {
    if (session.selected !== null) return;
    const record = session.items[session.index];
    if (index < 0 || index >= record.item.options.length) return;
    session.selected = index;
    session.answers.push({
      id: record.item.id,
      subject: record.subject,
      correct: index === record.item.answer,
    });
    showQuestion();
  }

  function nextQuestion() {
    if (session.selected === null) return;
    if (session.index + 1 === session.items.length) {
      finishRound();
      return;
    }
    session.index++;
    session.selected = null;
    showQuestion();
  }

  function stopTicker() {
    if (timerHandle != null) clearInterval(timerHandle);
    timerHandle = null;
  }

  function resetSport() {
    stopTicker();
    session.duration = session.items[session.index].seconds * 1000;
    session.remaining = session.duration;
    session.running = false;
    session.started = false;
    showSport();
  }

  function displayTime(ms) {
    const secs = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(secs / 60)).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
  }

  function showSport() {
    const item = session.items[session.index];
    const ended = session.remaining === 0;
    const status = ended
      ? "时间到，休息一下"
      : session.running
        ? "运动中"
        : session.started
          ? "已暂停"
          : "准备好再开始";
    const control = ended
      ? action("sport-done", "我做完了", "primary", "check")
      : session.running
        ? action("pause", "暂停计时", "primary", "pause")
        : action("resume", session.started ? "继续计时" : "开始计时", "primary", "play");
    layout(
      '<section class="sp-card sp-sport"><div class="sp-kicker">' +
        icon("shoe", 19) +
        escapeText(item.topic) +
        '</div><h1 tabindex="-1">' +
        escapeText(item.title) +
        '</h1><p class="sp-instruction">' +
        escapeText(item.instruction) +
        '</p><div class="sp-counter"><span>' +
        status +
        '</span><strong class="sp-time" role="timer">' +
        displayTime(session.remaining) +
        '</strong><div class="sp-time-track" aria-hidden="true"><i style="width:' +
        (session.remaining * 100) / session.duration +
        '%"></i></div></div><div class="sp-safety">' +
        icon("shield", 21) +
        "<div><strong>安全提醒</strong><p>" +
        escapeText(item.safety) +
        '</p></div></div><div class="sp-sport-actions">' +
        control +
        action("skip", "换个运动", "soft", "next") +
        "</div></section>",
    );
  }

  function tick() {
    if (!session || !session.running) return;
    session.remaining = Math.max(0, session.deadline - performance.now());
    if (!session.remaining) {
      session.running = false;
      stopTicker();
      showSport();
      return;
    }
    panel.querySelector(".sp-time").textContent = displayTime(session.remaining);
    panel.querySelector(".sp-time-track i").style.width =
      (session.remaining * 100) / session.duration + "%";
  }

  function runSport() {
    if (session.running || !session.remaining || document.hidden) return;
    session.started = true;
    session.running = true;
    session.deadline = performance.now() + session.remaining;
    showSport();
    timerHandle = setInterval(tick, 200);
  }

  function pauseSport() {
    if (!session.running) return;
    session.remaining = Math.max(0, session.deadline - performance.now());
    session.running = false;
    stopTicker();
    showSport();
  }

  function finishRound() {
    if (session.view === "result") return;
    const sport = session.subject === "sport";
    const answers = session.answers || [];
    const packet = { subject: session.subject, answers: answers };
    if (session.subject === "review") packet.review = true;
    if (sport) packet.sportId = session.items[session.index].id;
    const result = window.Garden.complete(packet);
    session.view = "result";
    const right = answers.filter(function (answer) {
      return answer.correct;
    }).length;
    const remaining = mistakes().length;
    const reviewRound = session.subject === "review";
    const score = sport
      ? "完成了「" + escapeText(session.items[session.index].title) + "」。"
      : "共 " + answers.length + " 题，答对了 " + right + " 题。";
    const details = sport
      ? ""
      : reviewRound
        ? "错题本里还有 " + remaining + " 道题。"
        : right < answers.length
          ? "答错的题已经收进错题本。"
          : "";
    const again = reviewRound
      ? remaining
        ? action("again", "继续复习", "primary", "leaf")
        : ""
      : !sport
        ? action("again", "再来一轮", "soft", "next")
        : "";
    layout(
      '<section class="sp-card sp-summary"><div class="sp-stamp">' +
        icon("star", 38) +
        '</div><h1 tabindex="-1">' +
        (sport ? "运动完成！" : "本轮完成！") +
        "</h1><p>" +
        score +
        '</p><div class="sp-earned">' +
        icon("star", 19) +
        " 获得 " +
        escapeText(result.earned) +
        " 颗星星</div>" +
        (details ? '<p class="sp-muted">' + details + "</p>" : "") +
        '<div class="sp-end-actions">' +
        action("home", "回到学园", reviewRound && remaining ? "soft" : "primary") +
        again +
        "</div></section>",
    );
  }

  function home() {
    stopTicker();
    session = null;
    panel.onclick = null;
    panel.onkeydown = null;
    panel.innerHTML = "";
    window.Garden.closePlay();
    panel = null;
  }

  function dismissExit() {
    const dialog = panel.querySelector(".sp-scrim");
    if (dialog) dialog.remove();
    const shell = panel.querySelector(".sp-shell");
    shell.removeAttribute("inert");
    shell.removeAttribute("aria-hidden");
    session.confirming = false;
    if (session.resumeAfterExit && !document.hidden) runSport();
    session.resumeAfterExit = false;
    const backButton = panel.querySelector('[data-sp="back"]');
    if (backButton) backButton.focus({ preventScroll: true });
  }

  function back() {
    if (!session) return false;
    if (session.confirming) {
      dismissExit();
      return true;
    }
    if (session.view !== "quiz" && session.view !== "sport") {
      home();
      return true;
    }
    session.resumeAfterExit = session.view === "sport" && session.running;
    if (session.resumeAfterExit) pauseSport();
    session.confirming = true;
    const shell = panel.querySelector(".sp-shell");
    shell.setAttribute("inert", "");
    shell.setAttribute("aria-hidden", "true");
    panel.insertAdjacentHTML(
      "beforeend",
      '<div class="sp-scrim"><section class="sp-dialog" role="dialog" aria-modal="true" aria-labelledby="sp-exit-title"><span class="sp-row-icon">' +
        icon("exit") +
        '</span><h2 id="sp-exit-title">退出本轮挑战？</h2><p>本轮进度会清除。</p>' +
        action("stay", "继续挑战", "primary") +
        action("leave", "退出本轮", "soft") +
        "</section></div>",
    );
    panel.querySelector('[data-sp="stay"]').focus();
    return true;
  }

  function activate(id) {
    if (!session) return;
    if (session.confirming) {
      if (id === "stay") dismissExit();
      if (id === "leave") home();
      return;
    }
    if (id === "home") home();
    else if (id === "back") back();
    else if (id === "again" && session.view === "result") {
      if (session.subject === "review") review();
      else start(session.subject);
    } else if (session.view === "review") {
      if (id.startsWith("filter-")) {
        session.filter = id.slice(7);
        showReview();
      } else if (id === "review-go") beginQuiz("review", matchingReview().slice(0, roundSize));
    } else if (session.view === "quiz") {
      if (id.startsWith("option-")) selectAnswer(Number(id.slice(7)));
      else if (id === "next") nextQuestion();
    } else if (session.view === "sport") {
      if (id === "resume") runSport();
      else if (id === "pause") pauseSport();
      else if (id === "sport-done" && session.remaining === 0) finishRound();
      else if (id === "skip") {
        session.index = (session.index + 1) % session.items.length;
        resetSport();
      }
    }
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && session && session.view === "sport") {
      session.resumeAfterExit = false;
      pauseSport();
    }
  });

  window.StudyPlay = { start: start, review: review, back: back };
})();
