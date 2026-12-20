export const $ = (selector) => document.querySelector(selector);
export const main = $("main");
export const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const key = document.title + ".v1";
export const state = JSON.parse(localStorage.getItem(key) || "{}");
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    alert("保存失败，请检查本机可用空间。");
  }
}
let timer;
export function notify(text) {
  $("output").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("output").textContent = ""), 4000);
}
export function nav(names, render) {
  $("nav").innerHTML = names.map((x, i) => `<button data-tab="${i}">${x}</button>`).join("");
  function go(i) {
    for (const b of $("nav").children) b.classList.toggle("on", Number(b.dataset.tab) === i);
    render(i);
  }
  $("nav").onclick = (e) => {
    if (e.target.dataset.tab) go(Number(e.target.dataset.tab));
  };
  go(0);
  return go;
}
export function download(name, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
