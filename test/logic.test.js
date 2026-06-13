"use strict";

var assert = require("assert");
var Logic = require("../js/logic");

assert.strictEqual(Logic.LEVELS.length, 3, "game should ship with three cases");
assert.strictEqual(Logic.ACTIONS_PER_DAY, 4);

var state = Logic.startLevel(0);
assert.strictEqual(state.phase, "investigating");
assert.strictEqual(state.unlocked.clocktower, true);
assert.strictEqual(state.unlocked.harbor, false);
assert.strictEqual(Logic.currentCase(state).culprit, "Mara Vale");

state = Logic.inspectClue(state, 0);
assert.strictEqual(state.clues.gear, true);
assert.strictEqual(state.actions, 3);
assert.ok(state.insight > 0);

state = Logic.interviewSuspect(state, 0);
assert.strictEqual(state.interviews["Mara Vale"], true);
assert.strictEqual(state.selectedSuspect, 0);
assert.ok(state.message.indexOf("east stair") !== -1);

state = Logic.inspectClue(state, 1);
state = Logic.connectEvidence(state);
assert.strictEqual(state.links, 1);
assert.ok(state.insight >= 9);

var wrong = Logic.accuse(state, 1);
assert.strictEqual(wrong.phase, "investigating");
assert.ok(wrong.pressure > state.pressure);

var solved = Logic.accuse(state, 0);
assert.strictEqual(solved.phase, "solved");
assert.ok(solved.best.clocktower > 0);
assert.strictEqual(solved.unlocked.harbor, true);

var next = Logic.nextLevel(solved);
assert.strictEqual(next.caseIndex, 1);
assert.strictEqual(next.phase, "investigating");

var day = Logic.endDay(Logic.startLevel(0));
assert.strictEqual(day.day, 2);
assert.strictEqual(day.actions, Logic.ACTIONS_PER_DAY);

var sanitized = Logic.sanitizeState({
  caseIndex: 99,
  phase: "bad",
  day: "3",
  actions: "2",
  insight: "12",
  pressure: "4",
  selectedSuspect: "9",
  clues: { lens: true, chart: true },
  interviews: { "Sel Venn": true },
  best: { clocktower: 120, harbor: -1, observatory: "900" },
  message: "remote"
});
assert.strictEqual(sanitized.caseIndex, 2);
assert.strictEqual(sanitized.phase, "investigating");
assert.strictEqual(sanitized.day, 3);
assert.strictEqual(sanitized.actions, 2);
assert.strictEqual(sanitized.selectedSuspect, 2);
assert.strictEqual(Logic.countTrue(sanitized.clues), 2);
assert.deepStrictEqual(sanitized.best, { clocktower: 120, harbor: 0, observatory: 900 });

console.log("logic tests passed");
