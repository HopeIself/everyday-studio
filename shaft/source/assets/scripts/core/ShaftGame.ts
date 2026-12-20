export type GateKind = 'crystal' | 'seam' | 'vein' | 'latch' | 'rock';
export type GameStatus = 'playing' | 'paused' | 'won' | 'lost';
export type GameRoute = 'center' | 'side';

export interface Gate {
    id: number;
    floorId: number;
    kind: GateKind;
    x: number;
    y: number;
    depth: number;
    radius: number;
    side: boolean;
    cleared: boolean;
    group: number;
    layer: number;
}

export interface FloorSpan {
    left: number;
    right: number;
    kind: 'rock' | 'gap' | 'gate';
    gateId: number;
}

export interface Floor {
    id: number;
    depth: number;
    thickness: number;
    spans: FloorSpan[];
}

export interface GameEvent {
    type: 'break' | 'burst' | 'shot' | 'miss' | 'hit' | 'net' | 'station' | 'record' | 'ready';
    x: number;
    y: number;
    depth: number;
    gateId: number;
}

const STEP = 1 / 120;
const FALL_LIMIT = 18;
const GRAVITY = 38;
const MOVE_SPEED = 1.92;
const FOOT_RADIUS = 0.04;
const BODY_HEIGHT = 4.3;
const DASH_REACH = 10;
const AIR_CAPACITY = 1.5;
const CHAIN_WINDOW = 2.5;
const BOTTOM = 680;
const EPS = 0.000001;

type Slot = [kind: 'gap' | GateKind, x: number, radius: number, group?: number, layer?: number];

function makeShaft(seed: number, station: number): { floors: Floor[]; gates: Gate[] } {
    const floors: Floor[] = [];
    const gates: Gate[] = [];
    const mirror = station % 2 === 0 ? -1 : 1;
    const shift = seed === 1 ? 0 : ((((seed ^ (seed >>> 8)) >>> 0) % 7) - 3) * 0.017;
    let group = 0;

    function add(depth: number, slots: Slot[]) {
        const id = floors.length + 1;
        const spans: FloorSpan[] = [];
        const sorted = slots.map(([kind, center, radius, groupId, layer]) => ({
            kind, x: center * mirror + (depth < 100 && station === 1 ? 0 : shift),
            radius, groupId: groupId || 0, layer: layer || 0
        })).sort((a, b) => a.x - b.x);
        let left = -1;
        for (const slot of sorted) {
            const from = Math.max(-1, slot.x - slot.radius);
            const to = Math.min(1, slot.x + slot.radius);
            if (left < from) spans.push({left, right: from, kind: 'rock', gateId: 0});
            let gateId = 0;
            if (slot.kind !== 'gap') {
                gateId = gates.length + 1;
                gates.push({id: gateId, floorId: id, kind: slot.kind, x: (from + to) / 2,
                    y: 0, depth, radius: (to - from) / 2, side: slot.kind === 'seam' ||
                    (slot.kind === 'vein' && Math.abs(slot.x) > 0.35), cleared: false,
                    group: slot.groupId, layer: slot.layer});
            }
            spans.push({left: from, right: to, kind: gateId ? 'gate' : 'gap', gateId});
            left = to;
        }
        if (left < 1) spans.push({left, right: 1, kind: 'rock', gateId: 0});
        floors.push({id, depth, thickness: 2.0, spans});
    }

    function room(depth: number, kind: GateKind, x: number, gap: number) {
        add(depth, [[kind, x, kind === 'seam' ? 0.17 : 0.225], ['gap', gap, 0.17]]);
    }

    function fork(depth: number, side: number) {
        const centerGroup = ++group;
        const wallGroup = ++group;
        for (let layer = 0; layer < 3; layer++) {
            add(depth + layer * 12, [
                ['vein', -side * 0.035, 0.18, centerGroup, layer],
                ['vein', side * (0.52 + layer * 0.12), 0.175, wallGroup, layer],
                ['gap', -side * (0.64 + 0.045 * layer), 0.17]
            ]);
        }
    }

    room(4, 'crystal', 0, 0.71);
    room(23, 'seam', -0.66, 0.53);
    room(43, 'crystal', 0, -0.75);
    fork(66, 1);
    room(116, 'latch', 0.67, -0.57);
    room(146, 'crystal', 0.06, 0.7);
    room(168, 'seam', -0.65, 0.45);
    room(190, 'crystal', -0.08, -0.72);
    fork(219, -1);
    room(271, 'latch', -0.61, 0.52);
    room(303, 'crystal', -0.23, 0.65);
    room(329, 'seam', 0.66, -0.53);
    room(351, 'crystal', 0.07, -0.74);
    fork(379, 1);
    room(432, 'latch', 0.6, -0.65);
    room(464, 'seam', -0.72, 0.42);
    room(489, 'crystal', -0.08, 0.69);
    room(513, 'seam', 0.64, -0.65);
    room(542, 'latch', 0.19, -0.72);
    room(568, 'crystal', -0.13, 0.72);
    room(590, 'seam', -0.69, 0.6);
    room(612, 'crystal', 0.11, -0.71);
    fork(635, -1);
    add(BOTTOM, []);
    return {floors, gates};
}

export class ShaftGame {
    readonly totalDepth = BOTTOM;
    readonly seed: number;
    readonly station: number;
    status: GameStatus = 'playing';
    x = 0;
    readonly y = 0;
    depth = 0;
    elapsed = 0;
    armor = 1;
    air = AIR_CAPACITY;
    charge = 0;
    combo = 0;
    maxCombo = 0;
    comboTime = 0;
    testimony = false;
    route: GameRoute | null = null;
    grounded = false;
    velocityX = 0;
    fallSpeed = 6;
    gates: Gate[];
    floors: Floor[];
    private moveX = 0;
    private airHeld = false;
    private cooldown = 0;
    private impactCooldown = 0;
    private accumulator = 0;
    private events: GameEvent[] = [];
    private chamber = 0;
    private burst: {pieces: Gate[]; startDepth: number; startX: number} | null = null;

    constructor(seed = 1, station = 1) {
        this.seed = Number.isFinite(seed) ? seed >>> 0 : 1;
        this.station = Number.isFinite(station) ? Math.max(1, Math.floor(station)) : 1;
        const layout = makeShaft(this.seed, this.station);
        this.floors = layout.floors;
        this.gates = layout.gates;
    }

    get currentFloor(): Floor | null {
        return this.floors.find(floor => floor.depth >= this.depth - EPS) || null;
    }

    get bursting(): boolean { return this.burst !== null; }

    get braking(): boolean {
        return this.airHeld && !this.grounded && !this.burst && this.air > 0 && this.status === 'playing';
    }

    get target(): Gate | null {
        if (this.burst) return null;
        const gate = this.gateBelow(DASH_REACH);
        if (!gate || gate.kind === 'latch' || gate.kind === 'rock') return null;
        if (gate.kind === 'vein' && (this.charge !== 3 || gate.layer > 0 || !this.burstPath(gate))) return null;
        return gate;
    }

    get shotTarget(): Gate | null {
        const gate = this.gateBelow(30);
        return !this.burst && gate?.kind === 'latch' ? gate : null;
    }

    get hint(): string {
        if (this.status === 'won') return '中继舱已抵达';
        if (this.status === 'lost') return '护甲耗尽 · 信号中断';
        const floor = this.currentFloor;
        if (!floor || floor.id === this.floors.length) return '中继舱就在脚下';
        if (this.burst) return '矿脉贯穿中';
        if (this.station === 1 && floor.id <= 3) {
            if (floor.id === 1) return '按「穿」击碎脚下晶层';
            if (floor.id === 2) return '向左移动，对准侧壁晶缝后按「穿」';
            return '回到中央晶面，再穿一层';
        }
        if (this.shotTarget) return '轻点操纵区，射开脚下闸扣';
        const target = this.target;
        if (target?.kind === 'vein') return target.side ? '按「穿」进入侧井，回收证词' : '按「穿」贯穿三层金脉';
        if (target) return '晶层已对准，按「穿」下到下一层';
        if (this.charge === 3) return '对准中央或侧井的三层金脉，按「穿」';
        if (this.grounded) return '左右走到洞口下落，也可击碎晶面';
        return '左右调整落点，按住气囊可缓降';
    }

    private gateBelow(reach: number): Gate | null {
        const floor = this.currentFloor;
        if (!floor || floor.depth - this.depth > reach || this.status !== 'playing') return null;
        const span = this.fitting(floor, this.x);
        if (!span?.gateId) return null;
        const gate = this.gates[span.gateId - 1];
        return gate && !gate.cleared ? gate : null;
    }

    private fitting(floor: Floor, x: number): FloorSpan | undefined {
        return floor.spans.find(s => x >= s.left + FOOT_RADIUS - EPS && x <= s.right - FOOT_RADIUS + EPS);
    }

    private open(span: FloorSpan | undefined): boolean {
        return !!span && (span.kind === 'gap' || (span.kind === 'gate' && this.gates[span.gateId - 1].cleared));
    }

    setMove(x: number, _y = 0): void {
        if (this.status === 'playing') this.moveX = Number.isFinite(x) ? Math.min(1, Math.max(-1, x)) : 0;
    }

    setBrake(held: boolean): void { this.airHeld = this.status === 'playing' && held; }

    step(seconds: number): void {
        if (this.status !== 'playing' || !Number.isFinite(seconds) || seconds <= 0) return;
        this.accumulator += seconds;
        while (this.accumulator + 1e-10 >= STEP && this.status === 'playing') {
            this.accumulator -= STEP;
            this.tick();
        }
    }

    dash(): void {
        if (this.status !== 'playing' || this.burst || this.cooldown > 0) return;
        this.cooldown = 0.18;
        const gate = this.target;
        if (!gate) {
            const floor = this.currentFloor;
            if (floor && floor.depth - this.depth <= DASH_REACH &&
                !this.open(this.fitting(floor, this.x)) && floor.depth < BOTTOM) {
                this.descend(floor.depth);
                if (this.impactCooldown <= 0) {
                    this.impactCooldown = 0.42;
                    this.breakChain();
                    this.emit('hit');
                    if (this.armor === 0) this.status = 'lost';
                    else this.armor = 0;
                }
            } else {
                this.emit('miss');
                this.fallSpeed = FALL_LIMIT;
                this.descend(Math.min(BOTTOM, this.depth + 2.5));
            }
            return;
        }
        if (gate.kind === 'vein') {
            const pieces = this.burstPath(gate)!;
            this.burst = {pieces, startDepth: this.depth, startX: this.x};
            this.route = gate.side ? 'side' : 'center';
            this.charge = 0;
            this.breakChain();
            this.grounded = false;
            this.emit('burst', gate);
            for (const piece of pieces) {
                piece.cleared = true;
                this.emit('break', piece);
            }
            return;
        }
        gate.cleared = true;
        this.emit('break', gate);
        this.descend(gate.depth + 0.03);
        this.fallSpeed = FALL_LIMIT;
        this.grounded = false;
        ++this.combo;
        this.maxCombo = Math.max(this.combo, this.maxCombo);
        this.comboTime = CHAIN_WINDOW;
        if (this.charge < 3 && ++this.charge === 3) this.emit('ready', gate);
    }

    shoot(): void {
        if (this.status !== 'playing' || this.burst) return;
        const latch = this.shotTarget;
        if (latch) { latch.cleared = true; this.grounded = false; }
        this.emit('shot', latch);
    }

    pause(): void {
        if (this.status !== 'playing') return;
        this.setMove(0);
        this.setBrake(false);
        this.status = 'paused';
    }

    resume(): void { if (this.status === 'paused') this.status = 'playing'; }

    restart(): void {
        this.status = 'playing';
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

    drainEvents(): GameEvent[] {
        const pending = this.events;
        this.events = [];
        return pending;
    }

    private tick(): void {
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
        // During passage, side walls remain solid until the whole body clears the slab.
        for (const floor of this.floors) {
            if (floor.depth >= this.depth - EPS) break;
            if (floor.depth + floor.thickness <= this.depth - BODY_HEIGHT) continue;
            const passage = this.fitting(floor, oldX);
            if (this.open(passage)) nextX = Math.max(passage!.left + FOOT_RADIUS,
                Math.min(passage!.right - FOOT_RADIUS, nextX));
        }
        this.x = nextX;
        this.velocityX = (nextX - oldX) / STEP;
        const braking = this.braking;
        if (braking) this.air = Math.max(0, this.air - STEP);
        const cap = braking ? FALL_LIMIT * 0.5 : FALL_LIMIT;
        this.fallSpeed = Math.min(cap, this.fallSpeed + GRAVITY * STEP);
        this.descend(Math.min(BOTTOM, this.depth + this.fallSpeed * STEP));
    }

    private descend(end: number): void {
        this.grounded = false;
        for (const floor of this.floors) {
            if (floor.depth < this.depth - EPS) continue;
            if (floor.depth > end + EPS) break;
            if (floor.depth === BOTTOM) {
                this.depth = BOTTOM;
                this.fallSpeed = 0;
                this.grounded = true;
                this.status = 'won';
                this.emit('station');
                return;
            }
            if (!this.open(this.fitting(floor, this.x))) {
                this.depth = floor.depth;
                this.fallSpeed = 0;
                this.grounded = true;
                return;
            }
            const chamber = Math.floor((floor.id - 1) / 6);
            if (chamber > this.chamber) { this.chamber = chamber; this.air = AIR_CAPACITY; }
        }
        this.depth = end;
    }

    private burstPath(gate: Gate): Gate[] | null {
        const pieces = this.gates.filter(piece => piece.group === gate.group);
        if (pieces.length !== 3) return null;
        for (let i = 0; i < pieces.length; i++) {
            const piece = pieces[i];
            if (piece.cleared || piece.floorId !== gate.floorId + i || piece.layer !== i) return null;
            const floor = this.floors[piece.floorId - 1];
            const opening = this.fitting(floor, piece.x);
            if (opening?.gateId !== piece.id) return null;
            // While the torso still intersects this slab, the sloped path must
            // remain inside its opening and outside the solid side walls.
            const next = pieces[i + 1];
            if (!next) continue;
            const t = (BODY_HEIGHT + floor.thickness) / (next.depth - piece.depth);
            if (t >= 1 || this.fitting(floor, piece.x + (next.x - piece.x) * t)?.gateId !== piece.id) return null;
        }
        return pieces;
    }

    private advanceBurst(): void {
        const burst = this.burst!;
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
            px = piece.x; pz = piece.depth;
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
                this.emit('record', last);
            }
        }
    }

    private breakChain(): void {
        this.combo = this.comboTime = 0;
        if (this.charge < 3) this.charge = 0;
    }

    private emit(type: GameEvent['type'], gate?: Gate | null): void {
        this.events.push({ type, gateId: gate?.id ?? 0,
            x: gate?.x ?? this.x, y: 0, depth: gate?.depth ?? this.depth });
    }
}
