import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaftGame } from '../assets/scripts/core/ShaftGame.ts';

const FRAME = 1 / 60;
const center = span => (span.left + span.right) / 2;

function moveToward(game, x) {
    const difference = x - game.x;
    game.setMove(Math.abs(difference) < 0.018 ? 0 : Math.sign(difference));
}

function until(game, condition, action, seconds = 8) {
    for (let i = 0; i < seconds / FRAME; i++) {
        if (condition()) return;
        action?.();
        game.step(FRAME);
    }
    assert.ok(condition(), 'timed out at ' + JSON.stringify({depth: game.depth, x: game.x, floor: game.currentFloor?.id, hint: game.hint}));
}

function hitGate(game, gate) {
    until(game, () => game.target?.id === gate.id, () => moveToward(game, gate.x));
    game.setMove(0);
    game.dash();
    assert.ok(gate.cleared);
}

function prime(game) {
    for (const gate of game.gates.slice(0, 3)) hitGate(game, gate);
    assert.equal(game.charge, 3);
}

function gapsToStation(game) {
    until(game, () => game.status !== 'playing', () => {
        const gap = game.currentFloor?.spans.find(s => s.kind === 'gap');
        if (gap) moveToward(game, center(gap)); else game.setMove(0);
    }, 130);
    assert.equal(game.status, 'won');
}

test('start above a modelled floor, land quickly, stand indefinitely, walk off a real edge', () => {
    const game = new ShaftGame();
    assert.equal(game.target?.kind, 'crystal');
    game.step(0.6);
    const first = game.currentFloor;
    assert.equal(first.id, 1);
    assert.equal(game.depth, first.depth);
    assert.equal(game.grounded, true);
    game.step(8);
    assert.equal(game.depth, first.depth);
    game.setMove(0, 1);
    game.step(0.25);
    assert.equal(game.y, 0);
    assert.equal(game.x, 0);
    game.setMove(1);
    game.step(0.15);
    assert.ok(game.x > 0.26 && game.grounded);
    const gap = first.spans.find(s => s.kind === 'gap');
    until(game, () => game.depth > first.depth + 0.05, () => moveToward(game, center(gap)));
    assert.ok(game.x - 0.04 >= gap.left);
    assert.equal(game.grounded, false);
    assert.equal(game.armor, 1);
    game.setMove(0);
    game.step(5);
    assert.ok(game.grounded && game.depth > first.depth);
});

test('identical generated physical and rendering intervals cover each floor, including free routes', () => {
    for (let station = 1; station <= 12; station++) {
        const game = new ShaftGame(7078 * station, station);
        for (const floor of game.floors) {
            let edge = -1;
            for (const span of floor.spans) {
                assert.equal(span.left, edge);
                assert.ok(span.right > span.left);
                edge = span.right;
                if (span.kind === 'gate') {
                    const gate = game.gates[span.gateId - 1];
                    assert.equal(gate.floorId, floor.id);
                    assert.equal(gate.depth, floor.depth);
                    assert.equal(gate.x, center(span));
                }
            }
            assert.equal(edge, 1);
            if (floor.depth !== game.totalDepth) {
                assert.ok(floor.spans.some(s => s.kind === 'gap' && s.right - s.left > 0.19));
            }
        }
    }
});

test('break the first floor, cross to the next seam and hit the third layer within the chain window', () => {
    const game = new ShaftGame();
    prime(game);
    assert.equal(game.maxCombo, 3);
    assert.equal(game.currentFloor.id, 4);
    assert.equal(game.drainEvents().filter(e => e.type === 'ready').length, 1);
});

test('aligned bursts descend across three distinct slabs, with testimony only on the side branch', () => {
    for (const side of [false, true]) {
        const game = new ShaftGame();
        prime(game);
        const floor = game.currentFloor;
        const entry = game.gates.find(g => g.floorId === floor.id && g.side === side);
        hitGate(game, entry);
        assert.equal(game.bursting, true);
        game.step(0.1);
        assert.ok(game.depth < game.floors[floor.id + 1].depth);
        until(game, () => !game.bursting);
        assert.equal(game.route, side ? 'side' : 'center');
        assert.equal(game.testimony, side);
        assert.equal(game.charge, 0);
        assert.deepEqual(game.gates.filter(g => g.kind === 'vein' && g.cleared).map(g => g.group),
            [entry.group, entry.group, entry.group]);
        const last = game.gates.find(g => g.group === entry.group && g.layer === 2);
        assert.ok(game.depth > last.depth);
        assert.equal(game.x, last.x);
    }
});

test('solid ground stops even a forceful dive, a second impact consumes the run', () => {
    const game = new ShaftGame();
    game.step(1);
    game.setMove(1);
    game.step(0.2);
    game.setMove(0);
    assert.ok(game.grounded && !game.target);
    game.dash();
    assert.equal(game.armor, 0);
    assert.equal(game.depth, 4);
    game.step(1);
    assert.ok(game.grounded);
    game.dash();
    assert.equal(game.status, 'lost');
    assert.equal(game.depth, 4);
    assert.equal(game.drainEvents().filter(e => e.type === 'hit').length, 2);
    game.restart();
    assert.equal(game.depth, 0);
    assert.equal(game.armor, 1);
    assert.equal(game.status, 'playing');
    assert.ok(game.gates.every(g => !g.cleared));
});

test('while falling through a shattered opening the body cannot phase sideways through the slab', () => {
    const game = new ShaftGame();
    game.dash();
    const first = game.floors[0];
    const hole = first.spans.find(s => s.gateId === 1);
    game.setMove(1);
    game.step(0.29);
    assert.ok(game.depth > first.depth && game.depth < first.depth + 6.3);
    assert.ok(game.x <= hole.right - 0.04 + 1e-6);
    game.step(0.25);
    assert.ok(game.x > hole.right);
});

test('all stages can be traversed through natural openings without charge, damage or shots', () => {
    for (const [seed, station] of [[1, 1], [18, 2], [11, 3], [37, 4]]) {
        const game = new ShaftGame(seed, station);
        gapsToStation(game);
        assert.equal(game.armor, 1);
        assert.equal(game.charge, 0);
        assert.equal(game.depth, 680);
        assert.ok(game.gates.every(g => !g.cleared));
        assert.equal(game.drainEvents().filter(e => e.type === 'station').length, 1);
        game.step(1);
        assert.deepEqual(game.drainEvents(), []);
    }
});

test('a visible hatch can be opened with echo and never through a solid intervening floor', () => {
    const game = new ShaftGame();
    prime(game);
    const entry = game.gates.find(g => g.kind === 'vein' && g.side);
    hitGate(game, entry);
    until(game, () => !game.bursting);
    const latch = game.gates.find(g => g.kind === 'latch');
    until(game, () => game.shotTarget?.id === latch.id, () => moveToward(game, latch.x));
    game.setMove(0);
    game.shoot();
    assert.ok(latch.cleared);
    assert.equal(game.shotTarget, null);
    const untouched = new ShaftGame();
    untouched.step(15);
    untouched.shoot();
    assert.equal(untouched.gates.find(g => g.kind === 'latch').cleared, false);
});

test('brake affects falling speed, pause freezes active time, lost chains expire in real play time', () => {
    const a = new ShaftGame(), b = new ShaftGame();
    a.dash(); b.dash();
    a.setBrake(true);
    a.step(0.5); b.step(0.5);
    assert.ok(Math.abs((a.depth - 4.03) * 2 - (b.depth - 4.03)) < 0.01);
    const depth = a.depth, remaining = a.air, t = a.elapsed;
    a.pause(); a.step(120);
    assert.equal(a.depth, depth);
    assert.equal(a.air, remaining);
    assert.equal(a.elapsed, t);
    a.resume(); a.step(2.1);
    assert.equal(a.charge, 0);
    assert.equal(a.grounded, true);
    a.setBrake(true); a.step(2);
    assert.equal(a.air, remaining);
});

test('fixed ticks produce identical positioning through the normal movement API', () => {
    const a = new ShaftGame(), b = new ShaftGame();
    for (const game of [a,b]) { game.dash(); game.setMove(-1, 1); }
    a.step(0.9);
    for (let i = 0; i < 54; i++) b.step(1 / 60);
    for (const key of ['x','depth','y','grounded','elapsed','fallSpeed','charge']) {
        assert.equal(a[key], b[key]);
    }
});
