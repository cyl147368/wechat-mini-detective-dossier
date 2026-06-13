"use strict";

var assert = require("assert");
var Logic = require("../js/logic");

function solveCase(caseIndex, best) {
  var state = Logic.startLevel(caseIndex, best);
  state = Logic.applySolution(state);
  assert.strictEqual(state.phase, "solved", "case " + caseIndex + " should be solvable");
  assert.ok(state.score > 0);
  assert.ok(state.insight >= Logic.currentCase(state).requiredInsight);
  return state;
}

var first = solveCase(0);
assert.strictEqual(first.unlocked.harbor, true);

var second = solveCase(1, first.best);
assert.strictEqual(second.unlocked.observatory, true);

var third = solveCase(2, second.best);
assert.strictEqual(third.phase, "solved");
assert.ok(third.best.observatory > 0);

var reset = Logic.resetLevel(third);
assert.strictEqual(reset.caseIndex, 2);
assert.strictEqual(reset.phase, "investigating");
assert.strictEqual(reset.best.observatory, third.best.observatory);

var locked = Logic.startLevel(2);
assert.strictEqual(locked.caseIndex, 0, "locked cases should fall back to the first case");

console.log("simulation tests passed");
