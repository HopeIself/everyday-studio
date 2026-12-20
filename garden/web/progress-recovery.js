(function () {
  "use strict";
  const box = document.getElementById("progress-dialog");
  const notice = document.getElementById("progress-note");
  const previous = document.getElementById("retained-progress");
  const imported = document.getElementById("restore-text");
  let expected, pending, hasRead;
  const report = (message) => {
    notice.textContent = message;
  };
  const manager = window.GardenProgress;
  function open() {
    pending = null;
    hasRead = false;
    imported.value = "";
    document.getElementById("confirm-progress").hidden = true;
    previous.textContent = "";
    try {
      expected = manager.current();
      hasRead = true;
      for (const k of manager.archives()) {
        const option = document.createElement("option");
        option.value = k;
        option.textContent = new Date(Number(k.split(".").slice(-2)[0])).toLocaleString();
        previous.appendChild(option);
      }
      report(expected === null ? "当前设备尚无保存记录。" : "可先导出原始内容，再选择恢复或新建。");
    } catch {
      report("当前无法读取存储，请重试。原档案尚未更改。");
    }
    document.getElementById("previous-tools").hidden = !previous.length;
    document.getElementById("export-progress").disabled = !hasRead || expected === null;
    if (typeof box.showModal === "function") box.showModal();
    else box.setAttribute("open", "");
  }
  function close() {
    if (typeof box.close === "function") box.close();
    else box.removeAttribute("open");
  }
  function exportFile(raw) {
    if (typeof raw !== "string") {
      report("没有可导出的原始内容。");
      return;
    }
    if (window.ProgressFiles) {
      window.ProgressFiles.exportRaw(raw);
      return;
    }
    const url = URL.createObjectURL(new Blob([raw], { type: "application/octet-stream" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "四季学园-学习档案.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function prepare(raw, reset) {
    try {
      if (!hasRead) throw Error("请先重试读取本机档案。");
      const value = manager.parse(raw);
      pending = raw;
      report(
        reset
          ? "确认新建后，学习进度将从零开始。原档案会保留在“历史原档”中。"
          : "即将恢复 " +
              value.stars +
              " 颗星、" +
              value.history.length +
              " 条记录。当前原档将保留在“历史原档”中。",
      );
      document.getElementById("confirm-progress").hidden = false;
    } catch (e) {
      pending = null;
      document.getElementById("confirm-progress").hidden = true;
      report(e.message);
    }
  }
  box.addEventListener("click", (event) => {
    const action = event.target.closest("[data-progress]")?.dataset.progress;
    try {
      if (action === "close") close();
      if (action === "export") exportFile(expected);
      if (action === "old") exportFile(manager.archived(previous.value));
      if (action === "restore") prepare(imported.value, false);
      if (action === "new") prepare(JSON.stringify(manager.blank()), true);
      if (action === "confirm" && pending !== null) {
        manager.replace(pending, expected);
        location.reload();
      }
      if (action === "retry") location.reload();
    } catch (e) {
      report("未完成操作。" + e.message);
    }
  });
  document.getElementById("restore-file").addEventListener("change", async (event) => {
    const target = event.target,
      file = target.files[0];
    if (!file) return;
    pending = null;
    document.getElementById("confirm-progress").hidden = true;
    try {
      if (file.size > 16 * 1024 * 1024) throw Error("文件超过支持的本机档案大小。");
      const text = await file.text();
      imported.value = text;
      prepare(text, false);
    } catch (e) {
      report("无法读取备份文件。" + e.message);
    }
    target.value = "";
  });
  imported.addEventListener("input", () => {
    pending = null;
    document.getElementById("confirm-progress").hidden = true;
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-manage-progress]")) open();
  });
  window.ProgressExportResult = report;
  window.closeProgressDialog = () => {
    if (!box.hasAttribute("open")) return false;
    close();
    return true;
  };
})();
