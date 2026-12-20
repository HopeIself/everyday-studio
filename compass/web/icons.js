"use strict";

const GLYPHS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="14" y="3.5" width="6.5" height="7" rx="1.6"/><rect x="3.5" y="14" width="7" height="6.5" rx="1.6"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.6"/>',
  route:
    '<circle cx="5.5" cy="6" r="2.4"/><circle cx="18.5" cy="18" r="2.4"/><path d="M8 6h7a3 3 0 0 1 0 6H9a3 3 0 1 0 0 6h7"/>',
  radar:
    '<path d="m12 2.5 8.2 5v9l-8.2 5-8.2-5v-9z"/><path d="m12 7 4 2.5v5L12 17l-4-2.5v-5zM12 2.5V7m8.2.5L16 9.5M12 21.5V17"/>',
  book: '<path d="M6 3.5h12.5a1 1 0 0 1 1 1V21H7a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 7 3.5Zm-1.5 15A2.5 2.5 0 0 1 7 16h12.5M9 7.5h6M9 11h4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16.7 7.3-2.9 6.5-6.5 2.9 2.9-6.5z"/>',
  north: '<path d="m5 12 14-7-6.5 14-1.8-6.1z"/>',
  scan: '<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4"/><circle cx="12" cy="12" r="3.6"/><path d="M12 6.7v1.7M12 15.6v1.7M6.7 12h1.7m7.2 0h1.7"/>',
  flask: '<path d="M9 3h6m-5 0v6L4 18a2 2 0 0 0 1.7 3h12.6a2 2 0 0 0 1.7-3l-6-9V3M7.7 14h8.6"/>',
  activity: '<path d="M2 12h5l3-8 4.2 16 3.2-8H22"/>',
  sliders:
    '<path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  users:
    '<circle cx="9" cy="8" r="3.1"/><path d="M3 20v-1.5A5.5 5.5 0 0 1 8.5 13h1a5.5 5.5 0 0 1 5.5 5.5V20m1.4-15a3.1 3.1 0 0 1 0 6m1.3 3a4.6 4.6 0 0 1 3.3 4.5V20"/>',
  clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7v5l3.2 2"/>',
  calendar:
    '<rect x="3.5" y="5.5" width="17" height="15" rx="2"/><path d="M7.5 3.5v4m9-4v4m-13 4h17"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  upRight: '<path d="M5 18 18.5 4.5M7 4.5h11.5V16"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  monitor: '<rect x="3" y="4" width="18" height="13.5" rx="2"/><path d="M12 17.5V21m-4 0h8"/>',
  pages:
    '<path d="M8 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 19V5A1.5 1.5 0 0 1 7.5 3.5ZM14 4v5h5M9.5 12h6m-6 4H14"/>',
  switch:
    '<path d="M3 7h3.5c4.2 0 6.8 10 11 10H21m-3-3 3 3-3 3M3 17h3c1.4 0 2.6-1 3.7-2.5m4.7-5C15.8 7.8 16.5 7 18 7h3m-3-3 3 3-3 3"/>',
  spark:
    '<path d="M12 3c.8 5.1 3.9 8.2 9 9-5.1.8-8.2 3.9-9 9-.8-5.1-3.9-8.2-9-9 5.1-.8 8.2-3.9 9-9Z"/>',
  flag: '<path d="M5 21V4c6-4 8 4 14 0v10c-6 4-8-4-14 0"/>',
  stack: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  target:
    '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r=".9"/>',
  pen: '<path d="m4 16-1 5 5-1L20 8l-4-4zM14 6l4 4"/>',
  file: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h6"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  upload: '<path d="M12 16V4m-4 5 4-5 4 5M4 16v4h16v-4"/>',
  chat: '<path d="M4 4h16v12H9l-5 4zM8 9h8m-8 3h5"/>',
  search: '<circle cx="10" cy="10" r="6.2"/><path d="m15 15 5 5"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  settings:
    '<path d="M4 8h7m5 0h4M4 16h3m5 0h8"/><circle cx="13.5" cy="8" r="2.5"/><circle cx="9.5" cy="16" r="2.5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M3 6h.5M3 12h.5M3 18h.5"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3z"/>',
};
function icon(name, size = 18) {
  return (
    '<svg class="ico" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (GLYPHS[name] || "") +
    "</svg>"
  );
}
function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );
}
function dateText(ts, long = false) {
  return new Intl.DateTimeFormat(
    "zh-CN",
    long
      ? { year: "numeric", month: "long", day: "numeric", weekday: "long" }
      : { month: "short", day: "numeric" },
  ).format(ts);
}
const pad = (n) => String(n).padStart(2, "0");
function radarChart(state, interactive = false) {
  const counts = skillCounts(state),
    order = ["observe", "test", "diagnose", "trade", "team", "explain"];
  const labels = [
    [156, 13],
    [248, 60],
    [248, 134],
    [156, 180],
    [63, 134],
    [63, 60],
  ];
  const center = [156, 96],
    radius = 65;
  function point(i, ratio) {
    const theta = ((i * 60 - 90) * Math.PI) / 180;
    return [center[0] + Math.cos(theta) * radius * ratio, center[1] + Math.sin(theta) * radius * ratio];
  }
  const coords = (points) => points.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
  const rings = [1, 0.75, 0.5, 0.25]
    .map(
      (ratio, i) =>
        '<polygon points="' +
        coords(order.map((_, j) => point(j, ratio))) +
        '" fill="' +
        (i === 0 ? "#f0f5eb" : "none") +
        '" stroke="#cbd8c7" stroke-width="1" />',
    )
    .join("");
  const axes = order
    .map(
      (key, i) =>
        '<line x1="156" y1="96" x2="' +
        point(i, 1)[0] +
        '" y2="' +
        point(i, 1)[1] +
        '" stroke="#cfdbcb" />',
    )
    .join("");
  const values = order.map((key, i) =>
    point(i, counts[key] / CASES.filter((c) => c.skill === key).length),
  );
  const nodes = order
    .map((key, i) =>
      counts[key]
        ? '<circle cx="' + values[i][0] + '" cy="' + values[i][1] + '" r="3" fill="#287250"/>'
        : "",
    )
    .join("");
  return (
    '<svg class="radar" viewBox="0 0 312 192" role="img" aria-label="' +
    esc(
      "六维练习覆盖：" + order.map((id) => SKILL_BY_ID[id].name + " " + counts[id] + " 项").join("，"),
    ) +
    '">' +
    rings +
    axes +
    '<polygon points="' +
    coords(values) +
    '" fill="#72a777" fill-opacity=".42" stroke="#377651" stroke-width="2"/>' +
    nodes +
    '<circle cx="156" cy="96" r="3" fill="#ce7445"/>' +
    order
      .map(
        (key, i) =>
          '<text x="' +
          labels[i][0] +
          '" y="' +
          labels[i][1] +
          '" text-anchor="middle" dominant-baseline="middle" class="' +
          (interactive ? "radarlink" : "") +
          '" ' +
          (interactive ? 'data-action="skill" data-id="' + key + '"' : "") +
          ">" +
          SKILL_BY_ID[key].name +
          "</text>",
      )
      .join("") +
    "</svg>"
  );
}
