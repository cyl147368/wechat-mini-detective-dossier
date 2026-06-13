"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var root = path.resolve(__dirname, "..");
var outputRoot = path.resolve(root, "..");
var releaseDir = path.join(outputRoot, "wechat-mini-detective-dossier-release");
var releaseZip = path.join(outputRoot, "wechat-mini-detective-dossier-release.zip");
var fullZip = path.join(outputRoot, "wechat-mini-detective-dossier.zip");
var expectedFiles = [
  "app.json",
  "cloudfunctions/playerState/index.js",
  "cloudfunctions/playerState/package.json",
  "game.js",
  "game.json",
  "js/cloud-config.js",
  "js/cloud-state.js",
  "js/logic.js",
  "js/session-ui.js",
  "pages/index/index.js",
  "pages/index/index.json",
  "pages/index/index.wxml",
  "pages/index/index.wxss",
  "project.config.json"
];

function walk(dir, base, files) {
  fs.readdirSync(dir).forEach(function (name) {
    var full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, base, files);
    else files.push(path.relative(base, full).replace(/\\/g, "/"));
  });
}

assert.ok(fs.existsSync(releaseDir), "release directory missing");
assert.ok(fs.existsSync(releaseZip), "release zip missing");
assert.ok(fs.existsSync(fullZip), "full zip missing");

var files = [];
walk(releaseDir, releaseDir, files);
assert.deepStrictEqual(files.sort(), expectedFiles.slice().sort(), "release should contain only runtime files");

var project = JSON.parse(fs.readFileSync(path.join(releaseDir, "project.config.json"), "utf8"));
var app = JSON.parse(fs.readFileSync(path.join(releaseDir, "app.json"), "utf8"));
var game = JSON.parse(fs.readFileSync(path.join(releaseDir, "game.json"), "utf8"));
assert.strictEqual(project.compileType, "game");
assert.strictEqual(project.appid, "touristappid");
assert.strictEqual(project.cloudfunctionRoot, "cloudfunctions/");
assert.strictEqual(project.setting.packNpmManually, false);
assert.deepStrictEqual(app.pages, ["pages/index/index"]);
assert.strictEqual(app.window.navigationBarTitleText, "Detective Dossier");
assert.strictEqual(app.deviceOrientation, "portrait");
assert.strictEqual(app.showStatusBar, false);
assert.strictEqual(game.deviceOrientation, "portrait");

var gameSource = fs.readFileSync(path.join(releaseDir, "game.js"), "utf8");
var logicSource = fs.readFileSync(path.join(releaseDir, "js", "logic.js"), "utf8");
var cloudSource = fs.readFileSync(path.join(releaseDir, "js", "cloud-state.js"), "utf8");
var functionSource = fs.readFileSync(path.join(releaseDir, "cloudfunctions", "playerState", "index.js"), "utf8");
assert.ok(gameSource.indexOf("Detective Dossier") !== -1, "release should contain game identity");
assert.ok(gameSource.indexOf("CloudState") !== -1, "release should wire cloud state sync");
assert.ok(gameSource.indexOf("SessionUI") !== -1, "release should expose login/offline status UI");
assert.ok(logicSource.indexOf("inspectClue") !== -1, "release should contain evidence logic");
assert.ok(logicSource.indexOf("interviewSuspect") !== -1, "release should contain suspect interview logic");
assert.ok(cloudSource.indexOf("wxApi.login") !== -1, "cloud state should use WeChat login");
assert.ok(cloudSource.indexOf("env: envId") !== -1, "cloud state should initialize the configured env");
assert.ok(cloudSource.indexOf("getUserProfile") !== -1, "cloud state should request user profile from a tap");
assert.ok(cloudSource.indexOf("callFunction") !== -1, "cloud state should call the cloud function");
assert.ok(functionSource.indexOf("OPENID") !== -1, "cloud function should use WeChat OPENID");
assert.ok(functionSource.indexOf("loginCodeDigest") !== -1, "cloud function should record a login code digest");
assert.strictEqual(gameSource.indexOf("http://"), -1, "release should not use remote assets");
assert.strictEqual(gameSource.indexOf("https://"), -1, "release should not use remote assets");

var Logic = require(path.join(releaseDir, "js/logic.js"));
var Game = require(path.join(releaseDir, "game.js"));
var drawCalls = 0;
function noop() {}
var ctx = {
  fillStyle: "",
  strokeStyle: "",
  lineWidth: 1,
  textAlign: "left",
  textBaseline: "middle",
  font: "",
  createLinearGradient: function () { return { addColorStop: noop }; },
  measureText: function (value) { return { width: String(value).length * 8 }; },
  fillRect: function () { drawCalls += 1; },
  beginPath: noop,
  moveTo: noop,
  lineTo: noop,
  quadraticCurveTo: noop,
  closePath: noop,
  rect: noop,
  fill: function () { drawCalls += 1; },
  stroke: function () { drawCalls += 1; },
  fillText: function () { drawCalls += 1; }
};
Game.render(ctx, Logic.startLevel(0), Game.computeLayout(375, 667));
assert.ok(drawCalls > 30, "release package should draw a non-empty game");

console.log("release tests passed");
