function citeFact(ref) {
  return esc(ref.path) + " · 第 " + ref.line + " 行";
}
function personalAdviceView(personal) {
  return `<section class="personal-advice"><strong>${icon("users", 15)} 联系你的背景</strong><p>${esc(personal.action)}</p><details><summary>${personal.cached ? "查看快照中的依据" : "查看引用的笔记"} · ${personal.refs.length} 条</summary>${personal.refs.map((f) => `<blockquote>${esc(f.text)}<small>${citeFact(f)}</small></blockquote>`).join("")}</details></section>`;
}

const backgroundInfo = { snapshot: null, status: "none", mode: "off" };
const notesKey = "compass.notes";
try {
  const raw = localStorage.getItem(notesKey);
  if (raw) {
    backgroundInfo.snapshot = checkedSnapshot(JSON.parse(raw));
    backgroundInfo.status = "snapshot";
  }
} catch {}
function openBackground() {
  showDialog("background", backgroundView());
}
async function refreshBackground(action) {
  if (action === "vaultForget") {
    localStorage.removeItem(notesKey);
    backgroundInfo.snapshot = null;
    backgroundInfo.status = "none";
    ui.pick = null;
  }
}
function backgroundView() {
  const notes = backgroundInfo.snapshot?.notes || [];
  return dialog(
    "我的背景",
    `<p>自选 Markdown 笔记。摘录保存在本机，用于匹配练习。历史问答会保留已引用的文字。</p>
    <p>已选 ${notes.length} 篇</p>${notes.map((n) => "<p>" + esc(n.path) + " · " + n.facts.length + " 条摘录</p>").join("")}
    <label>导入或替换（最多 24 篇，每篇 96 KiB）<input type="file" id="localNotes" multiple accept=".md"></label>
    <button data-action="bg-forget">清除摘录</button>`,
  );
}
document.addEventListener("change", async (e) => {
  if (e.target.id !== "localNotes") return;
  const files = [...e.target.files];
  if (!files.length) return;
  try {
    if (files.length > 24 || files.some((f) => !safeNotePath(f.name) || f.size > 98304))
      throw Error("请检查笔记格式、大小和数量。");
    const docs = await Promise.all(files.map(async (f) => ({ path: f.name, text: await f.text() })));
    const snapshot = checkedSnapshot(makeSnapshot("自选笔记", docs));
    if (backgroundInfo.snapshot && !confirm("替换本机已有摘录？")) return;
    localStorage.setItem(notesKey, JSON.stringify(snapshot));
    Object.assign(backgroundInfo, { snapshot, status: "snapshot" });
    ui.pick = null;
    openBackground();
  } catch (err) {
    alert(err.message);
  }
});
