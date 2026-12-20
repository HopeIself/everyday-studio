window.createTrainer = function createTrainer(ctx) {
  const { icon, escape, pad, lessons, cases, sources, stages, record, amend, notify, go, pageTitle } =
    ctx;
  const stepNames = ["学方法", "看案例", "写初稿", "修改复盘"];
  const quizzes = {
    goal: {
      q: "哪处补充让收件人知道该怎么参加？",
      options: ["“新的学期充满期待”", "“周三 16:00 到图书馆南门集合”"],
      right: 1,
      reason: "时间和地点能指引行动，也可以在成稿里逐项核对。",
      retry: "欢迎的话传达了情绪。再找找能让同学按时到场的信息。",
    },
    context: {
      q: "哪条背景会直接改变约看房的短信？",
      options: ["我只有周四 18 点以后能去", "我喜欢在通勤时听英语"],
      right: 0,
      reason: "可赴约的时间决定了短信必须问哪个时段。",
      retry: "通勤习惯对约看房的内容影响很小。想想房东要据什么安排时间。",
    },
    format: {
      q: "借投影仪没有写负责人，跟进表里应该填什么？",
      options: ["按常理补一个最可能负责的人", "按约定填写“待确认”"],
      right: 1,
      reason: "明确标出缺项，会后就知道需要补问什么。",
      retry: "速记没有给出人名。看看提示词怎样约定了空值。",
    },
    examples: {
      q: "新通知应从示例里学到什么？",
      options: ["友好、直接地提醒对方行动", "周五前交照片这件事"],
      right: 0,
      reason: "示例传递表达方式，新材料提供这一次的事实。",
      retry: "新任务是周二前填尺码。检查哪些部分可以迁移到新任务。",
    },
    ground: {
      q: "只看两条展览通知，门票费用该怎么写？",
      options: ["材料未说明", "免费入场"],
      right: 0,
      reason: "两条原文只提供时间和地点，收费情况需要另外核实。",
      retry: "在通知 A 和 B 里找找收费依据。没有原句支撑时应标出未知。",
    },
    iterate: {
      q: "怎样判断修改后的午休计划满足要求？",
      options: ["看它是否说“安排得更合理”", "把两个环节的分钟数相加，再核对练习主题"],
      right: 1,
      reason: "总计 15 分钟且主题仍是英文问路，两项都能实际检查。",
      retry: "“更合理”很难直接核对。试着找能计算或观察到的标准。",
    },
  };
  const compiled = new WeakMap();
  function matches(criterion, value) {
    if (!compiled.has(criterion))
      compiled.set(
        criterion,
        criterion.patterns.map((p) => new RegExp(p, "iu")),
      );
    const clean = value.normalize("NFKC");
    return compiled.get(criterion).some((re) => re.test(clean));
  }
  function exercise(cur) {
    const c = cur.item;
    return cur.page === "lesson"
      ? c.practice
      : {
          task: c.scenario,
          material: c.material,
          placeholder: "请根据给定材料，用自己的话写下任务、要求和验收条件……",
          reference: c.reference,
          criteria: c.criteria,
        };
  }
  function action(name, label, variant = "primary", symbol = "", attributes = "") {
    return `<button class="button ${variant}" data-action="${name}" ${attributes}>${symbol ? icon(symbol, 16) : ""}${label}</button>`;
  }
  function steps(cur, r) {
    const first = cur.page === "case" ? 2 : 0;
    const cap = Math.max(first, r.unlocked || 0);
    return `<nav class="stepper" aria-label="课内步骤">${stepNames
      .slice(first)
      .map((name, i) => {
        const s = i + first,
          active = s === cur.step && !cur.done;
        const done = cur.done || s < cur.step;
        const body = `<span class="step-dot">${done ? icon("check", 14) : i + 1}</span><span>${name}</span>`;
        return `<div class="step-item ${active ? "active" : ""} ${done ? "passed" : ""}">${s <= cap ? `<a href="#${cur.page}/${cur.item.id}/${s + 1}"${active ? ' aria-current="step"' : ""}>${body}</a>` : `<span aria-disabled="true">${body}</span>`}</div>`;
      })
      .join("")}</nav>`;
  }
  function materialBox(p, showCopy = true) {
    return `<section class="material-box"><div class="box-label">${icon("clip", 16)}任务材料${showCopy ? `<button class="plain-copy" data-action="copy-material" aria-label="复制任务材料">${icon("copy", 15)}复制</button>` : ""}</div><p>${escape(p.material)}</p></section>`;
  }
  function sourceLine(ids) {
    return `<div class="lesson-source">${icon("library", 15)}<span>本课依据</span>${ids
      .map((id) => sources.find((s) => s.id === id))
      .filter(Boolean)
      .map(
        (s) =>
          `<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.publisher)}${icon("external", 12)}</a>`,
      )
      .join("")}<a class="adapt-link" href="#sources">查看课程改编</a></div>`;
  }
  function lead(cur, heading, sub = "") {
    const first = cur.page === "case" ? 2 : 0;
    return `<div class="lesson-lead"><span class="step-kicker">STEP ${pad(cur.step - first + 1)} <i>/</i> ${pad(4 - first)}</span><h2>${heading}</h2>${sub ? `<p>${sub}</p>` : ""}</div>`;
  }
  function method(cur) {
    const l = cur.item;
    return `${lead(cur, "这节课怎么做", escape(l.concept))}
      <div class="principles">${l.principles.map((p, i) => `<div class="principle"><span class="principle-num">${pad(i + 1)}</span><div><h3>${escape(p.title)}</h3><p>${escape(p.text)}</p></div></div>`).join("")}</div>
      ${sourceLine(l.sourceIds)}<div class="work-actions"><span></span>${action("advance", "看案例对比", "primary", "book")}</div>`;
  }
  function example(cur, r) {
    const ex = cur.item.example,
      q = quizzes[cur.item.id];
    const attempted = Number.isInteger(r.quiz),
      correct = r.quiz === q.right;
    return `${lead(cur, escape(ex.title), escape(ex.scenario))}
      <div class="comparison"><section class="compare-box before"><h3><span class="tone-dot"></span>原始提示词</h3><p>${escape(ex.before)}</p><div class="sample-output"><small>示例回答</small><p>${escape(ex.beforeOutput)}</p></div></section>
      <section class="compare-box after"><h3><span class="tone-dot"></span>改写后</h3><p>${escape(ex.after)}</p><div class="sample-output"><small>示例回答</small><p>${escape(ex.afterOutput)}</p></div></section></div>
      <p class="editor-help">两栏回答由课程编写，用来演示提示词改动的效果。</p><div class="teaching-note">${icon("tip", 19)}<div><strong>改在哪里</strong><p>${escape(ex.why)}</p></div></div>
      <section class="quiz" id="quiz"><div class="box-label">${icon("target", 16)}选一选</div><h3>${escape(q.q)}</h3><div class="quiz-options">${q.options.map((opt, i) => `<button data-action="quiz" data-index="${i}" aria-pressed="${r.quiz === i}" class="quiz-option ${r.quiz === i ? (correct ? "right" : "wrong") : ""}"><span>${r.quiz === i && correct ? icon("check", 15) : String.fromCharCode(65 + i)}</span>${escape(opt)}</button>`).join("")}</div>${attempted ? `<p class="quiz-answer ${correct ? "good" : ""}" tabindex="-1" role="status">${escape(correct ? q.reason : q.retry)}</p>` : ""}</section>
      <div class="work-actions">${action("previous", "上一步", "secondary")}${action("advance", "开始写初稿", "primary", "pen", correct ? "" : "disabled")}</div>`;
  }
  function evaluation(criteria, value) {
    const results = criteria.map((c) => matches(c, value));
    return `<section class="evaluation" id="feedback" tabindex="-1"><h3>${icon("sliders", 17)}要点检查</h3><p class="eval-intro">本地规则只查找相关表述，请结合任务逐项判断。</p><ul>${criteria.map((c, i) => `<li class="${results[i] ? "hit" : "check-again"}"><span class="eval-icon">${icon(results[i] ? "check" : "search", 14)}</span><div><strong>${escape(c.label)}</strong><p>${escape(c.hint)}</p></div><small>${results[i] ? "找到相关表述" : "请自行核对"}</small></li>`).join("")}</ul></section>`;
  }
  function writeBox(field, label, value, placeholder) {
    return `<div class="write-box"><div class="editor-caption"><label for="field-${field}">${icon("pen", 16)}${label}</label><span class="editor-count" id="count-${field}">${Array.from(value).length} 字</span></div><textarea spellcheck="false" class="prompt-input" id="field-${field}" data-field="${field}" maxlength="6000" placeholder="${escape(placeholder)}">${escape(value)}</textarea></div>`;
  }
  function write(cur, r) {
    const p = exercise(cur),
      isCase = cur.page === "case";
    const draft = r.draft || "",
      checked = Boolean(draft.trim() && r.draftChecked === draft);
    return `${lead(cur, isCase ? "把这个任务写成提示词" : "轮到你写了", escape(p.task))}
      ${materialBox(p)}${isCase ? `<div class="starter-note"><strong>待改初稿</strong><span>${escape(cur.item.before)}</span></div>` : ""}
      ${writeBox("draft", "我的初稿", draft, p.placeholder)}<p class="editor-help">需要 AI 依据原文作答时，请把材料一并写入提示词。</p>
      <div class="editor-tools">${action("check-draft", "检查初稿", "primary", "sliders", draft.trim() ? "" : "disabled")}${isCase && !draft ? action("use-before", "从待改初稿开始", "quiet", "pen") : ""}</div>
      <div id="draft-result"${checked ? "" : " hidden"}>${r.draftChecked ? evaluation(p.criteria, r.draftChecked) : ""}</div>
      <div class="work-actions">${isCase ? '<a class="button secondary" href="#cases">返回案例</a>' : action("previous", "上一步", "secondary")}${action("advance", "去修改复盘", "secondary", "", checked ? "" : "disabled")}</div>`;
  }
  function revise(cur, r) {
    const p = exercise(cur),
      value = r.revision ?? r.draft ?? "",
      reviewed = Boolean(value.trim() && r.reviewed === value);
    const reference = `<details class="disclosure"><summary>${icon("book", 17)}查看参考写法${icon("down", 15)}</summary><div><p>${escape(p.reference)}</p><small>这是一种可行写法。用本题要点核对你自己的表达即可。</small></div></details>`;
    return `${lead(cur, "修改并复核", "对照要点补上遗漏。初稿已满足任务时，也可以保留原有写法。")}
      ${materialBox(p)}<details class="disclosure"><summary>${icon("file", 17)}回看我的初稿与反馈${icon("down", 15)}</summary><div><p>${escape(r.draft)}</p>${evaluation(p.criteria, r.draft || "").replace('id="feedback"', "")}</div></details>${reference}
      ${writeBox("revision", "我的修改稿", value, p.placeholder)}<div class="editor-tools">${action("check-revision", "复核修改稿", "primary", "sliders", value.trim() ? "" : "disabled")}${action("copy-revision", "复制修改稿", "quiet", "copy", value.trim() ? "" : "disabled")}</div>
      <div id="revision-result"${reviewed ? "" : " hidden"}>${r.reviewed ? evaluation(p.criteria, r.reviewed) : ""}</div>
      <details class="disclosure try-model"${r.modelOutput ? " open" : ""}><summary>${icon("screen", 17)}拿到 AI 对话中试用（选填）${icon("down", 15)}</summary><div><p class="muted">复制上方修改稿，在常用的 AI 对话中运行一次。把回答贴在这里，再按本题要点核对。</p><label for="model-output">实际回答</label><textarea id="model-output" class="small-textarea" data-field="modelOutput" maxlength="12000" placeholder="在此粘贴实际收到的回答……">${escape(r.modelOutput || "")}</textarea></div></details>
      <label class="confirm-row"><input type="checkbox" data-field="confirmed" ${r.confirmed ? "checked" : ""} ${reviewed ? "" : "disabled"}><span>我已对照任务材料，逐项核对修改稿。</span></label>
      <div class="work-actions">${action("previous", "返回初稿", "secondary")}${action("finish", cur.page === "lesson" ? "完成本课" : "保存案例作品", "primary", "check", reviewed && r.confirmed ? "" : "disabled")}</div>`;
  }
  function completed(cur, r) {
    const lesson = cur.page === "lesson",
      idx = lessons.indexOf(cur.item);
    const pending = lesson
      ? [...lessons.slice(idx + 1), ...lessons.slice(0, idx)].find((x) => !record("lesson", x.id).done)
      : null;
    const next = pending
      ? ["#lesson/" + pending.id, "学习下一课"]
      : lesson
        ? ["#cases", "做一个实战案例"]
        : ["#cases", "回到案例练习"];
    return `<section class="completed"><span class="complete-medal">${icon("check", 32)}</span><span class="step-kicker">练习已保存</span><h2>${lesson ? "完成这一课了" : "完成这个案例了"}</h2><p>${escape(lesson ? cur.item.takeaway : cur.item.why)}</p></section>
      <div class="final-prompt"><div class="box-label">${icon("notebook", 18)}我的最终提示词<button class="plain-copy" data-action="copy-final">${icon("copy", 15)}复制</button></div><p>${escape(r.finalText || r.revision || r.draft)}</p></div>
      <details class="disclosure"><summary>${icon("file", 17)}和我的初稿对照${icon("down", 15)}</summary><div><p>${escape(r.initialText || r.draft)}</p></div></details>
      ${r.finalOutput || r.modelOutput ? `<details class="disclosure"><summary>${icon("screen", 17)}我的实测回答${icon("down", 15)}</summary><div><p>${escape(r.finalOutput || r.modelOutput)}</p></div></details>` : ""}
      <div class="work-actions"><a class="button secondary" href="#${cur.page}/${cur.item.id}/4">继续修改</a><a class="button primary" href="${next[0]}">${icon(lesson && pending ? "book" : "flask", 16)}${next[1]}</a></div>`;
  }
  function show(cur) {
    const l = cur.item,
      lesson = cur.page === "lesson",
      r = record(cur.page, l.id);
    const index = lesson ? lessons.indexOf(l) : cases.indexOf(l),
      stage = stages[Math.floor(index / 2)];
    const subtitle = lesson ? `${stage.name} · 约 ${l.minutes} 分钟` : l.category + " · 综合练习";
    const number = lesson ? "第 " + pad(index + 1) + " 课" : "实战案例 " + pad(index + 1);
    const aside = lesson
      ? `<div class="lesson-index panel"><div class="index-caption">${icon("list", 18)}学习路径</div>${lessons
          .map((v, i) => {
            const active = v.id === l.id;
            return `<a class="${active ? "chosen" : ""}" href="#lesson/${v.id}" ${active ? 'aria-current="page"' : ""}><span>${record("lesson", v.id).done ? icon("checkCircle", 17) : pad(i + 1)}</span>${escape(v.title)}</a>`;
          })
          .join("")}</div>`
      : `<div class="lesson-index panel"><div class="index-caption">${icon("book", 18)}关联课程</div>${l.lessonIds
          .map((id) => {
            const v = lessons.find((x) => x.id === id);
            return `<a href="#lesson/${id}"><span>${pad(lessons.indexOf(v) + 1)}</span>${escape(v.title)}</a>`;
          })
          .join("")}</div>`;
    const fns = [method, example, write, revise];
    return `<div class="trainer-heading"><span class="lesson-id">${icon(lesson ? "book" : "flask", 16)}${number}</span>${pageTitle(escape(l.title), escape(subtitle))}</div>
      <div class="trainer-layout"><div class="trainer-card panel">${steps(cur, r)}<div class="lesson-inside">${cur.done ? completed(cur, r) : fns[cur.step](cur, r)}</div></div><aside class="learning-rail">${aside}</aside></div>`;
  }
  function advance(cur, r) {
    if (cur.step === 1 && r.quiz !== quizzes[cur.item.id].right) return;
    if (cur.step === 2 && (!r.draft?.trim() || r.draft !== r.draftChecked)) return;
    const next = cur.step + 1,
      patch = { step: next, unlocked: Math.max(r.unlocked || 0, next) };
    if (next === 3 && (r.revision == null || r.revision === r.revisionFrom)) {
      patch.revision = r.draft;
      patch.revisionFrom = r.draft;
    }
    amend(cur.page, cur.item.id, patch);
    go("#" + cur.page + "/" + cur.item.id + "/" + (next + 1));
  }
  function act(name, cur, target, refresh, copy) {
    const r = record(cur.page, cur.item.id),
      p = exercise(cur);
    const update = (values) => amend(cur.page, cur.item.id, values);
    if (name === "advance") {
      advance(cur, r);
      return;
    }
    if (name === "previous") {
      go("#" + cur.page + "/" + cur.item.id + "/" + cur.step);
      return;
    }
    if (name === "quiz") {
      update({ quiz: Number(target.dataset.index) });
      refresh();
      document.querySelector(".quiz-answer")?.focus({ preventScroll: true });
      return;
    }
    if (name === "use-before") {
      if (!r.draft) {
        update({ draft: cur.item.before });
        refresh();
        document.querySelector("#field-draft")?.focus();
      }
      return;
    }
    if (name === "copy-material") {
      copy(p.material);
      return;
    }
    if (name === "copy-revision") {
      copy(r.revision ?? r.draft);
      return;
    }
    if (name === "copy-final") {
      copy(r.finalText || r.revision || r.draft);
      return;
    }
    if (name === "check-draft" || name === "check-revision") {
      const drafting = name === "check-draft",
        value = drafting ? r.draft : (r.revision ?? r.draft);
      if (!value?.trim()) return;
      update(drafting ? { draftChecked: value } : { reviewed: value });
      refresh();
      const visible = document.querySelector(
        (drafting ? "#draft-result" : "#revision-result") + " .evaluation",
      );
      visible?.focus({ preventScroll: true });
      visible?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (name === "finish") {
      const val = r.revision ?? r.draft;
      if (!val?.trim() || r.reviewed !== val || !r.confirmed) return;
      update({
        done: true,
        finalText: val,
        initialText: r.draft,
        finalOutput: r.modelOutput || "",
        unlocked: 3,
        step: 3,
      });
      go("#" + cur.page + "/" + cur.item.id + "/done");
    }
  }
  function input(cur, el) {
    const field = el.dataset.field;
    if (!["draft", "revision", "modelOutput"].includes(field)) return;
    const r = record(cur.page, cur.item.id),
      value = el.value;
    const update = { [field]: value };
    if (field === "revision") update.confirmed = false;
    if (field === "draft" && !r.done && value !== r.draftChecked) update.unlocked = 2;
    amend(cur.page, cur.item.id, update);
    const count = document.getElementById("count-" + field);
    if (count) count.textContent = Array.from(value).length + " 字";
    const enable = (name, yes) => {
      const b = document.querySelector('[data-action="' + name + '"]');
      if (b) b.disabled = !yes;
    };
    if (field === "draft") {
      const checked = Boolean(value.trim() && value === r.draftChecked);
      enable("check-draft", !!value.trim());
      enable("advance", checked);
      document.getElementById("draft-result").hidden = !checked;
      const b = document.querySelector('[data-action="use-before"]');
      if (b) b.hidden = !!value;
    } else if (field === "revision") {
      const reviewed = Boolean(value.trim() && value === r.reviewed);
      enable("check-revision", !!value.trim());
      enable("copy-revision", !!value.trim());
      enable("finish", false);
      document.getElementById("revision-result").hidden = !reviewed;
      const box = document.querySelector("[data-field=confirmed]");
      if (box) {
        box.checked = false;
        box.disabled = !reviewed;
      }
    }
  }
  function change(cur, el) {
    if (el.dataset.field !== "confirmed") return;
    const r = record(cur.page, cur.item.id),
      checked = el.checked && r.reviewed === (r.revision ?? r.draft);
    amend(cur.page, cur.item.id, { confirmed: checked });
    document.querySelector("[data-action=finish]").disabled = !checked;
  }
  return { show, act, input, change };
};
