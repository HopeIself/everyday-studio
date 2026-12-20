import { $, esc, authors, readStore, writeStore, toast, badgeClass } from "./ui.mjs";
import { icon } from "./icons.mjs";
import { sections, onlineDocument, localDocument, generateBrief, modelsFor } from "./reading.mjs";
import { secureUrl, DEFAULT_BASE, normalizeBase } from "./routing.mjs";
import { catalogVersion } from "./catalog.mjs";
const dialog = $("#paper-dialog"),
  settingsDialog = $("#settings-dialog");
function readConfig() {
  const previous = readStore("modelConfig", null);
  if (!previous) return { base: DEFAULT_BASE, model: readStore("model", ""), keyless: false };
  try {
    return {
      base: normalizeBase(previous.base),
      model: typeof previous.model === "string" ? previous.model : "",
      keyless: previous.keyless === true,
    };
  } catch {
    return { base: DEFAULT_BASE, model: "", keyless: false };
  }
}
function sessionCredential(base) {
  try {
    const entry = JSON.parse(sessionStorage.getItem("radar.modelCredential"));
    if (entry) return entry.base === base && typeof entry.key === "string" ? entry.key : "";
  } catch {}
  return "";
}
function saveSessionCredential(base, key) {
  try {
    if (key) sessionStorage.setItem("radar.modelCredential", JSON.stringify({ base, key }));
    else sessionStorage.removeItem("radar.modelCredential");
  } catch {}
}
const initial = readConfig();
let settings = { ...initial, key: initial.keyless ? "" : sessionCredential(initial.base) };
let draftBase = settings.base;
function showProvider() {
  const label = $("#provider-name");
  label.textContent = settings.base ? new URL(settings.base).host : "设置模型";
  label.title = settings.base;
}
showProvider();
let ctx = null,
  resume = null,
  modelRequest = null;
const notes = readStore("briefs", {});
export const hasBrief = (id) => !!notes[id];
let changed = () => {};
export const onBrief = (fn) => {
  changed = fn;
};
function external(url, label) {
  return secureUrl(url)
    ? '<a class="line-link" href="' +
        esc(url) +
        '" target="_blank" rel="noopener noreferrer">' +
        icon("link") +
        esc(label) +
        "</a>"
    : "";
}
function status(message, bad = false) {
  const area = $("#reader-status");
  if (area) {
    area.className = bad ? "feedback" : message ? "busy detail-info" : "detail-info";
    area.textContent = message;
  }
}
function dispose() {
  if (!ctx) return;
  const last = ctx;
  ctx = null;
  last.ctrl.abort();
  last.paint?.cancel();
  if (last.record) last.record.release().catch(() => {});
  if (resume === last) resume = null;
}
dialog.addEventListener("close", dispose);
function shell() {
  const p = ctx.paper;
  $("#detail").innerHTML =
    `<span class="badge ${badgeClass(p.source)}">${esc(p.source)}</span><h2 class="detail-title">${esc(p.title)}</h2><div class="meta-line"><span>${esc(authors(p, 4))}</span><span>${p.year || "年份未提供"}</span><span>${esc(p.venue)}</span></div>
<div class="action-row"><button class="chip" data-action="read">${icon("file")}读取 PDF</button><button class="chip ai" data-action="generate">${icon("spark")}${notes[p.id] ? "重新生成简介" : "生成 AI 简介"}</button>${external(p.landing, "论文来源")}<button class="quiet" data-action="import">${icon("upload")}导入 PDF</button></div>
${p.abstract ? "<details><summary>作者摘要</summary><p>" + esc(p.abstract) + "</p></details>" : ""}<div class="read-body"><div id="reader-status" role="status" aria-live="polite"></div><div id="reader-output"></div></div>`;
}
function showBrief(brief) {
  const output = $("#reader-output");
  if (!output) return;
  const provider = brief.modelBase || DEFAULT_BASE;
  output.innerHTML =
    '<h3>中文 AI 简介</h3><p class="detail-info">' +
    esc(brief.model) +
    " · " +
    esc(provider) +
    " · " +
    esc(brief.source) +
    " · 取自 " +
    brief.pages.length +
    " / " +
    brief.total +
    ' 页的正文节选</p><p class="summary-lead">' +
    esc(brief.intro) +
    "</p>" +
    sections
      .map(
        ([id, label]) =>
          '<section class="summary-section"><h4>' +
          label +
          "</h4><p>" +
          esc(brief[id].text) +
          " " +
          brief[id].pages
            .map(
              (n) =>
                '<button class="page-ref" data-action="citation" data-page="' +
                n +
                '" aria-label="查看依据，第 ' +
                n +
                ' 页">p.' +
                n +
                "</button>",
            )
            .join("") +
          "</p></section>",
      )
      .join("");
}
export function openPaper(p, action = "detail") {
  dispose();
  ctx = {
    paper: p,
    ctrl: new AbortController(),
    record: null,
    busy: false,
    page: 1,
    zoom: 1,
    paint: null,
    view: action,
  };
  shell();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const brief = notes[p.id];
  if (brief?.catalogVersion === catalogVersion) showBrief(brief);
  else if (brief)
    $("#reader-output").innerHTML =
      '<p class="detail-info">旧版简介可能使用了同名论文的原文。可重新生成以核对来源。</p><button class="quiet" data-action="historical-brief">查看留存的旧版简介</button>';
  else
    $("#reader-output").innerHTML =
      '<p class="empty-read">可直接阅读 PDF，或根据原文生成带页码的中文简介。</p>';
  if (action === "pdf") operate("read");
  if (action === "brief" && !brief) operate("generate");
}
async function paintPage(c, n) {
  if (ctx !== c || !c.record) return;
  c.page = Math.min(Math.max(1, n), c.record.pdf.numPages);
  c.paint?.cancel();
  const pageNum = c.page;
  const output = $("#reader-output");
  output.innerHTML = `<div class="reader-tools"><button class="quiet" data-action="previous" ${pageNum <= 1 ? "disabled" : ""}>上页</button><span>第 ${pageNum} / ${c.record.pdf.numPages} 页</span><button class="quiet" data-action="next" ${pageNum >= c.record.pdf.numPages ? "disabled" : ""}>下页</button></div><div class="page-wrap"><canvas aria-label="PDF 第 ${pageNum} 页"></canvas></div><div class="action-row">${external(c.record.url, "打开原文文件")}${notes[c.paper.id] ? '<button class="chip ai" data-action="cached">返回 AI 简介</button>' : ""}</div>`;
  const canvas = output.querySelector("canvas");
  const zoom = document.createElement("button");
  zoom.className = "quiet";
  zoom.dataset.action = "zoom";
  zoom.textContent = Math.round(c.zoom * 100) + "%";
  zoom.setAttribute("aria-label", "切换 PDF 缩放，当前 " + zoom.textContent);
  output.querySelector(".reader-tools span").after(zoom);
  output.querySelectorAll(".reader-tools button").forEach((button) => {
    button.disabled = true;
  });
  const page = await c.record.pdf.getPage(pageNum);
  if (ctx !== c || !canvas.isConnected || pageNum !== c.page) return;
  const width = page.getViewport({ scale: 1 }).width;
  const cssWidth = (output.clientWidth - 16) * c.zoom;
  canvas.style.width = cssWidth + "px";
  const scale = Math.min(4, Math.max(0.7, (cssWidth / width) * (window.devicePixelRatio || 1)));
  const view = page.getViewport({ scale });
  canvas.width = Math.ceil(view.width);
  canvas.height = Math.ceil(view.height);
  const task = page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport: view });
  c.paint = task;
  try {
    await task.promise;
  } catch (e) {
    if (e.name !== "RenderingCancelledException") throw e;
  } finally {
    if (ctx === c && canvas.isConnected) {
      zoom.disabled = false;
      output.querySelector('[data-action="previous"]').disabled = pageNum <= 1;
      output.querySelector('[data-action="next"]').disabled = pageNum >= c.record.pdf.numPages;
    }
  }
}
async function loadRecord(c) {
  if (c.record) return c.record;
  const record = await onlineDocument(c.paper, c.ctrl.signal, (msg) => {
    if (ctx === c) status(msg);
  });
  if (ctx !== c) {
    await record.release();
    throw Error("阅读已关闭。");
  }
  c.record = record;
  return record;
}
async function operate(action, page = 1) {
  const c = ctx;
  if (!c || c.busy) return;
  c.view = action;
  if (action === "generate" && (!settings.model || (!settings.key && !settings.keyless))) {
    openSettings(c);
    return;
  }
  if (action === "citation" && notes[c.paper.id]?.local && !c.record) {
    c.pendingPage = page;
    status("此简介来自本地 PDF。请重新导入同一份文件以核对页码。", true);
    $("#import-pdf").click();
    return;
  }
  c.busy = true;
  dialog.querySelector('[data-action="generate"]').disabled = true;
  try {
    if (
      action === "citation" &&
      !c.record &&
      notes[c.paper.id]?.catalogVersion === catalogVersion &&
      notes[c.paper.id]?.url
    )
      c.paper = {
        ...c.paper,
        pdfs: [notes[c.paper.id].url, ...c.paper.pdfs.filter((u) => u !== notes[c.paper.id].url)],
      };
    const record = await loadRecord(c);
    if (action === "generate") {
      const brief = await generateBrief(c.paper, record, settings, c.ctrl.signal, (msg) => {
        if (ctx === c) status(msg);
      });
      if (ctx !== c) return;
      brief.catalogVersion = catalogVersion;
      notes[c.paper.id] = brief;
      const persisted = writeStore("briefs", notes);
      status("");
      showBrief(brief);
      changed();
      if (!persisted) status("本地存储空间不足。本次简介仅在当前会话可用。", true);
      dialog.querySelector('[data-action="generate"]').innerHTML = icon("spark") + "重新生成简介";
    } else {
      if (
        action === "citation" &&
        notes[c.paper.id]?.fingerprint &&
        record.pdf.fingerprints?.[0] !== notes[c.paper.id].fingerprint
      )
        throw Error("当前 PDF 与生成简介时的版本不同。请导入同一版本以核对页码。");
      status("");
      await paintPage(c, page);
    }
  } catch (e) {
    if (ctx === c && !c.ctrl.signal.aborted) status(e.message || "读取失败，请重试。", true);
  } finally {
    if (ctx === c) {
      c.busy = false;
      dialog.querySelector('[data-action="generate"]').disabled = false;
    }
  }
}
$("#import-pdf").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  const c = ctx;
  if (!file || !c || c.busy) return;
  c.busy = true;
  status("正在读取本地 PDF…");
  try {
    const record = await localDocument(file);
    if (ctx !== c) {
      await record.release();
      return;
    }
    c.paint?.cancel();
    if (c.record) await c.record.release();
    c.record = record;
    const p = c.pendingPage || 1;
    c.pendingPage = null;
    const next = c.view === "generate" ? "generate" : c.view === "citation" ? "citation" : "read";
    c.busy = false;
    await operate(next, p);
  } catch (err) {
    if (ctx === c) status(err.message, true);
  } finally {
    if (ctx === c) c.busy = false;
  }
});
export function openSettings(after = null) {
  resume = after;
  draftBase = settings.base;
  $("#api-base").value = settings.base;
  $("#api-key").value = settings.key;
  $("#model-id").value = settings.model;
  $("#keyless-model").checked = settings.keyless;
  syncAuthFields();
  resetModelOptions();
  $("#save-settings").textContent = after ? "保存并生成简介" : "保存设置";
  if (!settingsDialog.open) settingsDialog.showModal();
}
settingsDialog.addEventListener("close", () => {
  modelRequest?.abort();
  modelRequest = null;
  resume = null;
});
function resetModelOptions() {
  modelRequest?.abort();
  modelRequest = null;
  $("#model-list").replaceChildren();
  $("#model-options").replaceChildren();
  $("#settings-msg").textContent = "";
}
function syncAuthFields() {
  const keyless = $("#keyless-model").checked;
  $("#api-key").disabled = keyless;
  $("#api-key").required = !keyless;
  if (keyless) {
    $("#api-key").value = "";
  }
}
function updateDraftBase(base) {
  if (base === draftBase) return;
  draftBase = base;
  resetModelOptions();
  $("#api-key").value = "";
  $("#model-id").value = "";
  $("#keyless-model").checked = false;
  syncAuthFields();
}
$("#api-base").addEventListener("input", () => {
  let base = null;
  try {
    base = normalizeBase($("#api-base").value);
  } catch {}
  updateDraftBase(base);
});
$("#api-key").addEventListener("input", resetModelOptions);
$("#keyless-model").addEventListener("change", () => {
  resetModelOptions();
  syncAuthFields();
});
function draftService() {
  const base = normalizeBase($("#api-base").value);
  updateDraftBase(base);
  const keyless = $("#keyless-model").checked;
  const key = keyless ? "" : $("#api-key").value.trim();
  if (!keyless && (!key || /\s/.test(key) || key.length > 900))
    throw Error("请输入此服务的有效密钥，或勾选「此服务无需密钥」。");
  return { base, key, keyless };
}
$("#settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  let service;
  try {
    service = draftService();
  } catch (error) {
    $("#settings-msg").textContent = error.message;
    return;
  }
  const { base, key, keyless } = service,
    model = $("#model-id").value.trim();
  if (!model) {
    $("#settings-msg").textContent = "请填写对话模型 ID。";
    return;
  }
  settings = { base, key, keyless, model };
  const persisted = writeStore("modelConfig", { base, model, keyless });
  saveSessionCredential(base, key);
  showProvider();
  const after = resume;
  resume = null;
  settingsDialog.close();
  if (after && ctx === after) operate("generate");
  else toast(persisted ? "已保存模型设置" : "模型设置仅在当前会话生效");
});
async function modelList() {
  let service;
  try {
    service = draftService();
  } catch (error) {
    $("#settings-msg").textContent = error.message;
    return;
  }
  modelRequest?.abort();
  const ctrl = new AbortController();
  modelRequest = ctrl;
  $("#settings-msg").textContent = "正在读取可用模型…";
  try {
    const options = await modelsFor(service.base, service.key, ctrl.signal);
    if (ctrl.signal.aborted) return;
    $("#model-options").innerHTML = options
      .map((n) => '<option value="' + esc(n) + '"></option>')
      .join("");
    $("#model-list").innerHTML =
      '<select class="model-select" aria-label="选择可用模型"><option value="">选择可用的对话模型</option>' +
      options.map((n) => "<option>" + esc(n) + "</option>").join("") +
      "</select>";
    $("#model-list select").onchange = (e) => {
      if (e.target.value) $("#model-id").value = e.target.value;
    };
    $("#settings-msg").textContent = "已读取 " + options.length + " 个模型，请选择支持对话的模型。";
  } catch (e) {
    if (!ctrl.signal.aborted) $("#settings-msg").textContent = e.message;
  }
}
export function readerAction(action, el) {
  if (action === "settings") openSettings();
  else if (action === "close-settings") settingsDialog.close();
  else if (action === "models") modelList();
  else if (action === "forget") {
    let base;
    try {
      base = normalizeBase($("#api-base").value);
    } catch (error) {
      $("#settings-msg").textContent = error.message;
      return;
    }
    resetModelOptions();
    if (base === settings.base) {
      settings.key = "";
      saveSessionCredential(base, "");
    }
    $("#api-key").value = "";
    $("#settings-msg").textContent = "已清除此服务的密钥。";
  } else if (action === "close-paper") dialog.close();
  else if (action === "import" && !ctx?.busy) $("#import-pdf").click();
  else if (action === "citation") operate(action, Number(el.dataset.page));
  else if (action === "generate" || action === "read") operate(action);
  else if (action === "previous" || action === "next")
    operate("read", ctx.page + (action === "next" ? 1 : -1));
  else if (action === "zoom" && ctx && !ctx.busy) {
    ctx.zoom = ctx.zoom >= 2 ? 1 : ctx.zoom + 0.5;
    operate("read", ctx.page);
  } else if ((action === "cached" || action === "historical-brief") && ctx && notes[ctx.paper.id]) {
    const brief = notes[ctx.paper.id],
      legacy = brief.catalogVersion !== catalogVersion;
    status(legacy ? "旧版简介，原文身份待核对。请重新生成以核实内容和页码。" : "");
    showBrief(brief);
    if (legacy)
      $("#reader-output")
        .querySelectorAll('[data-action="citation"]')
        .forEach((b) => {
          b.disabled = true;
        });
  }
}
export function readerBack() {
  if (settingsDialog.open) {
    settingsDialog.close();
    return true;
  }
  if (dialog.open) {
    dialog.close();
    return true;
  }
  return false;
}
