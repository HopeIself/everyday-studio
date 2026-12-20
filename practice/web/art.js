/* An offline terrain drawing. Each ridge is a cross-section of the same height field. */
window.drawTerrain = function drawTerrain() {
  const canvas = document.querySelector(".terrain");
  if (!canvas || !canvas.clientWidth) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = 640,
    h = 294,
    ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  ctx.scale(canvas.width / w, canvas.height / h);
  ctx.clearRect(0, 0, w, h);
  const peaks = [
    [362, 112, 177, 2.05, 2.9],
    [430, 124, 125, 1.8, 2.3],
    [281, 136, 96, 1.4, 1.7],
    [528, 132, 86, 1.35, 1.8],
    [198, 158, 71, 1.2, 1.5],
    [110, 180, 48, 1.1, 1.4],
  ];
  function height(x, y) {
    const n = Math.sin(x * 0.055 + y * 0.054) * 2 + Math.sin(x * 0.084 - y * 0.096) * 1.6;
    return Math.max(
      0,
      ...peaks.map(([cx, cy, z, dx, dy]) => {
        let a = x - cx,
          b = y - cy;
        let d = Math.pow(Math.pow(Math.abs(a) * dx, 1.4) + Math.pow(Math.abs(b) * dy, 1.4), 1 / 1.4);
        return Math.max(
          0,
          z - d * 0.61 + Math.sin(a * 0.072 + b * 0.045) * 5 + Math.cos(a * 0.037 - b * 0.09) * 3 + n,
        );
      }),
    );
  }
  function py(x, y) {
    return 110 + y * 0.74 - height(x, y) * 0.78;
  }
  ctx.fillStyle = "#db9560";
  ctx.beginPath();
  ctx.ellipse(
    455,
    64,
    (25 * (canvas.clientHeight / h)) / (canvas.clientWidth / w),
    25,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.strokeStyle = "rgba(218,235,207,.12)";
  ctx.lineWidth = 0.7;
  for (let x = 40; x < 650; x += 30) for (let y = 17; y < 155; y += 30) ctx.strokeRect(x, y, 1, 1);
  for (let y = 5; y < 297; y += 3.5) {
    let t = y / 297;
    ctx.beginPath();
    for (let x = -8; x <= 650; x += 3) {
      const v = py(x, y);
      if (x === -8) ctx.moveTo(x, v);
      else ctx.lineTo(x, v);
    }
    ctx.lineTo(650, 330);
    ctx.lineTo(-8, 330);
    ctx.closePath();
    ctx.fillStyle =
      "rgb(" +
      Math.round(32 - 9 * t) +
      "," +
      Math.round(77 - 12 * t) +
      "," +
      Math.round(62 - 9 * t) +
      ")";
    ctx.fill();
    ctx.beginPath();
    for (let x = -8; x <= 650; x += 3) {
      const v = py(x, y);
      if (x === -8) ctx.moveTo(x, v);
      else ctx.lineTo(x, v);
    }
    ctx.strokeStyle = "rgba(190,211,161," + (0.31 + 0.36 * t) + ")";
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
  const route = [];
  for (let i = 0; i <= 85; i++) {
    let t = i / 85,
      y = 232 - t * 120,
      x = 228 + t * 134 + Math.sin(t * 17) * (1 - t) * 29;
    route.push([x, py(x, y) - 1]);
  }
  ctx.beginPath();
  route.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = "#f4b178";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([3, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const i of [15, 44, 85]) {
    const [x, y] = route[i];
    ctx.beginPath();
    ctx.arc(x, y, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = "#f5b377";
    ctx.fill();
  }
  const [x, y] = route.at(-1);
  ctx.beginPath();
  ctx.moveTo(x, y - 1);
  ctx.lineTo(x, y - 23);
  ctx.strokeStyle = "#f5c591";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 22);
  ctx.lineTo(x + 17, y - 18);
  ctx.lineTo(x + 1, y - 13);
  ctx.fillStyle = "#f3a266";
  ctx.fill();
};
window.addEventListener("resize", () => {
  clearTimeout(window.terrainTimer);
  window.terrainTimer = setTimeout(window.drawTerrain, 90);
});
