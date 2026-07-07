/*
 * constants.test.js — pure unit tests over the app's domain constants
 * (no backend). Covers the dice-tier function and the "6 themes × 5
 * palettes" / stat-model shape that the UI is built from.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  diceForLevel, PALETTES, THEMES, STAT_GROUPS, SECONDARY_KEYS, DERIVED_FIELDS, MAX_STAT_LEVEL,
} from "../frontend-react/src/state/constants.js";

test("Per-stat dice tier (d4–d12) by level", () => {
  assert.equal(diceForLevel(1), "d4");
  assert.equal(diceForLevel(2), "d4");
  assert.equal(diceForLevel(3), "d6");
  assert.equal(diceForLevel(5), "d6");
  assert.equal(diceForLevel(6), "d8");
  assert.equal(diceForLevel(9), "d8");
  assert.equal(diceForLevel(10), "d10");
  assert.equal(diceForLevel(12), "d10");
  assert.equal(diceForLevel(13), "d12");
  assert.equal(diceForLevel(15), "d12");
});

test("6 visual themes exist", () => {
  assert.equal(Object.keys(THEMES).length, 6);
  assert.ok(THEMES.notebook);
});

test("5 accent palettes exist, each with --accent + --accent-2", () => {
  const keys = Object.keys(PALETTES);
  assert.equal(keys.length, 5);
  for (const k of keys) {
    assert.ok(PALETTES[k]["--accent"], `${k} has --accent`);
    assert.ok(PALETTES[k]["--accent-2"], `${k} has --accent-2`);
  }
});

test("Stat model: 4 primaries, each the mean of 3 secondaries (12 total)", () => {
  assert.equal(STAT_GROUPS.length, 4);
  for (const g of STAT_GROUPS) assert.equal(g.secondaries.length, 3);
  assert.equal(SECONDARY_KEYS.length, 12);
});

test("8 read-only derived fields listed; stat cap is 15", () => {
  assert.equal(DERIVED_FIELDS.length, 8);
  assert.equal(MAX_STAT_LEVEL, 15);
});
