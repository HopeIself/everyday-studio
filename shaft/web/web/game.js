(() => {
  // assets/scripts/core/ShaftGame.ts
  var STEP = 1 / 120;
  var FALL_LIMIT = 18;
  var GRAVITY = 38;
  var MOVE_SPEED = 1.92;
  var FOOT_RADIUS = 0.04;
  var BODY_HEIGHT = 4.3;
  var DASH_REACH = 10;
  var AIR_CAPACITY = 1.5;
  var CHAIN_WINDOW = 2.5;
  var BOTTOM = 680;
  var EPS = 1e-6;
  function makeShaft(seed, station) {
    const floors = [];
    const gates = [];
    const mirror = station % 2 === 0 ? -1 : 1;
    const shift = seed === 1 ? 0 : (((seed ^ seed >>> 8) >>> 0) % 7 - 3) * 0.017;
    let group = 0;
    function add(depth, slots) {
      const id = floors.length + 1;
      const spans = [];
      const sorted = slots.map(([kind, center, radius, groupId, layer]) => ({
        kind,
        x: center * mirror + (depth < 100 && station === 1 ? 0 : shift),
        radius,
        groupId: groupId || 0,
        layer: layer || 0
      })).sort((a, b) => a.x - b.x);
      let left = -1;
      for (const slot of sorted) {
        const from = Math.max(-1, slot.x - slot.radius);
        const to = Math.min(1, slot.x + slot.radius);
        if (left < from) spans.push({ left, right: from, kind: "rock", gateId: 0 });
        let gateId = 0;
        if (slot.kind !== "gap") {
          gateId = gates.length + 1;
          gates.push({
            id: gateId,
            floorId: id,
            kind: slot.kind,
            x: (from + to) / 2,
            y: 0,
            depth,
            radius: (to - from) / 2,
            side: slot.kind === "seam" || slot.kind === "vein" && Math.abs(slot.x) > 0.35,
            cleared: false,
            group: slot.groupId,
            layer: slot.layer
          });
        }
        spans.push({ left: from, right: to, kind: gateId ? "gate" : "gap", gateId });
        left = to;
      }
      if (left < 1) spans.push({ left, right: 1, kind: "rock", gateId: 0 });
      floors.push({ id, depth, thickness: 2, spans });
    }
    function room(depth, kind, x, gap) {
      add(depth, [[kind, x, kind === "seam" ? 0.17 : 0.225], ["gap", gap, 0.17]]);
    }
    function fork(depth, side) {
      const centerGroup = ++group;
      const wallGroup = ++group;
      for (let layer = 0; layer < 3; layer++) {
        add(depth + layer * 12, [
          ["vein", -side * 0.035, 0.18, centerGroup, layer],
          ["vein", side * (0.52 + layer * 0.12), 0.175, wallGroup, layer],
          ["gap", -side * (0.64 + 0.045 * layer), 0.17]
        ]);
      }
    }
    room(4, "crystal", 0, 0.71);
    room(23, "seam", -0.66, 0.53);
    room(43, "crystal", 0, -0.75);
    fork(66, 1);
    room(116, "latch", 0.67, -0.57);
    room(146, "crystal", 0.06, 0.7);
    room(168, "seam", -0.65, 0.45);
    room(190, "crystal", -0.08, -0.72);
    fork(219, -1);
    room(271, "latch", -0.61, 0.52);
    room(303, "crystal", -0.23, 0.65);
    room(329, "seam", 0.66, -0.53);
    room(351, "crystal", 0.07, -0.74);
    fork(379, 1);
    room(432, "latch", 0.6, -0.65);
    room(464, "seam", -0.72, 0.42);
    room(489, "crystal", -0.08, 0.69);
    room(513, "seam", 0.64, -0.65);
    room(542, "latch", 0.19, -0.72);
    room(568, "crystal", -0.13, 0.72);
    room(590, "seam", -0.69, 0.6);
    room(612, "crystal", 0.11, -0.71);
    fork(635, -1);
    add(BOTTOM, []);
    return { floors, gates };
  }
  var ShaftGame = class {
    constructor(seed = 1, station = 1) {
      this.totalDepth = BOTTOM;
      this.status = "playing";
      this.x = 0;
      this.y = 0;
      this.depth = 0;
      this.elapsed = 0;
      this.armor = 1;
      this.air = AIR_CAPACITY;
      this.charge = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.comboTime = 0;
      this.testimony = false;
      this.route = null;
      this.grounded = false;
      this.velocityX = 0;
      this.fallSpeed = 6;
      this.moveX = 0;
      this.airHeld = false;
      this.cooldown = 0;
      this.impactCooldown = 0;
      this.accumulator = 0;
      this.events = [];
      this.chamber = 0;
      this.burst = null;
      this.seed = Number.isFinite(seed) ? seed >>> 0 : 1;
      this.station = Number.isFinite(station) ? Math.max(1, Math.floor(station)) : 1;
      const layout = makeShaft(this.seed, this.station);
      this.floors = layout.floors;
      this.gates = layout.gates;
    }
    get currentFloor() {
      return this.floors.find((floor) => floor.depth >= this.depth - EPS) || null;
    }
    get bursting() {
      return this.burst !== null;
    }
    get braking() {
      return this.airHeld && !this.grounded && !this.burst && this.air > 0 && this.status === "playing";
    }
    get target() {
      if (this.burst) return null;
      const gate = this.gateBelow(DASH_REACH);
      if (!gate || gate.kind === "latch" || gate.kind === "rock") return null;
      if (gate.kind === "vein" && (this.charge !== 3 || gate.layer > 0 || !this.burstPath(gate))) return null;
      return gate;
    }
    get shotTarget() {
      const gate = this.gateBelow(30);
      return !this.burst && gate?.kind === "latch" ? gate : null;
    }
    get hint() {
      if (this.status === "won") return "中继舱已抵达";
      if (this.status === "lost") return "护甲耗尽 · 信号中断";
      const floor = this.currentFloor;
      if (!floor || floor.id === this.floors.length) return "中继舱就在脚下";
      if (this.burst) return "矿脉贯穿中";
      if (this.station === 1 && floor.id <= 3) {
        if (floor.id === 1) return "按「穿」击碎脚下晶层";
        if (floor.id === 2) return "向左移动，对准侧壁晶缝后按「穿」";
        return "回到中央晶面，再穿一层";
      }
      if (this.shotTarget) return "轻点操纵区，射开脚下闸扣";
      const target = this.target;
      if (target?.kind === "vein") return target.side ? "按「穿」进入侧井，回收证词" : "按「穿」贯穿三层金脉";
      if (target) return "晶层已对准，按「穿」下到下一层";
      if (this.charge === 3) return "对准中央或侧井的三层金脉，按「穿」";
      if (this.grounded) return "左右走到洞口下落，也可击碎晶面";
      return "左右调整落点，按住气囊可缓降";
    }
    gateBelow(reach) {
      const floor = this.currentFloor;
      if (!floor || floor.depth - this.depth > reach || this.status !== "playing") return null;
      const span = this.fitting(floor, this.x);
      if (!span?.gateId) return null;
      const gate = this.gates[span.gateId - 1];
      return gate && !gate.cleared ? gate : null;
    }
    fitting(floor, x) {
      return floor.spans.find((s) => x >= s.left + FOOT_RADIUS - EPS && x <= s.right - FOOT_RADIUS + EPS);
    }
    open(span) {
      return !!span && (span.kind === "gap" || span.kind === "gate" && this.gates[span.gateId - 1].cleared);
    }
    setMove(x, _y = 0) {
      if (this.status === "playing") this.moveX = Number.isFinite(x) ? Math.min(1, Math.max(-1, x)) : 0;
    }
    setBrake(held) {
      this.airHeld = this.status === "playing" && held;
    }
    step(seconds) {
      if (this.status !== "playing" || !Number.isFinite(seconds) || seconds <= 0) return;
      this.accumulator += seconds;
      while (this.accumulator + 1e-10 >= STEP && this.status === "playing") {
        this.accumulator -= STEP;
        this.tick();
      }
    }
    dash() {
      if (this.status !== "playing" || this.burst || this.cooldown > 0) return;
      this.cooldown = 0.18;
      const gate = this.target;
      if (!gate) {
        const floor = this.currentFloor;
        if (floor && floor.depth - this.depth <= DASH_REACH && !this.open(this.fitting(floor, this.x)) && floor.depth < BOTTOM) {
          this.descend(floor.depth);
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.42;
            this.breakChain();
            this.emit("hit");
            if (this.armor === 0) this.status = "lost";
            else this.armor = 0;
          }
        } else {
          this.emit("miss");
          this.fallSpeed = FALL_LIMIT;
          this.descend(Math.min(BOTTOM, this.depth + 2.5));
        }
        return;
      }
      if (gate.kind === "vein") {
        const pieces = this.burstPath(gate);
        this.burst = { pieces, startDepth: this.depth, startX: this.x };
        this.route = gate.side ? "side" : "center";
        this.charge = 0;
        this.breakChain();
        this.grounded = false;
        this.emit("burst", gate);
        for (const piece of pieces) {
          piece.cleared = true;
          this.emit("break", piece);
        }
        return;
      }
      gate.cleared = true;
      this.emit("break", gate);
      this.descend(gate.depth + 0.03);
      this.fallSpeed = FALL_LIMIT;
      this.grounded = false;
      ++this.combo;
      this.maxCombo = Math.max(this.combo, this.maxCombo);
      this.comboTime = CHAIN_WINDOW;
      if (this.charge < 3 && ++this.charge === 3) this.emit("ready", gate);
    }
    shoot() {
      if (this.status !== "playing" || this.burst) return;
      const latch = this.shotTarget;
      if (latch) {
        latch.cleared = true;
        this.grounded = false;
      }
      this.emit("shot", latch);
    }
    pause() {
      if (this.status !== "playing") return;
      this.setMove(0);
      this.setBrake(false);
      this.status = "paused";
    }
    resume() {
      if (this.status === "paused") this.status = "playing";
    }
    restart() {
      this.status = "playing";
      this.x = this.depth = this.elapsed = this.velocityX = 0;
      this.fallSpeed = 6;
      this.grounded = false;
      this.charge = this.combo = this.maxCombo = this.comboTime = 0;
      this.armor = 1;
      this.air = AIR_CAPACITY;
      this.testimony = false;
      this.route = null;
      this.moveX = this.cooldown = this.impactCooldown = this.accumulator = this.chamber = 0;
      this.airHeld = false;
      this.burst = null;
      this.events = [];
      for (const gate of this.gates) gate.cleared = false;
    }
    drainEvents() {
      const pending = this.events;
      this.events = [];
      return pending;
    }
    tick() {
      this.elapsed += STEP;
      this.cooldown = Math.max(0, this.cooldown - STEP);
      this.impactCooldown = Math.max(0, this.impactCooldown - STEP);
      if (this.comboTime > 0) {
        this.comboTime -= STEP;
        if (this.comboTime < 1e-8) this.breakChain();
      }
      if (this.burst) {
        this.advanceBurst();
        return;
      }
      const oldX = this.x;
      let nextX = Math.max(-0.96, Math.min(0.96, oldX + this.moveX * MOVE_SPEED * STEP));
      for (const floor of this.floors) {
        if (floor.depth >= this.depth - EPS) break;
        if (floor.depth + floor.thickness <= this.depth - BODY_HEIGHT) continue;
        const passage = this.fitting(floor, oldX);
        if (this.open(passage)) nextX = Math.max(
          passage.left + FOOT_RADIUS,
          Math.min(passage.right - FOOT_RADIUS, nextX)
        );
      }
      this.x = nextX;
      this.velocityX = (nextX - oldX) / STEP;
      const braking = this.braking;
      if (braking) this.air = Math.max(0, this.air - STEP);
      const cap = braking ? FALL_LIMIT * 0.5 : FALL_LIMIT;
      this.fallSpeed = Math.min(cap, this.fallSpeed + GRAVITY * STEP);
      this.descend(Math.min(BOTTOM, this.depth + this.fallSpeed * STEP));
    }
    descend(end) {
      this.grounded = false;
      for (const floor of this.floors) {
        if (floor.depth < this.depth - EPS) continue;
        if (floor.depth > end + EPS) break;
        if (floor.depth === BOTTOM) {
          this.depth = BOTTOM;
          this.fallSpeed = 0;
          this.grounded = true;
          this.status = "won";
          this.emit("station");
          return;
        }
        if (!this.open(this.fitting(floor, this.x))) {
          this.depth = floor.depth;
          this.fallSpeed = 0;
          this.grounded = true;
          return;
        }
        const chamber = Math.floor((floor.id - 1) / 6);
        if (chamber > this.chamber) {
          this.chamber = chamber;
          this.air = AIR_CAPACITY;
        }
      }
      this.depth = end;
    }
    burstPath(gate) {
      const pieces = this.gates.filter((piece) => piece.group === gate.group);
      if (pieces.length !== 3) return null;
      for (let i = 0; i < pieces.length; i++) {
        const piece = pieces[i];
        if (piece.cleared || piece.floorId !== gate.floorId + i || piece.layer !== i) return null;
        const floor = this.floors[piece.floorId - 1];
        const opening = this.fitting(floor, piece.x);
        if (opening?.gateId !== piece.id) return null;
        const next = pieces[i + 1];
        if (!next) continue;
        const t = (BODY_HEIGHT + floor.thickness) / (next.depth - piece.depth);
        if (t >= 1 || this.fitting(floor, piece.x + (next.x - piece.x) * t)?.gateId !== piece.id) return null;
      }
      return pieces;
    }
    advanceBurst() {
      const burst = this.burst;
      const last = burst.pieces[2];
      const depth = Math.min(last.depth + 0.1, this.depth + 66 * STEP);
      let px = burst.startX, pz = burst.startDepth;
      let x = last.x;
      for (const piece of burst.pieces) {
        if (depth <= piece.depth) {
          const t = Math.max(0, Math.min(1, (depth - pz) / Math.max(EPS, piece.depth - pz)));
          x = px + (piece.x - px) * t;
          break;
        }
        px = piece.x;
        pz = piece.depth;
      }
      this.velocityX = (x - this.x) / STEP;
      this.x = x;
      this.fallSpeed = 66;
      this.descend(depth);
      if (this.grounded || this.depth >= last.depth + 0.1 - EPS) {
        this.burst = null;
        this.fallSpeed = this.grounded ? 0 : FALL_LIMIT;
        if (!this.grounded && last.side && !this.testimony) {
          this.testimony = true;
          this.emit("record", last);
        }
      }
    }
    breakChain() {
      this.combo = this.comboTime = 0;
      if (this.charge < 3) this.charge = 0;
    }
    emit(type, gate) {
      this.events.push({
        type,
        gateId: gate?.id ?? 0,
        x: gate?.x ?? this.x,
        y: 0,
        depth: gate?.depth ?? this.depth
      });
    }
  };

  // assets/scripts/view/ShaftRenderer.ts
  var TAU = 2 * Math.PI;
  var pad = (n) => String(n).padStart(2, "0");
  var bound = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  var pt = (x, y) => ({ x, y });
  var xAt = (cam, x) => cam.left + (x + 1) * cam.span * 0.5;
  var yAt = (cam, z) => (z - cam.top) * cam.unit;
  var atlasFrames = {
    miner: [76, 9, 104, 174],
    rock: [264, 70, 240, 52],
    crystal: [520, 72, 240, 48],
    gold: [776, 72, 240, 48],
    seam: [48, 207, 160, 162],
    latch: [309, 207, 150, 162],
    station: [543, 207, 194, 162],
    spire: [824, 207, 144, 162]
  };
  function hash(a, b) {
    let k = Math.imul(a + 941, 374761393) + Math.imul(b + 853, 668265263);
    k = Math.imul(k ^ k >>> 13, 1274126177);
    return ((k ^ k >>> 16) >>> 0) / 4294967296;
  }
  function path(c, p, close) {
    c.beginPath();
    c.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length; i++) c.lineTo(p[i].x, p[i].y);
    if (close) c.closePath();
  }
  function poly(c, p, color) {
    path(c, p, true);
    c.fillStyle = color;
    c.fill();
  }
  function stroke(c, p, color, width2 = 1) {
    path(c, p, false);
    c.strokeStyle = color;
    c.lineWidth = width2;
    c.stroke();
  }
  function glow(c, x, y, r, inner, outer) {
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(0.2, r));
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function rect(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function lamp(c, x, y, r, warm) {
    glow(c, x, y, r, warm ? "rgba(255,180,82,.21)" : "rgba(83,226,207,.16)", warm ? "rgba(255,180,82,0)" : "rgba(83,226,207,0)");
    rect(c, x - r * 0.17, y - 1, r * 0.34, 2, warm ? "#ffdc9c" : "#ace9db");
  }
  function draw(c, img, tile, x, y, w, h) {
    if (!img || w <= 0 || h <= 0) return;
    const [sx, sy, sw, sh] = atlasFrames[tile];
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  function crystalBanks(c, image, cam, near) {
    if (!image) return;
    const w = cam.width, pitch = w * (near ? 0.62 : 0.78), scroll = cam.top * cam.unit * (near ? 0.71 : 0.3);
    const first = Math.floor(scroll / pitch) - 1, last = Math.ceil((scroll + cam.height) / pitch);
    for (let i = first; i <= last; i++) {
      const seed = near ? 51 : 93, side = hash(i, seed) > 0.5 ? 1 : -1, richness = hash(i, seed + 1);
      const anchor = near ? w * (0.018 + 0.04 * richness) : w * (0.13 + 0.23 * richness);
      const x = side === 1 ? anchor : w - anchor, y = (i + 0.25 + 0.46 * hash(i, seed + 2)) * pitch - scroll;
      const h = w * ((near ? 0.09 : 0.048) + richness * (near ? 0.063 : 0.04)), slope = side * (0.42 + hash(i, seed + 3) * 0.51);
      if (y + h < 0 || y - h > cam.height) continue;
      const warm = (Math.floor(i / 2) % 4 + 4) % 4 === 2, strength = near ? 0.58 : 0.27;
      c.save();
      c.translate(x, y);
      glow(c, side * h * 0.16, -h * 0.18, h * (near ? 1.6 : 1.3), warm ? "rgba(159,136,93,.13)" : "rgba(51,173,169,.17)", "rgba(44,119,125,0)");
      const vein = [
        pt(-side * h * 0.51, h * 0.48),
        pt(-side * h * 0.28, h * 0.33),
        pt(-side * h * 0.21, h * 0.17),
        pt(side * h * 0.15, -h * 0.07),
        pt(side * h * 0.22, -h * 0.24),
        pt(side * h * 0.56, -h * 0.47),
        pt(side * h * 0.73, -h * 0.69)
      ];
      stroke(c, vein, warm ? "rgba(150,131,97,.31)" : "rgba(95,164,164,.31)", near ? 1.6 : 1.1);
      stroke(c, [vein[2], pt(-side * h * 0.34, h * 0.02), pt(-side * h * 0.24, -h * 0.13)], "rgba(110,166,158,.23)", 0.85);
      c.rotate(slope);
      c.scale(side, 1);
      c.globalAlpha = strength;
      draw(c, image, "spire", -h * 0.4, -h * 0.91, h * 0.8, h * 0.91);
      if (richness > 0.43) {
        c.translate(h * 0.18, h * 0.07);
        c.rotate(0.49);
        c.scale(-1, 1);
        c.globalAlpha = strength * 0.78;
        draw(c, image, "spire", -h * 0.22, -h * 0.47, h * 0.43, h * 0.49);
      }
      c.restore();
    }
  }
  function background(c, cam, clock, atlas) {
    const { width: w, height: h } = cam;
    const bg = c.createLinearGradient(0, 0, w, h * 0.3);
    bg.addColorStop(0, "#101824");
    bg.addColorStop(0.46, "#1f3845");
    bg.addColorStop(0.72, "#213b43");
    bg.addColorStop(1, "#111d28");
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    const pitch = w * 0.225, scroll = cam.top * cam.unit * 0.26;
    const vertex = (col, row) => pt(
      (col + (hash(col + 21, row) - 0.5) * 0.58) * pitch,
      (row + (hash(col, row + 36) - 0.5) * 0.63) * pitch - scroll
    );
    for (let col = -1; col < 6; col++) {
      const row0 = Math.floor(scroll / pitch) - 2;
      for (let row = row0; row < row0 + Math.ceil(h / pitch) + 5; row++) {
        const u = hash(col, row), v = hash(row, col + 33);
        const a = vertex(col, row), b = vertex(col + 1, row), d = vertex(col + 1, row + 1), e = vertex(col, row + 1);
        const ridge = pt(a.x + (d.x - a.x) * (0.22 + 0.57 * u), a.y + (d.y - a.y) * (0.27 + 0.45 * v));
        const tint = 17 + Math.floor(11 * u), color = (l) => "rgb(" + (tint + l) + "," + (tint + 14 + l) + "," + (tint + 24 + l) + ")";
        poly(c, [a, b, d, e], color(0));
        poly(c, [a, b, ridge], color(-3));
        poly(c, [ridge, b, d], color(4));
        if (u > 0.38) stroke(c, [a, ridge, pt(ridge.x + (d.x - ridge.x) * 0.31, ridge.y + (d.y - ridge.y) * 0.31)], color(8), 0.75);
        if (v > 0.57) {
          const k = pt(e.x + (ridge.x - e.x) * 0.42, e.y + (ridge.y - e.y) * 0.42);
          stroke(c, [e, k, pt(k.x + pitch * 0.13, k.y - pitch * 0.06), ridge], "#344852", 0.8);
        }
      }
    }
    const hazeX = w * 0.56 + Math.sin(cam.top / 94) * w * 0.13;
    glow(c, hazeX, h * 0.43, Math.max(w * 0.65, h * 0.43), "rgba(62,130,132,.26)", "rgba(41,98,110,0)");
    crystalBanks(c, atlas, cam, false);
    const towerX = w * 0.65, towerW = w * 0.18, girder = Math.max(2, w * 9e-3), cell = w * 0.245;
    const midScroll = cam.top * cam.unit * 0.43;
    for (const x of [towerX, towerX + towerW]) {
      rect(c, x, 0, girder, h, "#172b35");
      rect(c, x + girder, 0, 1, h, "#395057");
    }
    for (let row = Math.floor(midScroll / cell) - 1; row <= Math.ceil((midScroll + h) / cell); row++) {
      const y = row * cell - midScroll;
      stroke(c, [pt(towerX + girder, y + 1), pt(towerX + towerW, y + cell - 2), pt(towerX + girder, y + cell - 2), pt(towerX + towerW, y + 1)], "#1c323d", girder * 0.9);
      rect(c, towerX - 3, y, towerW + girder + 6, girder, "#20353e");
      stroke(c, [pt(towerX - 3, y), pt(towerX + towerW + 5, y)], "#415251", 0.9);
      if ((row % 4 + 4) % 4 === 2) {
        const sideX = towerX + towerW + girder;
        rect(c, sideX, y + 6, 10, 6, "#2e4549");
        lamp(c, sideX + 4, y + 10, w * 0.036, true);
      }
    }
    for (const frac of [0.105, 0.12, 0.26, 0.272]) {
      const x = frac * w;
      stroke(c, [pt(x, 0), pt(x, h)], frac < 0.2 ? "#1e3039" : "#233a41", frac < 0.2 ? 1.4 : 2.8);
    }
    const seg = w * 0.255;
    for (const side of [-1, 1]) {
      const borderX = (inset) => side < 0 ? inset : w - inset, nearScroll = cam.top * cam.unit * 0.72;
      const row0 = Math.floor(nearScroll / seg) - 1;
      for (let row = row0; row < row0 + Math.ceil(h / seg) + 3; row++) {
        const y = row * seg - nearScroll;
        const a = w * (0.025 + 0.053 * hash(row, side)), b = w * (0.025 + 0.053 * hash(row + 1, side));
        const shoulder = w * (0.062 + 0.05 * hash(row, side + 7));
        const outer = borderX(-3), top = borderX(a), ridge = borderX(shoulder), bottom = borderX(b);
        poly(c, [pt(outer, y), pt(top, y), pt(ridge, y + seg * 0.39), pt(bottom, y + seg), pt(outer, y + seg + 1)], "#14212b");
        poly(c, [pt(top, y), pt(ridge, y + seg * 0.39), pt(bottom, y + seg), pt(borderX(a * 0.69), y + seg * 0.65)], "#263740");
        stroke(c, [pt(top, y), pt(ridge, y + seg * 0.39), pt(bottom, y + seg)], "#3b4c51", 0.85);
        if (hash(row, side + 20) > 0.63) stroke(c, [pt(borderX(a * 0.52), y + seg * 0.19), pt(borderX(shoulder * 0.68), y + seg * 0.38), pt(borderX(shoulder * 0.54), y + seg * 0.45), pt(borderX(b * 0.73), y + seg * 0.64)], "#557173", 1);
      }
    }
    crystalBanks(c, atlas, cam, true);
    for (let i = 0; i < 24; i++) {
      const x = w * (0.05 + 0.9 * hash(i, 32));
      const d = (i * 0.121 + hash(i, 11)) * h, speed = cam.top * cam.unit * 0.54 + clock * (1 + hash(i, 13) * 3);
      const y = ((d - speed) % h + h) % h, size = hash(i, 5) > 0.78 ? 1.45 : 0.8;
      rect(c, x, y, size, size, "rgba(166,202,192,.45)");
    }
  }
  function guide(c, cam, from, to, clock, gold) {
    const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
    if (d < 15) return;
    const nx = dx / d, ny = dy / d, near = Math.min(13, d * 0.2), end = Math.max(near, d - 8);
    const color = gold ? "rgba(252,215,145,.85)" : "rgba(218,249,229,.86)";
    for (let a2 = near; a2 < end; a2 += 8) {
      const b = Math.min(end, a2 + 3);
      stroke(c, [pt(from.x + nx * a2, from.y + ny * a2), pt(from.x + nx * b, from.y + ny * b)], color, 1);
    }
    const a = clock * 20 % Math.max(1, end - near) + near, pos = pt(from.x + nx * a, from.y + ny * a);
    stroke(c, [pt(pos.x - nx * 4 + ny * 2.5, pos.y - ny * 4 - nx * 2.5), pos, pt(pos.x - nx * 4 - ny * 2.5, pos.y - ny * 4 + nx * 2.5)], color, 1.4);
  }
  function demo() {
    const floors = [], gates = [];
    for (let i = 0; i < 11; i++) {
      const x = [0, -0.64, 0.18, 0.51, -0.26][i % 5], radius = 0.22, depth = 4 + i * 21;
      const kind = i % 4 === 3 ? "vein" : i % 4 === 1 ? "seam" : "crystal";
      const left = x - radius, right = x + radius;
      gates.push({ id: i + 1, kind, x, y: 0, depth, radius, side: kind === "seam", cleared: false, group: 0, layer: 0, floorId: i + 1 });
      const gapsRight = x < 0.15;
      const spans = gapsRight ? [{ left: -1, right: left, kind: "rock", gateId: 0 }, { left, right, kind: "gate", gateId: i + 1 }, { left: right, right: 0.69, kind: "rock", gateId: 0 }, { left: 0.69, right: 1, kind: "gap", gateId: 0 }] : [{ left: -1, right: -0.69, kind: "gap", gateId: 0 }, { left: -0.69, right: left, kind: "rock", gateId: 0 }, { left, right, kind: "gate", gateId: i + 1 }, { left: right, right: 1, kind: "rock", gateId: 0 }];
      floors.push({ id: i + 1, depth, thickness: 2, spans });
    }
    return { floors, gates };
  }
  var ShaftRenderer = class {
    constructor() {
      this.atlas = null;
      this.sample = demo();
      this.clock = 0;
      this.cameraDepth = null;
      this.facing = 1;
      this.wasGrounded = false;
      this.landingAge = 1;
      this.fragments = [];
      this.pulses = [];
      this.gateMap = /* @__PURE__ */ new Map();
      this.previousGates = null;
      this.kick = 0;
      this.counter = 0;
    }
    setAtlas(image) {
      this.atlas = image;
    }
    reset() {
      this.clock = 0;
      this.cameraDepth = null;
      this.facing = 1;
      this.wasGrounded = false;
      this.landingAge = 1;
      this.fragments = [];
      this.pulses = [];
      this.previousGates = null;
      this.kick = 0;
      this.counter = 0;
    }
    effects(events) {
      let burst = false;
      for (const e of events) {
        if (e.type === "burst") {
          burst = true;
          this.kick = 0.43;
        }
        if (e.type === "hit") this.kick = 0.33;
        const gate = this.gateMap.get(e.gateId);
        if (e.type === "break" || e.type === "hit") {
          this.kick = Math.max(this.kick, 0.19);
          const seq = ++this.counter, count = e.type === "hit" ? 8 : 16;
          for (let i = 0; i < count; i++) {
            const dir = i % 2 === 0 ? -1 : 1, frac = hash(seq, i), radius = gate?.radius ?? 0.12;
            const smoke = i % 5 === 0;
            this.fragments.push({
              x: e.x + dir * radius * frac,
              depth: e.depth + (frac - 0.5) * 0.9,
              vx: dir * (0.18 + hash(i, seq + 18) * 0.63),
              vd: -3.5 - hash(i, seq + 26) * 8,
              age: 0,
              life: 0.36 + hash(i + seq, 15) * 0.5,
              size: 8e-3 + hash(i + seq, 35) * 0.018,
              angle: hash(i, seq + 71) * TAU,
              spin: (frac - 0.46) * 13,
              gold: burst || gate?.kind === "vein",
              smoke
            });
          }
        }
        if (["break", "shot", "burst", "hit", "ready", "net"].includes(e.type)) this.pulses.push({ x: e.x, depth: e.depth, age: 0, kind: e.type });
      }
      if (this.fragments.length > 120) this.fragments.splice(0, this.fragments.length - 120);
      if (this.pulses.length > 12) this.pulses.splice(0, this.pulses.length - 12);
    }
    render(c, width2, height2, state, dt, options = {}) {
      if (width2 <= 0 || height2 <= 0) return;
      const delta = bound(Number.isFinite(dt) ? dt : 0, 0, 0.1), quiet = !!options.reducedMotion;
      this.clock += delta;
      this.kick = Math.max(0, this.kick - delta * 1.7);
      const z = state?.depth ?? (quiet ? 0 : this.clock * 1.65 % 90), px = state?.x ?? -0.25;
      const gates = state?.gates ?? this.sample.gates, floors = state?.floors ?? this.sample.floors;
      if (this.previousGates !== gates) {
        this.gateMap = new Map(gates.map((g) => [g.id, g]));
        this.previousGates = gates;
      }
      const ux = Math.min(height2 / 102, width2 / 57), desired = z - height2 * 0.305 / ux;
      if (this.cameraDepth === null || Math.abs(desired - this.cameraDepth) > 82 || delta === 0 && Math.abs(desired - this.cameraDepth) > 40) this.cameraDepth = desired;
      else this.cameraDepth += (desired - this.cameraDepth) * (1 - Math.exp(-delta * (quiet ? 15 : 8.2)));
      const edge = Math.max(5, width2 * 0.036);
      const cam = { width: width2, height: height2, top: this.cameraDepth, unit: ux, left: edge, span: width2 - edge * 2 };
      const player = pt(xAt(cam, px), yAt(cam, z)), current = floors.find((f) => f.depth >= z - 0.09);
      const target = state?.target ?? (state ? null : gates[0]), shot = state?.shotTarget ?? null;
      c.save();
      c.beginPath();
      c.rect(0, 0, width2, height2);
      c.clip();
      c.lineJoin = "round";
      c.lineCap = "round";
      if (!quiet && this.kick > 0) c.translate(Math.sin(this.clock * 58) * this.kick * 2, Math.cos(this.clock * 53) * this.kick * 2);
      background(c, cam, quiet ? 0 : this.clock, this.atlas);
      const endDepth = state?.totalDepth ?? 220;
      const stationY = yAt(cam, endDepth);
      if (stationY < height2 + 90 && stationY > -height2 * 0.35) this.drawStation(c, cam, stationY);
      for (const floor of floors) {
        const y = yAt(cam, floor.depth);
        if (y < -65 || y > height2 + 80) continue;
        this.drawFloor(c, cam, floor, y, current?.id === floor.id, target?.id ?? 0, shot?.id ?? 0);
      }
      if (target) {
        const dest = pt(xAt(cam, target.x), yAt(cam, target.depth) - 3);
        guide(c, cam, pt(player.x, player.y + 2), dest, quiet ? 0 : this.clock, target.kind === "vein");
      }
      this.drawEffects(c, cam, player, delta, quiet);
      const vx = state?.velocityX ?? 0, speed = state?.fallSpeed ?? 2;
      const grounded = !!state?.grounded;
      if (grounded && !this.wasGrounded) this.landingAge = 0;
      this.wasGrounded = grounded;
      this.landingAge = Math.min(1, this.landingAge + delta);
      if (Math.abs(vx) > 0.04) this.facing = Math.sign(vx);
      this.drawMiner(c, cam, player, vx, speed, grounded, state?.charge === 3, quiet);
      c.restore();
    }
    drawFloor(c, cam, f, y, active, targetId, shotId) {
      const w = cam.width, thick = bound(f.thickness * cam.unit + w * 0.017, 13, 30);
      const rail = active ? "#b3c6ba" : "#7e948e";
      const markerX = 3, tagW = bound(w * 0.088, 26, 40), tagH = bound(w * 0.029, 9, 12);
      rect(c, markerX, y - tagH - 4, tagW, tagH, "rgba(12,24,30,.9)");
      rect(c, markerX, y - tagH - 4, 2, tagH, active ? "#7bdcc7" : "#415958");
      c.font = "bold " + Math.max(7, Math.floor(tagH * 0.73)) + "px monospace";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = rail;
      c.fillText("L" + pad(f.id), markerX + tagW * 0.54, y - 4 - tagH * 0.5);
      for (const span of f.spans) {
        const l = xAt(cam, span.left), r = xAt(cam, span.right), width2 = Math.max(0, r - l);
        if (width2 < 0.5 || span.kind === "gap") continue;
        const gate = span.kind === "gate" ? this.gateMap.get(span.gateId) : null;
        if (gate?.cleared) continue;
        if (gate && gate.kind !== "rock") {
          this.drawGate(c, cam, gate, l, r, y, thick, targetId === gate.id, shotId === gate.id);
        } else {
          const slabMax = Math.max(85, w * 0.37), count = Math.max(1, Math.ceil(width2 / slabMax));
          const step = width2 / count;
          for (let i = 0; i < count; i++) {
            c.save();
            c.translate(l + i * step + (i % 2 === 0 ? 0 : step), y);
            if (i % 2 !== 0) c.scale(-1, 1);
            draw(c, this.atlas, "rock", -0.18, -0.5, step + 0.36, thick);
            c.restore();
          }
          if (width2 > w * 0.3 && (f.id + Math.round(span.left * 9)) % 3 === 0) {
            const size = bound(w * 0.07, 17, 33), x = span.left <= -0.99 ? l + w * 0.061 : r - size * 0.9;
            draw(c, this.atlas, "spire", x - size * 0.5, y - size * 0.9, size, size * 0.95);
            glow(c, x, y - 4, size * 0.72, "rgba(95,201,195,.11)", "rgba(95,201,195,0)");
          }
        }
      }
    }
    drawGate(c, cam, g, l, r, y, thick, locked, shot) {
      const width2 = r - l, cx = (l + r) * 0.5, w = cam.width;
      const gold = g.kind === "vein", seam = g.kind === "seam", latch = g.kind === "latch";
      const hue = gold ? "rgba(235,175,78,.19)" : "rgba(102,213,209,.14)";
      glow(c, cx, y + thick * 0.58, Math.max(width2 * 0.62, 18), hue, gold ? "rgba(235,175,78,0)" : "rgba(102,213,209,0)");
      if (latch || seam) {
        draw(c, this.atlas, latch ? "rock" : "crystal", l, y, width2, thick * 0.86);
        const artW = Math.min(width2 * 0.88, w * (latch ? 0.135 : 0.15)), artH = seam ? artW * 0.84 : artW * 0.77;
        draw(c, this.atlas, latch ? "latch" : "seam", cx - artW / 2, y - artH + 2, artW, artH);
        if (shot) {
          const ay = y - artH * 0.44, radius = Math.max(8, artW * 0.28);
          c.beginPath();
          c.arc(cx, ay, radius, 0, TAU);
          c.lineWidth = 1.4;
          c.strokeStyle = "#f8d79e";
          c.stroke();
        }
      } else {
        draw(c, this.atlas, gold ? "gold" : "crystal", l, y - 0.6, width2, thick * (gold ? 1.12 : 1));
      }
      if (locked) {
        const top = y - (latch || seam ? Math.min(width2 * 0.5, w * 0.074) : 3) - 2, bottom = y + thick + 3;
        const len = bound(width2 * 0.14, 4, 11), frame2 = [pt(l - 2, top), pt(r + 2, top), pt(r + 2, bottom), pt(l - 2, bottom)];
        for (let i = 0; i < frame2.length; i++) {
          const p = frame2[i], dx = i === 0 || i === 3 ? 1 : -1, dy = i < 2 ? 1 : -1;
          const points = [pt(p.x + len * dx, p.y), p, pt(p.x, p.y + dy * Math.min(6, (bottom - top) * 0.34))];
          stroke(c, points, "#23373b", 3.2);
          stroke(c, points, "#e7f7df", 1.6);
        }
      }
    }
    drawStation(c, cam, y) {
      const w = cam.width, x = cam.width * 0.5, stationW = cam.span * 0.48, stationH = stationW * atlasFrames.station[3] / atlasFrames.station[2];
      glow(c, x, y - stationH * 0.3, stationW * 0.69, "rgba(240,190,112,.26)", "rgba(225,164,88,0)");
      draw(c, this.atlas, "station", x - stationW * 0.5, y - stationH, stationW, stationH);
      draw(c, this.atlas, "rock", cam.left, y, cam.span * 0.5, Math.max(15, w * 0.05));
      draw(c, this.atlas, "rock", x, y, cam.span * 0.5, Math.max(15, w * 0.05));
      lamp(c, x - stationW * 0.46, y - w * 0.055, w * 0.075, true);
      lamp(c, x + stationW * 0.46, y - w * 0.055, w * 0.075, true);
    }
    drawMiner(c, cam, p, vx, fall, grounded, charged, quiet) {
      const h = bound(Math.max(cam.unit * 8.18, cam.width * 0.14), 29, 67);
      const crop = atlasFrames.miner, w = h * crop[2] / crop[3];
      if (charged) glow(c, p.x, p.y - h * 0.43, h * 0.94, "rgba(255,192,99,.20)", "rgba(255,192,99,0)");
      if (grounded) {
        c.save();
        c.translate(p.x, p.y + 0.7);
        c.scale(1, 0.18);
        glow(c, 0, 0, h * 0.36, "rgba(4,14,21,.65)", "rgba(4,14,21,0)");
        c.restore();
      }
      const walk = grounded && !quiet && Math.abs(vx) > 0.08 ? Math.sin(this.clock * 17) : 0;
      const phase = Math.min(1, this.landingAge / 0.25);
      const compression = !quiet && grounded ? 0.16 * (phase < 0.25 ? 1 - (1 - 4 * phase) ** 2 : ((1 - phase) / 0.75) ** 2) : 0;
      c.save();
      c.translate(p.x, p.y);
      if (!quiet) c.rotate(bound(vx * 0.065, -0.14, 0.14) + walk * 0.014);
      c.scale(this.facing * (1 + compression * 0.45), 1 - compression - Math.abs(walk) * 0.027);
      draw(c, this.atlas, "miner", -w * 0.5, -h, w, h);
      c.restore();
      if (!grounded && !quiet && fall > 8) {
        const len = bound((fall - 8) * 0.44, 1, 8);
        for (const sign of [-1, 1]) {
          const x = p.x + sign * w * 0.28;
          stroke(c, [pt(x, p.y - h * 0.2), pt(x - sign * 1.3, p.y - h * 0.2 - len)], "rgba(161,216,213,.42)", 1);
        }
      }
    }
    drawEffects(c, cam, player, dt, quiet) {
      for (const s of this.fragments) {
        s.age += dt;
        s.x += s.vx * dt;
        s.depth += s.vd * dt;
        s.vd += dt * 32;
        s.angle += s.spin * dt;
        if (s.age >= s.life || quiet && s.age > 0.17) continue;
        const x = xAt(cam, s.x), y = yAt(cam, s.depth), size = cam.span * s.size;
        const opacity = 1 - s.age / s.life;
        if (s.smoke) {
          glow(c, x, y, Math.max(2, size * (1 + s.age)), s.gold ? "rgba(205,164,103," + opacity * 0.38 + ")" : "rgba(156,206,198," + opacity * 0.34 + ")", "rgba(131,165,160,0)");
          continue;
        }
        c.save();
        c.translate(x, y);
        c.rotate(s.angle);
        c.globalAlpha = opacity;
        const a = pt(-size * 0.48, -size * 0.23), b = pt(size * 0.54, -size * 0.31), d = pt(-size * 0.23, size * 0.43), tip = pt(size * 0.28, size * 0.15);
        poly(c, [a, b, tip, d], s.gold ? "#b98952" : "#598e97");
        poly(c, [a, b, d], s.gold ? "#efd491" : "#b6ddd2");
        c.restore();
      }
      this.fragments = this.fragments.filter((p) => p.age < p.life);
      for (const s of this.pulses) {
        s.age += dt;
        if (s.age > 0.28) continue;
        const x = xAt(cam, s.x), y = yAt(cam, s.depth), range = cam.width * (0.026 + s.age * (quiet ? 0.05 : 0.19));
        const warm = s.kind === "burst" || s.kind === "ready" || s.kind === "hit" || s.kind === "shot", alpha = 1 - s.age / 0.28;
        const color = warm ? "rgba(254,207,130," + alpha + ")" : "rgba(190,239,221," + alpha + ")";
        if (s.kind === "shot" && s.age < 0.14) stroke(c, [pt(player.x, player.y - cam.unit * 3), pt(x, y - 3)], color, 1.8);
        c.save();
        c.translate(x, y);
        c.scale(1, 0.46);
        c.beginPath();
        c.arc(0, 0, range, 0, TAU);
        c.strokeStyle = color;
        c.lineWidth = 1 + alpha;
        c.stroke();
        c.restore();
      }
      this.pulses = this.pulses.filter((p) => p.age < 0.28);
    }
  };

  // web/ShaftAudio.ts
  var ShaftAudio = class {
    constructor() {
      this.context = null;
      this.output = null;
      this.grit = null;
      this.enabled = true;
      this.burstAt = -1;
      this.voices = /* @__PURE__ */ new Map();
    }
    unlock() {
      if (typeof window === "undefined") return;
      try {
        if (!this.context || this.context.state === "closed") {
          const host = window;
          const Audio = host.AudioContext || host.webkitAudioContext;
          if (!Audio) return;
          const ctx2 = new Audio();
          this.context = ctx2;
          this.output = ctx2.createGain();
          this.output.gain.value = 0.68;
          this.output.connect(ctx2.destination);
          this.grit = ctx2.createBuffer(1, Math.ceil(ctx2.sampleRate * 0.35), ctx2.sampleRate);
          const samples = this.grit.getChannelData(0);
          let seed = 211;
          for (let i = 0; i < samples.length; i++) {
            seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
            samples[i] = seed / 2147483648 - 1;
          }
        }
        if (this.context.state !== "running") void this.context.resume().catch(() => {
        });
      } catch {
      }
    }
    setEnabled(enabled) {
      this.enabled = enabled;
      if (!enabled) this.silence();
    }
    silence() {
      const ctx2 = this.context;
      if (!ctx2) return;
      this.burstAt = -1;
      const now = ctx2.currentTime;
      for (const [source, envelope] of this.voices) {
        envelope.gain.cancelScheduledValues(now);
        envelope.gain.setTargetAtTime(0, now, 3e-3);
        source.stop(now + 0.015);
      }
    }
    play(event, combo) {
      const ctx2 = this.context;
      if (!this.enabled || !ctx2 || ctx2.state !== "running" || this.voices.size > 36) return;
      const now = ctx2.currentTime;
      switch (event.type) {
        case "break": {
          if (now - this.burstAt < 0.08) return;
          const note = [587.33, 739.99, 880][Math.max(0, Math.min(2, combo - 1))];
          const wall = Math.hypot(event.x, event.y) > 0.58;
          const pitch = wall ? note * 0.96 : note;
          this.grains(now, wall ? 1530 : 4200, 0.076, wall ? 0.22 : 0.12);
          this.tone(now, pitch, pitch * 0.985, 0.17, 0.16);
          this.tone(now + 9e-3, pitch * 2.71, pitch * 2.66, 0.11, 0.055);
          if (wall) this.tone(now, 142, 83, 0.13, 0.12, "triangle");
          break;
        }
        case "burst":
          this.burstAt = now;
          this.grains(now, 3400, 0.07, 0.23);
          this.tone(now, 440, 230, 0.075, 0.18, "triangle");
          this.grains(now + 0.085, 2650, 0.085, 0.25);
          this.tone(now + 0.085, 380, 180, 0.09, 0.2, "triangle");
          this.grains(now + 0.19, 1320, 0.24, 0.27);
          this.tone(now + 0.19, 172, 48, 0.43, 0.32, "triangle");
          this.tone(now + 0.21, 472, 430, 0.34, 0.075);
          break;
        case "ready":
          this.tone(now + 0.055, 1108.73, 1108.73, 0.18, 0.085);
          this.tone(now + 0.125, 1318.51, 1318.51, 0.28, 0.09);
          break;
        case "shot":
          this.tone(now, 1420, 470, 0.085, 0.12);
          if (event.gateId) {
            this.grains(now + 0.065, 2700, 0.047, 0.15);
            this.tone(now + 0.072, 760, 805, 0.18, 0.11, "triangle");
          }
          break;
        case "miss":
          this.grains(now, 1700, 0.125, 0.095);
          break;
        case "hit":
          this.grains(now, 730, 0.18, 0.34);
          this.tone(now, 119, 47, 0.26, 0.31, "triangle");
          break;
        case "net":
          this.tone(now, 177, 113, 0.11, 0.16, "triangle");
          this.tone(now + 0.1, 121, 283, 0.19, 0.13);
          break;
        case "record":
          this.grains(now, 2200, 0.09, 0.09);
          this.tone(now + 0.065, 698.46, 698.46, 0.12, 0.075);
          this.tone(now + 0.22, 1046.5, 1046.5, 0.22, 0.085);
          break;
        case "station":
          this.tone(now, 440, 440, 0.18, 0.13);
          this.tone(now + 0.14, 554.37, 554.37, 0.2, 0.14);
          this.tone(now + 0.31, 659.25, 659.25, 0.41, 0.14);
          this.tone(now + 0.31, 329.63, 329.63, 0.44, 0.095);
          break;
      }
    }
    tone(at, fromHz, toHz, duration, volume, type = "sine") {
      const ctx2 = this.context;
      const source = ctx2.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(fromHz, at);
      source.frequency.exponentialRampToValueAtTime(toHz, at + duration);
      this.voice(source, at, duration, volume);
    }
    grains(at, hz, duration, volume) {
      if (!this.grit) return;
      const ctx2 = this.context;
      const source = ctx2.createBufferSource();
      source.buffer = this.grit;
      const filter = ctx2.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.72;
      filter.frequency.setValueAtTime(hz, at);
      filter.frequency.exponentialRampToValueAtTime(hz * 0.52, at + duration);
      this.voice(source, at, duration, volume, filter);
    }
    voice(source, at, duration, volume, filter) {
      const envelope = this.context.createGain();
      envelope.gain.setValueAtTime(1e-4, at);
      envelope.gain.exponentialRampToValueAtTime(volume, at + 4e-3);
      envelope.gain.exponentialRampToValueAtTime(1e-4, at + duration);
      if (filter) source.connect(filter).connect(envelope);
      else source.connect(envelope);
      envelope.connect(this.output);
      this.voices.set(source, envelope);
      source.onended = () => {
        this.voices.delete(source);
        source.disconnect();
        filter?.disconnect();
        envelope.disconnect();
      };
      source.start(at);
      source.stop(at + duration + 6e-3);
    }
  };

  // web/progress.ts
  var KEY = "deep-shaft:side:1";
  var natural = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0;
  function read() {
    const data = {
      version: 1,
      started: false,
      bestDepth: 0,
      bestCombo: 0,
      testimony: false,
      stop: null,
      scores: {},
      sound: true,
      mirrored: false,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches
    };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!saved || saved.version !== 1) return data;
      for (const prop of ["started", "testimony", "sound", "mirrored", "reducedMotion"]) {
        if (typeof saved[prop] === "boolean") data[prop] = saved[prop];
      }
      data.bestDepth = natural(saved.bestDepth);
      data.bestCombo = natural(saved.bestCombo);
      const stop = saved.stop;
      if (stop && Number.isSafeInteger(stop.seed) && Number.isSafeInteger(stop.station) && stop.station > 0 && natural(stop.depth)) {
        data.stop = { seed: stop.seed, station: stop.station, depth: stop.depth };
      }
      for (const [key, score] of Object.entries(saved.scores || {})) {
        if (/^\d+\/\d+$/.test(key) && score && typeof score === "object") {
          const row = score;
          data.scores[key] = { fastest: natural(row.fastest), combo: natural(row.combo) };
        }
      }
    } catch {
    }
    return data;
  }
  var progress = read();
  var storageAvailable = true;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(progress));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }
  function scoreFor(run) {
    return progress.scores[run.seed + "/" + run.station];
  }
  function settle(run, base, practice2) {
    const won = run.status === "won";
    const key = run.seed + "/" + run.station;
    const prior = scoreFor(run);
    progress.scores[key] = {
      fastest: won ? Math.min(prior?.fastest || Infinity, run.elapsed) : prior?.fastest || 0,
      combo: Math.max(run.maxCombo, prior?.combo || 0)
    };
    progress.bestCombo = Math.max(progress.bestCombo, run.maxCombo);
    if (won && run.testimony) progress.testimony = true;
    if (!practice2) {
      const depth = base + Math.floor(run.depth);
      progress.bestDepth = Math.max(progress.bestDepth, depth);
      progress.stop = won ? { seed: run.seed, station: run.station, depth } : null;
    }
    save();
  }

  // web/main.ts
  function byId(id) {
    return document.getElementById(id);
  }
  var svg = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
  var number = (n, width2 = 2) => String(Math.floor(n)).padStart(width2, "0");
  var dial = byId("panel-dialog");
  var shaft = byId("shaft");
  var stage = byId("stage");
  var ctx = shaft.getContext("2d", { alpha: false });
  var renderer = new ShaftRenderer();
  var readyAtlas = null;
  var atlasRequest = null;
  function loadAtlas() {
    if (readyAtlas) return Promise.resolve();
    if (!atlasRequest) atlasRequest = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        readyAtlas = img;
        renderer.setAtlas(img);
        resolve();
      };
      img.onerror = () => {
        atlasRequest = null;
        reject(new Error("无法载入矿井模型"));
      };
      img.src = "assets/resources/models/shaft-atlas.png";
    });
    return atlasRequest;
  }
  var audio = new ShaftAudio();
  var testimony = "地面说这口井早就封了。可昨晚，还有人从下面敲了三下。";
  var game = null;
  var baseDepth = 0;
  var practice = false;
  var panel = "";
  var previous = 0;
  var frame = 0;
  var width = 0;
  var height = 0;
  var pixelRatio = 1;
  var signalUntil = 0;
  var trace = [];
  var contact = null;
  var touchX = 0;
  var brakeHeld = null;
  var keys = /* @__PURE__ */ new Set();
  var brakeKeys = ["ShiftLeft", "ShiftRight", "ArrowUp"];
  var settings = {
    sound: ["游戏音效", "播放晶层碎裂、连穿和抵舱提示音。"],
    reducedMotion: ["减弱动态效果", "减少粒子，关闭冲击位移和速度线。"],
    mirrored: ["镜像触控", "将穿透键与气囊键移到屏幕左侧。"]
  };
  var soundButtons = Array.from(document.querySelectorAll(".sound"));
  var chargeBars = Array.from(document.querySelectorAll(".charge-bars i"));
  var dashPad = document.querySelector(".dash-pad");
  var brakePad = document.querySelector(".brake-pad");
  var lastHint = "";
  function syncPreferences() {
    audio.setEnabled(progress.sound);
    stage.classList.toggle("mirrored", progress.mirrored);
    for (const button2 of soundButtons) {
      button2.innerHTML = svg(progress.sound ? "sound" : "mute");
      button2.setAttribute("aria-label", progress.sound ? "关闭声音" : "开启声音");
      button2.setAttribute("aria-pressed", String(progress.sound));
      button2.title = progress.sound ? "关闭声音" : "开启声音";
    }
  }
  function refreshLobby() {
    const n = progress.stop ? progress.stop.station + 1 : 1;
    byId("start-label").textContent = progress.stop ? "继续下潜" : "开始下潜";
    byId("sector-name").textContent = "第 " + number(n) + " 井区";
    byId("layout-id").textContent = "井段 " + number(n);
    byId("best-depth").textContent = number(progress.bestDepth, 3);
    byId("best-combo").textContent = number(progress.bestCombo);
    byId("record-count").textContent = progress.testimony ? "1" : "0";
  }
  function setSignal(message) {
    byId("live-signal").textContent = message;
    signalUntil = performance.now() + 1050;
  }
  function updateInput() {
    if (!game) return;
    const has = (code) => Number(keys.has(code));
    game.setMove(touchX + has("KeyD") + has("ArrowRight") - has("KeyA") - has("ArrowLeft"), 0);
    const held = brakeHeld !== null || brakeKeys.some((code) => keys.has(code));
    game.setBrake(held);
    brakePad.classList.toggle("held", held);
    byId("stick").style.transform = "translateX(" + touchX * 13 + "px)";
  }
  function releaseInputs() {
    keys.clear();
    touchX = 0;
    brakeHeld = contact = null;
    updateInput();
  }
  function hidePanel() {
    panel = "";
    if (dial.open) dial.close();
    document.querySelectorAll(".nav").forEach((el) => el.classList.toggle("active", el.getAttribute("data-act") === "lobby"));
  }
  function openPanel(name, code, title, body) {
    if (game?.status === "playing") {
      releaseInputs();
      game.pause();
      audio.silence();
    }
    panel = name;
    document.querySelectorAll(".nav").forEach((el) => el.classList.toggle("active", el.getAttribute("data-act") === (name === "archive" ? "archive" : "lobby")));
    byId("dialog-content").innerHTML = '<p class="dialog-code">' + code + '</p><h2 id="dialog-title">' + title + "</h2>" + body;
    if (!dial.open) dial.showModal();
  }
  function button(action, text, primary = false) {
    return '<button class="' + (primary ? "primary" : "secondary") + '" data-act="' + action + '">' + text + "</button>";
  }
  function actions(...buttons) {
    return '<div class="dialog-actions">' + buttons.join("") + "</div>";
  }
  function reportRow(label, value) {
    return '<div class="report-row"><small>' + label + "</small><strong>" + value + "</strong></div>";
  }
  function pauseMenu() {
    openPanel(
      "pause",
      "SIGNAL ON HOLD",
      "下潜已暂停",
      '<p class="dialog-intro">收音机保持连接。继续时从当前位置下坠。</p>' + actions(button("resume", "继续下潜", true), button("restart", "重打本井"), button("home", "返回大厅"))
    );
  }
  function showGuide() {
    const rows = [
      ["左右移动", "在井内水平拖动", "A / D 或 ← →"],
      ["穿透", "对准白框，点「穿」", "空格 / ↓"],
      ["回声弹", "轻点操纵区，射开圆环闸扣", "E"],
      ["缓降", "按住气囊，松手恢复", "Shift / ↑"]
    ];
    openPanel(
      "guide",
      "FIELD MANUAL",
      "操作指南",
      '<p class="dialog-intro">双脚会在岩台上站稳。左右走到洞口即可落到下一层，也可以击碎脚下发亮的晶面。对着实岩冲刺会损伤护甲。</p>' + rows.map(([label, touch, key]) => '<div class="guide-row"><b>' + label + "</b><span>" + touch + "　<kbd>" + key + "</kbd></span></div>").join("") + '<p class="entry-copy">相邻两次手动命中间隔不超过 2.5 秒，连穿三次即可蓄满。对准三道金纹再按「穿」，一击打通整束矿脉。</p>' + actions(button("close", "明白了", true))
    );
  }
  function showSettings() {
    openPanel(
      "settings",
      "TERMINAL SETTINGS",
      "终端设置",
      '<p class="dialog-intro">设置自动保存在当前浏览器。</p>' + Object.keys(settings).map((key) => '<div class="pref"><span><b>' + settings[key][0] + "</b><small>" + settings[key][1] + '</small></span><button class="switch" role="switch" aria-label="' + settings[key][0] + '" aria-checked="' + progress[key] + '" data-pref="' + key + '"></button></div>').join("")
    );
  }
  function showArchive() {
    const stop = progress.stop;
    const archived = progress.testimony;
    openPanel(
      "archive",
      "EXPLORATION ARCHIVE",
      "勘探档案",
      '<p class="dialog-intro">' + (stop ? "最近抵达第 " + number(stop.station) + " 中继舱。可以从这里继续远征。" : "中继舱会把下潜成绩与带回的证词写入本机档案。") + "</p>" + reportRow("最深远征", progress.bestDepth + " m") + reportRow("最长手动连穿", progress.bestCombo + " 次") + '<div class="dialog-sub">' + svg("radio") + '证词 01 · 旧信号室的呼叫</div><p class="entry-copy">' + (archived ? "“" + testimony + "”" : "尚未归档。攒满贯穿后，打进金色侧井，把呼叫带回中继舱。") + "</p>" + actions(
        ...archived && "speechSynthesis" in window ? [button("listen", "重听证词")] : [],
        ...!game && stop ? [button("start", "继续下潜", true), button("new-prompt", "新开一井")] : [button("close", "返回", true)]
      )
    );
  }
  function showResult() {
    if (!game) return;
    const g = game, won = g.status === "won";
    const score = scoreFor(g);
    const resultTitle = won ? "抵达中继舱" : "下潜信号中断";
    const sideNote = g.testimony ? won ? "旧信号室的呼叫已归档。" : "收到了侧井呼叫，抵舱后才能归档。" : g.depth > 108 ? "你经过了第一束金矿脉。重打本井时，靠近侧壁可以寻找旧信号室。" : "同一口井的晶层与侧缝会出现在相同位置。";
    const points = trace.map((p) => (3 + p.depth / g.totalDepth * 294).toFixed(1) + "," + (28 - p.x * 24).toFixed(1)).join(" ");
    const buttons = [button(won && !practice ? "start" : "retry", won && !practice ? "继续下潜" : "免费重打本井", true)];
    if (won && !practice) buttons.push(button("retry", "重打本井"));
    if (!progress.stop) buttons.push(button("new", "新开一井"));
    buttons.push(button("home", practice && progress.stop ? "回到原舱" : won ? "收工" : "返回大厅"));
    openPanel(
      "result",
      practice ? "PRACTICE REPORT" : "EXPEDITION REPORT",
      resultTitle,
      '<p class="dialog-intro">' + sideNote + '</p><svg class="route-plot" viewBox="0 0 300 56" preserveAspectRatio="none" aria-label="本局轨迹，横轴为下潜深度"><polyline fill="none" stroke="#82d6c3" stroke-width="2" points="' + points + '"/></svg>' + reportRow(practice ? "单练井深" : "远征深度", Math.floor((practice ? 0 : baseDepth) + g.depth) + " m") + reportRow("本井用时 / 最快抵舱", g.elapsed.toFixed(1) + " s / " + (score?.fastest ? score.fastest.toFixed(1) + " s" : "—")) + reportRow("本局最长连穿", g.maxCombo + " 次") + (!storageAvailable ? '<p class="storage-note">浏览器限制写入，成绩只保留在本次打开期间。</p>' : "") + actions(...buttons)
    );
  }
  function closeCurrentPanel() {
    if (panel === "result") {
      lobby();
      return;
    }
    if (panel === "pause") {
      resume();
      return;
    }
    if (game?.status === "paused") {
      pauseMenu();
      return;
    }
    if (game && (game.status === "won" || game.status === "lost")) {
      showResult();
      return;
    }
    hidePanel();
  }
  function lobby() {
    releaseInputs();
    game = null;
    audio.silence();
    cancelAnimationFrame(frame);
    hidePanel();
    document.body.classList.remove("in-game");
    byId("expedition").hidden = true;
    byId("lobby").hidden = false;
    refreshLobby();
    window.scrollTo(0, 0);
  }
  function resize() {
    if (!game) return;
    width = shaft.clientWidth;
    height = shaft.clientHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    shaft.width = Math.max(1, Math.round(width * pixelRatio));
    shaft.height = Math.max(1, Math.round(height * pixelRatio));
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }
  function launch(seed, station, depth, practiceMode) {
    if (!readyAtlas) {
      openPanel("loading", "MODEL ASSETS", "正在载入矿井模型", '<p class="dialog-intro">正在准备矿工与岩台。</p>');
      void loadAtlas().then(() => {
        if (panel === "loading") launch(seed, station, depth, practiceMode);
      }).catch(() => {
        if (panel === "loading") openPanel(
          "asset-error",
          "MODEL ASSETS",
          "模型载入失败",
          '<p class="dialog-intro">请将 assets 文件夹和 index.html 放在同一目录，再开始下潜。</p>' + actions(button("close", "返回大厅", true))
        );
      });
      return;
    }
    hidePanel();
    releaseInputs();
    audio.silence();
    audio.unlock();
    game = new ShaftGame(seed, station);
    baseDepth = depth;
    practice = practiceMode;
    trace = [{ depth: 0, x: 0 }];
    renderer.reset();
    lastHint = "";
    byId("live-signal").textContent = "";
    byId("lobby").hidden = true;
    byId("expedition").hidden = false;
    document.body.classList.add("in-game");
    byId("run-mark").textContent = (practice ? "单练井段 " : "井段 ") + number(station);
    byId("field-sector").textContent = "断层井 · " + number(station);
    window.scrollTo(0, 0);
    resize();
    cancelAnimationFrame(frame);
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function fresh() {
    const seed = progress.started ? Math.floor(Math.random() * 2147483646) + 2 : 1;
    progress.started = true;
    progress.stop = null;
    save();
    launch(seed, 1, 0, false);
  }
  function start() {
    const stop = progress.stop;
    if (!stop) {
      fresh();
      return;
    }
    const next = Math.imul(stop.seed, 1664525) + 1013904223 >>> 0;
    launch(next || 1, stop.station + 1, stop.depth, false);
  }
  function resume() {
    if (!game || game.status !== "paused") return;
    hidePanel();
    releaseInputs();
    audio.unlock();
    previous = performance.now();
    game.resume();
  }
  function handleEvent(event, g) {
    audio.play(event, g.combo);
    switch (event.type) {
      case "ready":
        setSignal("三连完成 · 贯穿就绪");
        break;
      case "burst":
        setSignal(g.route === "side" ? "侧壁贯穿" : "三层贯穿");
        break;
      case "break":
        if (g.combo >= 1) setSignal("手动连穿 × " + g.combo);
        break;
      case "record":
        setSignal("收到旧信号室的呼叫");
        break;
      case "net":
        setSignal("回收网接住了你 · 再试一次");
        break;
      case "hit":
        setSignal("护甲破损");
        break;
      case "shot":
        if (event.gateId) setSignal("闸扣已打开");
        break;
      case "miss":
        setSignal("穿空 · 等待白框锁定");
        break;
    }
  }
  function tick(now) {
    const g = game;
    if (!g) return;
    const dt = Math.min(0.12, Math.max(0, (now - previous) / 1e3));
    previous = now;
    if (g.status === "playing") {
      g.step(dt);
      if (Math.abs(g.depth - trace[trace.length - 1].depth) >= 5) trace.push({ depth: g.depth, x: g.x });
      if (trace.length > 900) trace = trace.filter((_, i) => i % 2 === 0);
    }
    const events = g.drainEvents();
    if (events.length) {
      renderer.effects(events);
      events.forEach((e) => handleEvent(e, g));
    }
    if (g.status !== "paused") {
      renderer.render(ctx, width, height, g, dt, { reducedMotion: progress.reducedMotion });
      byId("depth").textContent = number(Math.floor((practice ? 0 : baseDepth) + g.depth), 3);
      byId("floor-mark").textContent = "第 " + number(g.currentFloor?.id ?? g.floors.length) + " 层 / " + g.floors.length;
      byId("air").style.transform = "scaleX(" + g.air / 1.5 + ")";
      byId("armor").textContent = String(g.armor);
      const hint = g.hint;
      if (hint !== lastHint) {
        byId("hint").textContent = hint;
        lastHint = hint;
      }
      chargeBars.forEach((bar, i) => bar.classList.toggle("lit", i < g.charge));
      dashPad.classList.toggle("ready", g.charge === 3);
      if (now >= signalUntil && byId("live-signal").textContent) byId("live-signal").textContent = "";
      if (g.status === "won" || g.status === "lost") {
        releaseInputs();
        trace.push({ depth: g.depth, x: g.x });
        settle(g, baseDepth, practice);
        showResult();
        return;
      }
    }
    frame = requestAnimationFrame(tick);
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act],[data-pref]");
    if (!el) return;
    e.preventDefault();
    audio.unlock();
    if (el.dataset.pref && Object.hasOwnProperty.call(settings, el.dataset.pref)) {
      const key = el.dataset.pref;
      progress[key] = !progress[key];
      save();
      syncPreferences();
      el.setAttribute("aria-checked", String(progress[key]));
      return;
    }
    switch (el.dataset.act) {
      case "start":
        start();
        break;
      case "home":
        lobby();
        break;
      case "lobby":
        if (game?.status === "playing" || game?.status === "paused") pauseMenu();
        else lobby();
        break;
      case "guide":
        showGuide();
        break;
      case "settings":
        showSettings();
        break;
      case "archive":
        showArchive();
        break;
      case "sound":
        progress.sound = !progress.sound;
        save();
        syncPreferences();
        audio.unlock();
        break;
      case "pause":
        pauseMenu();
        break;
      case "resume":
        resume();
        break;
      case "close":
        closeCurrentPanel();
        break;
      case "retry":
        if (game) launch(game.seed, game.station, baseDepth, true);
        break;
      case "restart":
        if (game) launch(game.seed, game.station, baseDepth, practice);
        break;
      case "new":
        fresh();
        break;
      case "new-prompt":
        openPanel(
          "new-prompt",
          "NEW EXPEDITION",
          "从井口重新出发？",
          '<p class="dialog-intro">新远征将替换当前中继舱存档，保留已有成绩与证词。</p>' + actions(button("new", "新开一井", true), button("archive", "返回档案"))
        );
        break;
      case "listen": {
        const line = new SpeechSynthesisUtterance(testimony);
        line.lang = "zh-CN";
        line.rate = 0.88;
        speechSynthesis.cancel();
        speechSynthesis.speak(line);
        break;
      }
    }
  });
  dial.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeCurrentPanel();
  });
  dial.addEventListener("click", (e) => {
    if (e.target === dial) closeCurrentPanel();
  });
  document.addEventListener("keydown", (e) => {
    if (!game || !["playing", "paused"].includes(game.status)) return;
    if (e.code === "Escape" && !dial.open) {
      e.preventDefault();
      pauseMenu();
      return;
    }
    if (dial.open) return;
    const allowed = ["KeyA", "KeyD", "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space", "ShiftLeft", "ShiftRight", "KeyE"];
    if (!allowed.includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    audio.unlock();
    keys.add(e.code);
    updateInput();
    if (e.code === "Space" || e.code === "ArrowDown" || e.ctrlKey && (e.code === "ArrowRight" || e.code === "ArrowLeft") && game.target?.side) game.dash();
    if (e.code === "KeyE") game.shoot();
  });
  document.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    updateInput();
  });
  stage.addEventListener("pointerdown", (e) => {
    if (!game || game.status !== "playing" || e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target.closest("button");
    if (target && !target.dataset.play) return;
    e.preventDefault();
    audio.unlock();
    if (target?.dataset.play === "dash") {
      game.dash();
      return;
    }
    if (target?.dataset.play === "brake") {
      if (brakeHeld === null) {
        stage.setPointerCapture(e.pointerId);
        brakeHeld = e.pointerId;
        updateInput();
      }
      return;
    }
    if (!contact) {
      contact = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, since: performance.now() };
      stage.setPointerCapture(e.pointerId);
    }
  });
  stage.addEventListener("pointermove", (e) => {
    if (contact?.id !== e.pointerId) return;
    const dx = e.clientX - contact.x, dy = contact.y - e.clientY;
    if (!contact.moved && Math.hypot(dx, dy) < 8) return;
    contact.moved = true;
    const scale = Math.max(35, Math.abs(dx));
    touchX = dx / scale;
    updateInput();
  });
  function endPointer(e) {
    if (contact?.id === e.pointerId) {
      if (e.type === "pointerup" && !contact.moved && Math.hypot(e.clientX - contact.x, e.clientY - contact.y) < 8 && performance.now() - contact.since < 350) game?.shoot();
      touchX = 0;
      contact = null;
    }
    if (brakeHeld === e.pointerId) brakeHeld = null;
    updateInput();
  }
  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);
  stage.addEventListener("lostpointercapture", endPointer);
  dashPad.addEventListener("click", (e) => {
    if (e.detail === 0) game?.dash();
  });
  function backgroundPause() {
    if (game?.status === "playing") pauseMenu();
  }
  window.addEventListener("blur", backgroundPause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) backgroundPause();
  });
  new ResizeObserver(resize).observe(stage);
  syncPreferences();
  refreshLobby();
  void loadAtlas().catch(() => {
  });
})();
