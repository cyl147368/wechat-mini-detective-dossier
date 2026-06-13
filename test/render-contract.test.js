"use strict";

var assert = require("assert");
var Logic = require("../js/logic");
var Game = require("../game.js");

var fillCalls = [];
var textCalls = [];
var strokeCalls = 0;

function noop() {}

function makeContext() {
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    textAlign: "left",
    textBaseline: "middle",
    font: "",
    createLinearGradient: function () {
      return { addColorStop: noop };
    },
    measureText: function (value) {
      return { width: String(value).length * 8 };
    },
    fillRect: function (x, y, w, h) {
      fillCalls.push({ type: "rect", color: this.fillStyle, x: x, y: y, w: w, h: h });
    },
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    closePath: noop,
    rect: noop,
    fill: function () {
      fillCalls.push({ type: "path", color: this.fillStyle });
    },
    stroke: function () {
      strokeCalls += 1;
    },
    fillText: function (value, x, y) {
      textCalls.push({ value: String(value), color: this.fillStyle, x: x, y: y });
    },
    setTransform: noop,
    scale: noop
  };
}

function hasText(value) {
  return textCalls.some(function (call) {
    return call.value === value;
  });
}

function hasTextPrefix(prefix) {
  return textCalls.some(function (call) {
    return call.value.indexOf(prefix) === 0;
  });
}

function hasColor(color) {
  return fillCalls.some(function (call) {
    return call.color === color;
  });
}

var layout = Game.computeLayout(390, 720);
var clueRect = Game.tileRect(layout, "clue", 0);
var suspectRect = Game.tileRect(layout, "suspect", 0);
assert.deepStrictEqual(Game.targetFromPoint(layout, clueRect.x + 3, clueRect.y + 3), { kind: "clue", index: 0 });
assert.deepStrictEqual(Game.targetFromPoint(layout, suspectRect.x + 3, suspectRect.y + 3), { kind: "suspect", index: 0 });
assert.strictEqual(Game.targetFromPoint(layout, 2, 2), null);

var state = Logic.startLevel(0);
Game.render(makeContext(), state, layout);
assert.ok(fillCalls.length > 12, "render should draw filled surfaces");
assert.ok(strokeCalls > 7, "render should draw framed game surfaces");
assert.ok(textCalls.length >= 22, "render should draw HUD, evidence, suspects and controls");
assert.ok(hasText("Detective Dossier"));
assert.ok(hasText("Clocktower Case"));
assert.ok(hasText("Brass Gear"));
assert.ok(hasText("Mara Vale"));
assert.ok(hasText("Evidence"));
assert.ok(hasText("Suspects"));
assert.ok(hasText("Link"));
assert.ok(hasText("Accuse"));
assert.ok(hasTextPrefix("Day "));

fillCalls = [];
textCalls = [];
strokeCalls = 0;
state = Logic.applySolution(state);
Game.render(makeContext(), state, layout);
assert.ok(hasText("Case closed"));
assert.ok(hasColor("#FACC15"), "solved state should highlight commands");

console.log("render contract tests passed");
