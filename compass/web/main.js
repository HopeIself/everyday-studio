"use strict";

const root = document.getElementById("app"),
  overlay = document.getElementById("overlay"),
  notice = document.getElementById("notice");
const ui = {
  stage: null,
  skill: "observe",
  journal: "logs",
  query: "",
  pick: null,
  returnPage: "home",
  session: null,
  askDraft: "",
  question: null,
  modal: null,
};
let state,
  storageIssue = false,
  toastTimer,
  opener = null;
try {
  state = readState();
} catch {
  state = blank();
  storageIssue = true;
}

function toast(message) {
  clearTimeout(toastTimer);
  notice.textContent = message;
  toastTimer = setTimeout(() => {
    notice.textContent = "";
  }, 4200);
}
function commit(fn) {
  try {
    const fresh = readState(),
      next = fn(fresh) || fresh;
    const clean = validate(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    state = clean;
    storageIssue = false;
    return true;
  } catch {
    storageIssue = true;
    toast("本机未能保存。请保留当前页面，检查设备可用空间或存储权限。");
    return false;
  }
}
function current() {
  const [name, id] = location.hash.slice(1).split("/");
  if (name === "train" && has(CASE_BY_ID, id)) return { page: "train", id };
  return { page: NAV.some((n) => n.id === name) ? name : "home" };
}
function contextFor(id) {
  return state.drafts[id] || (ui.session?.caseId === id ? ui.session : defaultDraft(id, state.profile));
}
function render() {
  const { page, id } = current();
  let content;
  if (page === "home") content = homeView(state, ui);
  else if (page === "route") content = routeView(state, ui);
  else if (page === "skills") content = skillsView(state, ui);
  else if (page === "journal") content = journalView(state, ui);
  else {
    const ctx = contextFor(id);
    content = trainView(state, CASE_BY_ID[id], ctx, ctx);
  }
  root.innerHTML = shell(page, content, storageIssue);
  if (page === "home") document.getElementById("ask").value = ui.askDraft;
  document.title =
    (page === "train" ? CASE_BY_ID[id].title : NAV.find((n) => n.id === page).name) + " · " + APP_NAME;
}
function navigate(page) {
  closeDialog(false);
  if (location.hash === "#" + page) {
    render();
    window.scrollTo(0, 0);
  } else location.hash = page;
}
function showDialog(kind, markup, id) {
  if (!ui.modal) opener = document.activeElement;
  ui.modal = kind;
  ui.question = kind === "answer" ? id : null;
  overlay.innerHTML = markup;
  root.inert = true;
  document.body.style.overflow = "hidden";
  (overlay.querySelector(".dialog-head button") || overlay.querySelector("button"))?.focus({
    preventScroll: true,
  });
}
function closeDialog(focus = true) {
  if (!ui.modal) return;
  ui.modal = null;
  ui.question = null;
  overlay.innerHTML = "";
  root.inert = false;
  document.body.style.overflow = "";
  if (focus && opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}
function displayAnswer(q) {
  if (q) showDialog("answer", answerView(q), q.id);
}
let askNumber = 0;
async function submitQuestion(text, override) {
  const question = text.trim().slice(0, 360);
  if (!question) {
    document.getElementById("ask")?.focus();
    return;
  }
  if (portraitQuestion(question)) {
    await openBackground();
    return;
  }
  const number = ++askNumber,
    entryPage = location.hash;
  await refreshBackground();
  if (number !== askNumber || entryPage !== location.hash || ui.modal) return;
  let q;
  if (
    !commit((fresh) => {
      q = advise(fresh, question, override, backgroundInfo.snapshot);
      if (q.personal) q.personal.cached = backgroundInfo.status !== "live";
      fresh.questions.unshift(q);
    })
  )
    return;
  ui.askDraft = "";
  const el = document.getElementById("ask");
  if (el) el.value = "";
  displayAnswer(q);
}
function beginCase(id, profile) {
  if (!has(CASE_BY_ID, id)) return;
  if (current().page !== "train") ui.returnPage = current().page;
  ui.session = defaultDraft(id, profile || state.profile);
  if (profile?.personal) ui.session.personal = profile.personal;
  if (
    state.drafts[id] &&
    profile &&
    (state.drafts[id].minutes !== profile.minutes || state.drafts[id].gear !== profile.gear)
  ) {
    if (
      !commit((fresh) => {
        if (fresh.drafts[id])
          Object.assign(fresh.drafts[id], {
            gear: profile.gear,
            minutes: profile.minutes,
            updatedAt: Date.now(),
          });
      })
    )
      return;
  }
  navigate("train/" + id);
}
function readEvidence(form) {
  const id = current().id,
    ctx = contextFor(id),
    vals = new FormData(form);
  return {
    caseId: id,
    minutes: ctx.minutes,
    gear: ctx.gear,
    updatedAt: Date.now(),
    result: String(vals.get("result") || ""),
    observation: String(vals.get("observation") || ""),
    decision: String(vals.get("decision") || ""),
    next: String(vals.get("next") || ""),
  };
}
function saveDraft(form) {
  const draft = readEvidence(form);
  commit((fresh) => {
    if (draft.observation || draft.decision || draft.next || draft.result)
      fresh.drafts[draft.caseId] = draft;
    else delete fresh.drafts[draft.caseId];
  });
}
function saveEvidence(form) {
  const entry = readEvidence(form);
  for (const name of ["observation", "decision", "next"]) entry[name] = entry[name].trim();
  for (const name of ["observation", "decision"])
    if (!entry[name]) {
      const input = form.elements[name];
      input.setCustomValidity("请写下你自己的记录。");
      input.reportValidity();
      return;
    }
  if (!has(RESULTS, entry.result)) return;
  Object.assign(entry, { id: uuid(), at: Date.now() });
  if (
    !commit((fresh) => {
      fresh.logs.unshift(entry);
      delete fresh.drafts[entry.caseId];
    })
  )
    return;
  ui.session = null;
  ui.pick = null;
  ui.journal = "logs";
  ui.query = "";
  navigate("journal");
  toast(
    entry.result === "open"
      ? "已保存手记，工作台会提醒你继续验证。"
      : "已保存手记，能力图谱和成长路线已更新。",
  );
}
function desktopMessage(event) {
  if (!isObject(event)) return;
  if (event.action === "imported" && typeof event.text === "string") importText(event.text);
  if (event.action === "notice" && typeof event.text === "string") toast(event.text);
}
const MAX_BACKUP = 12 * 1024 * 1024;
function importText(content) {
  try {
    if (content.length > MAX_BACKUP) throw new Error("文件超过 12 MB，请选择训练记录备份。");
    const data = validate(JSON.parse(content.replace(/^\uFEFF/, "")));
    const oldLogs = state.logs.length,
      oldQuestions = state.questions.length;
    if (!commit((fresh) => mergeBackup(fresh, data))) return;
    ui.pick = null;
    ui.stage = null;
    closeDialog(false);
    render();
    toast(
      "已合并备份，新增 " +
        (state.logs.length - oldLogs) +
        " 篇手记、" +
        (state.questions.length - oldQuestions) +
        " 条问答。",
    );
  } catch (error) {
    toast(error instanceof SyntaxError ? "文件不是有效的 JSON 备份。" : error.message);
  }
}
function transfer(mode) {
  const d = new Date(),
    name =
      APP_NAME + "-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  let content;
  if (mode === "export") {
    try {
      content = JSON.stringify(readState(), null, 2);
    } catch {
      toast("当前存储无法读取。请保留原始数据后再重试。");
      return;
    }
  }
  if (window.TrainerHost) {
    if (mode === "export") window.TrainerHost.exportData(name, content);
    else window.TrainerHost.importData();
  } else if (window.chrome?.webview) {
    window.chrome.webview.postMessage({ action: mode, name, text: content || "" });
  } else if (mode === "import") document.getElementById("backup-file").click();
  else {
    const url = URL.createObjectURL(new Blob([content], { type: "application/json;charset=utf-8" })),
      link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("已生成备份文件。");
  }
}
function back() {
  if (ui.modal) {
    closeDialog();
    return true;
  }
  const { page } = current();
  if (page === "home") return false;
  navigate(page === "train" ? ui.returnPage : "home");
  return true;
}
window.Fieldwork = { back, receive: desktopMessage };
window.chrome?.webview?.addEventListener("message", (e) => desktopMessage(e.data));

document.addEventListener("click", (evt) => {
  if (evt.target.classList?.contains("scrim")) {
    closeDialog();
    return;
  }
  const el = evt.target.closest?.("[data-action]");
  if (!el) return;
  const action = el.dataset.action,
    id = el.dataset.id;
  switch (action) {
    case "close":
      closeDialog();
      break;
    case "settings":
      showDialog("settings", settingsView(state));
      break;
    case "background":
      openBackground();
      break;
    case "bg-forget":
      showDialog(
        "forget-background",
        dialog(
          "断开个人背景",
          `<p>将清除这台设备缓存的摘录。以前的训练问答保留当时引用的文字，原始笔记不受影响。</p><div class="dialog-actions"><button class="btn outline" data-action="background">返回</button><button class="btn primary" data-action="bg-confirm-forget">确认断开</button></div>`,
        ),
      );
      break;
    case "bg-confirm-forget":
      refreshBackground("vaultForget").then(() => showDialog("background", backgroundView()));
      break;
    case "go":
      navigate(id);
      break;
    case "switch": {
      const currentCase = CASE_BY_ID[ui.pick] || pick(state, { background: backgroundInfo.snapshot });
      const stage = stageOf(state),
        done = doneSet(state);
      let choices = CASES.filter(
        (c) => c.stage === (stage < 0 ? currentCase.stage : stage) && !done.has(c.id),
      );
      if (choices.length < 2) choices = CASES.filter((c) => !done.has(c.id));
      if (choices.length < 2) choices = CASES;
      ui.pick = choices[(choices.findIndex((c) => c.id === currentCase.id) + 1) % choices.length].id;
      render();
      break;
    }
    case "ask-prompt":
      submitQuestion(id);
      break;
    case "past-answer":
      displayAnswer(state.questions.find((q) => q.id === id));
      break;
    case "clarify": {
      const q = state.questions.find((v) => v.id === ui.question);
      if (!q || !has(INTENTS, id)) break;
      if (
        !commit((fresh) => {
          const old = fresh.questions.find((v) => v.id === q.id);
          if (!old) return;
          old.intent = id;
          const item = pick(fresh, {
            intent: id,
            track: old.track,
            background: backgroundInfo.snapshot,
            question: old.text,
          });
          old.caseId = item.id;
          old.basis = basisFor(fresh, item, old);
          const personal = personalAdvice(backgroundInfo.snapshot, item, old.text, old.minutes);
          if (personal) {
            old.personal = personal;
            old.personal.cached = backgroundInfo.status !== "live";
          } else delete old.personal;
          old.updatedAt = Date.now();
        })
      )
        break;
      displayAnswer(state.questions.find((v) => v.id === q.id));
      break;
    }
    case "answer-train": {
      const q = state.questions.find((v) => v.id === id);
      if (q) beginCase(q.caseId, q);
      break;
    }
    case "train":
      beginCase(id);
      break;
    case "stage":
    case "answer-route":
      ui.stage = Number(id);
      navigate("route");
      break;
    case "select-stage":
      ui.stage = Number(id);
      render();
      break;
    case "skill":
      if (has(SKILL_BY_ID, id)) {
        ui.skill = id;
        render();
      }
      break;
    case "leave-train":
      back();
      break;
    case "journal-tab":
      ui.journal = id;
      render();
      break;
    case "log": {
      const log = state.logs.find((l) => l.id === id);
      if (log) showDialog("log", logView(log));
      break;
    }
    case "export":
    case "import":
      transfer(action);
      break;
  }
});
document.addEventListener("submit", (evt) => {
  evt.preventDefault();
  const form = evt.target;
  if (form.id === "ask-form") submitQuestion(document.getElementById("ask").value);
  if (form.id === "evidence-form") saveEvidence(form);
  if (form.id === "settings-form") {
    const data = new FormData(form),
      p = {
        track: data.get("track"),
        gear: data.get("gear"),
        minutes: Number(data.get("minutes")),
        updatedAt: Date.now(),
      };
    if (
      !goodProfile(p) ||
      !commit((fresh) => {
        fresh.profile = p;
      })
    )
      return;
    ui.pick = null;
    closeDialog(false);
    render();
    toast("训练设置已保存。");
  }
});
document.addEventListener("input", (evt) => {
  const t = evt.target;
  if (t.id === "ask") ui.askDraft = t.value;
  if (t.form?.id === "evidence-form") {
    t.setCustomValidity("");
    saveDraft(t.form);
  }
  if (t.id === "journal-search" && !evt.isComposing) refreshSearch(t);
});
function refreshSearch(t) {
  ui.query = t.value;
  const template = document.createElement("template");
  template.innerHTML = journalView(state, ui);
  document.querySelector(".journal-list").replaceWith(template.content.querySelector(".journal-list"));
}
document.addEventListener("compositionend", (e) => {
  if (e.target.id === "journal-search") refreshSearch(e.target);
});
document.addEventListener("change", async (evt) => {
  const f = evt.target;
  if (f.id !== "backup-file" || !f.files?.length) return;
  try {
    if (f.files[0].size > MAX_BACKUP) {
      toast("文件超过 12 MB。");
      return;
    }
    importText(await f.files[0].text());
  } catch {
    toast("文件读取失败，请重新选择。");
  } finally {
    f.value = "";
  }
});
document.addEventListener("keydown", (evt) => {
  if (evt.key === "Escape" && ui.modal) {
    evt.preventDefault();
    closeDialog();
    return;
  }
  if (evt.key !== "Tab" || !ui.modal) return;
  const tabbable = [
    ...overlay.querySelectorAll("a[href],button,input:not([hidden]),select,textarea"),
  ].filter((e) => !e.disabled && e.getClientRects().length);
  const first = tabbable[0],
    last = tabbable.at(-1);
  if (evt.shiftKey && document.activeElement === first) {
    evt.preventDefault();
    last?.focus();
  }
  if (!evt.shiftKey && document.activeElement === last) {
    evt.preventDefault();
    first?.focus();
  }
});
window.addEventListener("hashchange", () => {
  closeDialog(false);
  render();
  window.scrollTo(0, 0);
  document.getElementById("main")?.focus({ preventScroll: true });
});
window.addEventListener("storage", (e) => {
  if (e.key !== STORAGE_KEY) return;
  try {
    state = readState();
    if (!ui.modal && current().page !== "train") render();
  } catch {
    storageIssue = true;
    toast("无法读取设备上的最新记录。");
  }
});
render();
refreshBackground();
if (storageIssue) toast("本机记录暂时无法读取，请检查设备存储。");
