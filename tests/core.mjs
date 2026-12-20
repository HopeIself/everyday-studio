import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { addRating } from "../english/web/recall.js";
import {
  DEFAULT_BASE,
  normalizeBase,
  modelEndpoint,
  matchesModelEndpoint,
} from "../papers/web/routing.mjs";
import lessons from "../parallel/web/lessons.js";
import topics from "../parallel/web/training.js";
import guides from "../quiet/web/guides.js";
import { newGame, solutions } from "../relax/web/games.mjs";

test("course data passes schema checks", () => {
  const { validateCourse } = createRequire(import.meta.url)("../practice/web/core.js");
  const window = {};
  runInNewContext(readFileSync(new URL("../practice/web/catalog.js", import.meta.url), "utf8"), {
    window,
  });
  assert.equal(window.COURSES.length, 6);
  window.COURSES.forEach(validateCourse);
});
test("no default model, only explicit HTTPS endpoints", () => {
  assert.equal(DEFAULT_BASE, "");
  for (const v of ["", "http://example.org", "https://example.org/?x", "https://example.org/models"])
    assert.throws(() => normalizeBase(v));
  const base = "https://example.org/v1";
  const url = modelEndpoint(base, "models");
  assert.ok(matchesModelEndpoint(url, base));
  assert.ok(!matchesModelEndpoint(url, "https://other.example.org/v1"));
});
test("repeat ratings on one day yield a single entry", () => {
  const day = "2030-01-12";
  let card = addRating(null, day, 1, 1000);
  card = addRating(card, day, 3, 2000);
  assert.equal(card.history.length, 1);
  assert.ok(card.due > day);
});
test("lesson and quiz references resolve", () => {
  for (const topic of topics) {
    assert.ok(topic.lessons.every((n) => lessons.some((l) => l.id === n)));
    for (const q of topic.items) {
      if (q.options) assert.ok(q.options[q.answer] && q.reasons[q.answer]);
      else assert.ok(q.parts.length);
    }
  }
});
test("cues are ordered and end before the timer", () => {
  for (const guide of guides) {
    let previous = -1;
    for (const [t] of guide.cues) {
      assert.ok(t > previous && t < guide.minutes * 60);
      previous = t;
    }
  }
});
test("sudoku has one solution", () => {
  assert.equal(solutions(newGame("sudoku").clues), 1);
});
