"use strict";
let formBase = {},
  editContext = null,
  pendingPhoto = "",
  saveTimer,
  toastTimer,
  saveQueue = Promise.resolve();
const channel = window.BroadcastChannel ? new BroadcastChannel("framejournal-events") : null;
const editor = $("#editor");
function toast(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("show"), 3500);
}
function fail(error) {
  toast(error?.message || String(error));
}
function setSaveStatus(label, warn = false) {
  ui.syncNote = label;
  ui.warn = warn;
  document.querySelectorAll(".saved").forEach((n) => {
    n.innerHTML = '<i class="dot ' + (warn ? "warn" : "") + '"></i>' + esc(label);
  });
}
function safeToRender() {
  return (
    !editor.open &&
    !document.activeElement?.matches("input,textarea,select") &&
    !Object.keys(changedFields()).length
  );
}
async function notifyWrite() {
  setSaveStatus("本机已保存");
  channel?.postMessage("changed");
}
async function write(kind, id, fields) {
  await Studio.write(kind, id, fields);
  await notifyWrite();
}
function formData(form) {
  return form ? Object.fromEntries(new FormData(form).entries()) : {};
}
function currentForm() {
  return $("#episodeForm") || $("#profileForm");
}
function draftKey() {
  return ui.page === "detail"
    ? "frame-draft-" + ui.episode + "-" + ui.tab
    : ui.page === "profile"
      ? "frame-draft-profile"
      : "";
}
function changedFields() {
  const values = formData(currentForm());
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== (formBase[k] ?? "")));
}
function render() {
  const views = {
    home: homePage,
    ideas: ideasPage,
    episodes: episodesPage,
    profile: profilePage,
    devices: devicePage,
    detail: episodePage,
  };
  $("#shell").innerHTML = shell(views[ui.page]());
  document.title = pages[ui.page][0] + " · 片刻";
  const form = currentForm();
  formBase = formData(form);
  const key = draftKey();
  if (key && form) {
    let cached;
    try {
      cached = JSON.parse(localStorage.getItem(key) || "null");
    } catch {}
    if (cached)
      Object.entries(cached).forEach(([k, v]) => {
        if (form.elements.namedItem(k)) form.elements.namedItem(k).value = v;
      });
  }
}
function saveForm(silent = true) {
  clearTimeout(saveTimer);
  const form = currentForm();
  if (!form) return Promise.resolve();
  const updates = changedFields();
  if (!Object.keys(updates).length) return saveQueue;
  if (updates.title !== undefined && !updates.title.trim()) {
    if (!silent) throw Error("本期标题需要保留");
    return saveQueue;
  }
  const kind = ui.page === "profile" ? "profile" : "episode",
    id = ui.page === "profile" ? "channel" : ui.episode,
    key = draftKey();
  const run = async () => {
    await write(kind, id, updates);
    if (form === currentForm()) {
      Object.assign(formBase, updates);
      const left = changedFields();
      if (Object.keys(left).length) localStorage.setItem(key, JSON.stringify(left));
      else localStorage.removeItem(key);
    }
    if (!silent) toast("已保存");
  };
  saveQueue = saveQueue.catch(() => {}).then(run);
  return saveQueue;
}
async function nav(page, id = "", tab = null) {
  await saveForm();
  ui.page = page;
  if (page === "detail") {
    ui.episode = id;
    localStorage.setItem("frame-current", id);
    ui.tab = tab ?? Math.min(4, Math.max(0, Number(Studio.find("episode", id)?.stage) || 0));
  }
  render();
  window.scrollTo(0, 0);
}
function modal(title, body, context = null) {
  if (editor.open) editor.close();
  editContext = context;
  editor.innerHTML =
    '<div class="modalbody"><div class="modaltitle"><h2>' +
    esc(title) +
    "</h2>" +
    ib("关闭", "close", "X") +
    "</div>" +
    body +
    "</div>";
  editor.showModal();
  const first = editor.querySelector("input:not([type=file]),textarea");
  if (first) setTimeout(() => first.focus(), 35);
}
function closeModal() {
  if (editor.open) editor.close();
  editContext = null;
}
function photoControls() {
  return (
    '<div id="photoPreview">' +
    (pendingPhoto ? '<img class="photo" alt="参考照片" src="' + esc(pendingPhoto) + '">' : "") +
    '</div><div class="row">' +
    btn(pendingPhoto ? "更换参考照片" : "附参考照片", "photo", "Image") +
    (pendingPhoto ? btn("移除照片", "removePhoto", "X", "linkbtn") : "") +
    "</div>"
  );
}
function openIdea(id = "", suggestion = null) {
  if (suggestion) {
    const saved = Studio.find("idea", suggestion.id);
    if (saved && saved.deleted !== "1") {
      id = suggestion.id;
      suggestion = null;
    }
  }
  const data = (id ? Studio.find("idea", id) : null) || suggestion || {};
  pendingPhoto = data.photo || "";
  let footer =
    '<button class="btn primary" type="submit">' +
    ico("Save") +
    (id ? "保存灵感" : "收进灵感箱") +
    "</button>";
  footer += btn("制作成一期", "convert", "Clapperboard");
  if (id) footer += ib("删除灵感", "deleteIdea", "Trash2", id);
  modal(
    id ? "编辑灵感" : suggestion ? "备选提案" : "记一条灵感",
    '<form id="ideaForm"><div class="fields">' +
      field("灵感标题", "title", data.title, "text", "一句话就可以") +
      selectField(data.category || "生活观察") +
      field("原话与素材线索", "notes", data.notes, "area", "当时发生了什么？可以从哪个细节讲起？") +
      '<div id="photoControls">' +
      photoControls() +
      '</div></div><div class="actions">' +
      footer +
      "</div></form>",
    {
      kind: "idea",
      id: id || suggestion?.id || Studio.id(),
      existing: !!id,
      base: data,
    },
  );
}
function editedValues(data, context) {
  if (!context.existing) return data;
  return Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== (context.base[k] ?? "")));
}
async function saveIdea(convert = false) {
  const form = $("#ideaForm");
  if (!form.reportValidity()) return;
  const v = formData(form);
  v.title = v.title.trim();
  if (!v.title) throw Error("请写一句灵感标题");
  v.photo = pendingPhoto;
  const ideaId = editContext.id;
  const changes = editedValues(v, editContext);
  if (!editContext.existing) changes.deleted = "0";
  await write("idea", ideaId, changes);
  if (convert) {
    const eid = "ep-" + ideaId,
      old = Studio.find("episode", eid),
      source = Studio.find("idea", ideaId);
    if (!old || old.deleted === "1")
      await write("episode", eid, {
        title: source.title,
        category: source.category,
        question: source.notes || "",
        idea: ideaId,
        stage: "0",
        deleted: "0",
      });
    closeModal();
    await nav("detail", eid);
    toast(old && old.deleted !== "1" ? "打开了这条灵感对应的作品" : "已创建本期工作页");
  } else {
    closeModal();
    render();
    toast("灵感已保存");
  }
}
function openShot(id = "") {
  const shot = Studio.find("shot", id) || {};
  pendingPhoto = shot.photo || "";
  modal(
    id ? "编辑镜头" : "加一个镜头",
    '<form id="shotForm"><div class="fields">' +
      field("要拍的画面", "title", shot.title, "text", "例如，录一段实际操作画面") +
      '<div id="photoControls">' +
      photoControls() +
      '</div></div><div class="actions"><button type="submit" class="btn primary">保存镜头</button>' +
      (id ? ib("删除镜头", "deleteShot", "Trash2", id) : "") +
      "</div></form>",
    {
      kind: "shot",
      id: id || Date.now().toString(36) + "-" + Studio.id(),
      base: shot,
      existing: !!id,
    },
  );
}
async function pickPhoto(file) {
  if (!file) return;
  if (file.size > 40 * 1024 * 1024) throw Error("请选择小于 40 MB 的参考照片");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 850 / Math.max(img.naturalWidth, img.naturalHeight)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = canvas.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    let photo = canvas.toDataURL("image/jpeg", 0.72);
    if (photo.length > 345000) photo = canvas.toDataURL("image/jpeg", 0.43);
    if (photo.length > 345000) throw Error("这张参考照片压缩后仍过大");
    pendingPhoto = photo;
    $("#photoControls").innerHTML = photoControls();
  } finally {
    URL.revokeObjectURL(url);
  }
}
function handoff(e) {
  const p = profile(),
    shots = Studio.list("shot").filter((s) => s.episode === e.id),
    last = Studio.list("episode").find((x) => x.id !== e.id && x.improve);
  const lines = [
    "# 本期视频创作交接",
    e.title,
    "",
    "## 频道",
    p.purpose,
    p.style,
    "公开范围　" + p.boundary,
    "",
    "## 本期",
    "阶段　" + stages[Number(e.stage) || 0],
    "想回答的问题　" + (e.question || "待明确"),
    "讲给谁听　" + (e.audience || "待明确"),
    "开场　" + (e.scene || "待定"),
    "计划发布日期　" + (e.due || "待定"),
    "",
    "## 当前脚本",
    e.script || "还没有草稿",
    "",
    "## 资料与出处",
    e.sources || "尚未整理",
    "",
    "## 镜头",
    ...(shots.length
      ? shots.map((s) => (s.done === "1" ? "[x] " : "[ ] ") + s.title)
      : ["还没有镜头清单"]),
    "",
    "## 发布与复盘",
    e.intro || "",
    e.cover || "",
    e.url || "",
    e.review || "",
    e.improve || "",
  ];
  if (last) lines.push("上期留给本期的改进　" + last.improve);
  lines.push("", "请从当前阶段接续，先给出最值得做的一步。保留我的原话，缺少经历或事实时先问我。");
  return lines.join("\n");
}
function saveFile(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return Promise.resolve();
}
async function copyText(text) {
  if (navigator.clipboard) await navigator.clipboard.writeText(text);
  else {
    const t = document.createElement("textarea");
    t.value = text;
    (editor.open ? editor : document.body).append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    if (!ok) throw Error("请使用导出交接稿");
  }
  toast("已复制交接稿");
}
function confirmAction(title, message, action, arg) {
  modal(
    title,
    '<p class="hint">' +
      esc(message) +
      '</p><div class="actions">' +
      btn("取消", "close") +
      btn("确认", "confirmed", "", "btn primary") +
      "</div>",
    { confirm: action, arg },
  );
}
async function act(action, arg = "") {
  if (action === "close") {
    closeModal();
    return;
  }
  if (action === "nav") return nav(arg);
  if (action === "openEpisode") return nav("detail", arg);
  if (action === "newIdea") return openIdea();
  if (action === "editIdea") return openIdea(arg);
  if (action === "suggest")
    return openIdea(
      "",
      ideasRef.find((x) => x.id === arg),
    );
  if (action === "convert") return saveIdea(true);
  if (action === "photo") {
    $("#photoFile").value = "";
    $("#photoFile").click();
    return;
  }
  if (action === "removePhoto") {
    pendingPhoto = "";
    $("#photoControls").innerHTML = photoControls();
    return;
  }
  if (action === "filter") {
    ui.category = arg;
    render();
    return;
  }
  if (action === "month" || action === "today") {
    ui.cal =
      action === "today"
        ? new Date()
        : new Date(ui.cal.getFullYear(), ui.cal.getMonth() + Number(arg), 1);
    render();
    return;
  }
  if (action === "day") {
    const active = activeEpisode(),
      onDay = Studio.list("episode").filter((e) => e.due === arg);
    modal(
      arg + " 排期",
      (onDay.length
        ? onDay.map((e) => "<p>" + actionLink(e.title, "dayEpisode", e.id) + "</p>").join("")
        : '<p class="hint">这一天还没有作品排期。</p>') +
        '<div class="actions">' +
        (active
          ? btn("将本期排到这天", "schedule", "CalendarDays", "btn primary", arg)
          : btn("新建一期排到这天", "newDated", "Plus", "btn primary", arg)) +
        "</div>",
    );
    return;
  }
  if (action === "dayEpisode") {
    closeModal();
    return nav("detail", arg);
  }
  if (action === "schedule") {
    const e = activeEpisode();
    if (e) await write("episode", e.id, { due: arg });
    closeModal();
    render();
    toast("已更新排期");
    return;
  }
  if (action === "newEpisode" || action === "newDated") {
    modal(
      "新建一期",
      '<form id="newEpisodeForm"><div class="fields">' +
        field("本期标题", "title", "", "text", "写下你想讲的事") +
        selectField("生活观察") +
        field("计划发布日期", "due", action === "newDated" ? arg : "", "date") +
        '</div><div class="actions"><button class="btn primary">创建工作页</button></div></form>',
    );
    return;
  }
  if (action === "tab") {
    await saveForm();
    ui.tab = Number(arg);
    render();
    return;
  }
  if (action === "newShot" || action === "editShot") {
    openShot(action === "newShot" ? "" : arg);
    return;
  }
  if (action === "toggleShot") {
    const s = Studio.find("shot", arg);
    if (s) await write("shot", arg, { done: s.done === "1" ? "0" : "1" });
    render();
    return;
  }
  if (action === "deleteIdea" || action === "deleteShot")
    return confirmAction("删除这条记录", "这项修改会写入本机工作区。", action, arg);
  if (action === "publish")
    return confirmAction(
      "标记为已发布",
      "如果你已经完成平台投稿，将本期移到复盘阶段。",
      "publish",
      ui.episode,
    );
  if (action === "confirmed") {
    const c = editContext;
    closeModal();
    if (c.confirm === "deleteIdea" || c.confirm === "deleteShot")
      await write(c.confirm === "deleteIdea" ? "idea" : "shot", c.arg, {
        deleted: "1",
      });
    if (c.confirm === "publish") {
      await saveForm();
      await write("episode", c.arg, { stage: "4", published: "1" });
      ui.tab = 4;
    }
    render();
    toast("已保存");
    return;
  }
  if (action === "advance") {
    await saveForm();
    const e = Studio.find("episode", ui.episode),
      i = Math.min(3, (Number(e.stage) || 0) + 1);
    await write("episode", e.id, { stage: String(i) });
    ui.tab = i;
    render();
    return;
  }
  if (action === "history") {
    await saveForm();
    const history = Studio.history("episode", ui.episode, "script");
    modal(
      "脚本历史",
      history.length
        ? history
            .map(
              (o) =>
                '<div class="sectiongap"><strong>' +
                esc(new Date(o.time).toLocaleString("zh-CN")) +
                '</strong><pre class="codebox">' +
                esc(o.fields.script) +
                "</pre>" +
                btn("用这版继续编辑", "restoreScript", "RotateCcw", "btn", o.id) +
                "</div>",
            )
            .join("")
        : '<p class="hint">保存脚本后，可以在这里找回之前的版本。</p>',
    );
    return;
  }
  if (action === "restoreScript") {
    const o = Studio.history("episode", ui.episode, "script").find((v) => v.id === arg);
    if (o) await write("episode", ui.episode, { script: o.fields.script });
    closeModal();
    render();
    return;
  }
  if (action === "handoff") {
    await saveForm();
    const t = handoff(Studio.find("episode", ui.episode));
    modal(
      "给 AI 的本期交接稿",
      '<p class="hint">把这份上下文带进常用 AI 对话。返回后可以直接把修改稿贴进脚本页。</p><pre class="codebox">' +
        esc(t) +
        '</pre><div class="actions">' +
        btn("复制交接稿", "copyHandoff", "Copy", "btn primary") +
        btn("导出 Markdown", "saveHandoff", "Download") +
        "</div>",
      { text: t },
    );
    return;
  }
  if (action === "copyHandoff") return copyText(editContext.text);
  if (action === "saveHandoff") return saveFile("本期创作交接.md", editContext.text, "text/markdown");
  if (action === "publishPack") {
    await saveForm();
    const episode = Studio.find("episode", ui.episode);
    const text = [
      "# " + episode.title,
      "## 投稿简介",
      episode.intro || "待补",
      "## 标题与封面备选",
      episode.cover || "待补",
      "## 资料出处",
      episode.sources || "待补",
      "## 发布记录",
      [profile().platform, episode.due, episode.url].filter(Boolean).join(" · ") || "待补",
    ].join("\n\n");
    return saveFile("本期投稿文案.md", text, "text/markdown");
  }
  if (action === "export") {
    await saveForm();
    await saveFile(
      "片刻备份-" + dateKey(new Date()) + ".json",
      JSON.stringify(Studio.backup()),
      "application/json",
    );
    return;
  }
  if (action === "import") {
    $("#restoreFile").value = "";
    $("#restoreFile").click();
  }
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-act]");
  if (button) {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    Promise.resolve(act(button.dataset.act, button.dataset.arg))
      .catch(fail)
      .finally(() => {
        button.disabled = false;
      });
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "ideaSearch") {
    ui.query = e.target.value;
    const start = e.target.selectionStart;
    render();
    const q = $("#ideaSearch");
    q.focus();
    q.setSelectionRange(start, start);
    return;
  }
  if (currentForm()?.contains(e.target)) {
    try {
      localStorage.setItem(draftKey(), JSON.stringify(changedFields()));
    } catch {}
    setSaveStatus("正在保存");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveForm().catch(fail), 850);
  }
});
document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  (async () => {
    if (form.id === "ideaForm") return saveIdea();
    if (form.id === "newEpisodeForm") {
      const v = formData(form);
      v.title = v.title.trim();
      if (!v.title) throw Error("请填写标题");
      const id = Studio.id();
      await write("episode", id, { ...v, stage: "0" });
      closeModal();
      return nav("detail", id);
    }
    if (form.id === "shotForm") {
      const v = formData(form);
      v.title = v.title.trim();
      if (!v.title) throw Error("请写下要拍的画面");
      await write(
        "shot",
        editContext.id,
        editedValues({ title: v.title, episode: ui.episode, photo: pendingPhoto }, editContext),
      );
      closeModal();
      render();
      return;
    }
    if (form.id === "episodeForm" || form.id === "profileForm") {
      await saveForm(false);
      render();
      toast("已保存");
      return;
    }
  })().catch(fail);
});
$("#photoFile").onchange = (e) => pickPhoto(e.target.files[0]).catch(fail);
$("#restoreFile").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 36 * 1024 * 1024) throw Error("备份过大");
    const pack = JSON.parse(await file.text());
    if (pack.format !== "framejournal/1") throw Error("请选择片刻导出的 JSON 备份");
    const n = await Studio.importOps(pack.ops);
    await notifyWrite();
    render();
    toast("已合并 " + n + " 条修改");
  } catch (err) {
    fail(err);
  }
};
editor.addEventListener("click", (e) => {
  if (e.target === editor) closeModal();
});
window.studioBack = () => {
  if (editor.open) {
    closeModal();
    return true;
  }
  if (ui.page !== "home") {
    nav(ui.page === "detail" ? "episodes" : "home").catch(fail);
    return true;
  }
  return false;
};
channel?.addEventListener("message", () =>
  Studio.reload()
    .then(() => {
      if (safeToRender()) render();
    })
    .catch(fail),
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveForm().catch(fail);
});
(async () => {
  await Studio.open();
  render();
})().catch((err) => {
  $("#shell").textContent = "工作区未能打开，请重试。" + err.message;
});
