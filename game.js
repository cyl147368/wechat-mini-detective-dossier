"use strict";

var Logic = require("./js/logic");
var CloudState = require("./js/cloud-state");
var CloudConfig = require("./js/cloud-config");
var SessionUI = require("./js/session-ui");

var GAME_ID = "wechat-mini-detective-dossier";
var STORAGE_KEY = "wechat-mini-detective-dossier-state-v1";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getWx() {
  return typeof wx !== "undefined" ? wx : null;
}

function safe(fn, fallback) {
  try {
    return fn();
  } catch (err) {
    return fallback;
  }
}

function getSystemInfo(wxApi) {
  var info = wxApi && wxApi.getSystemInfoSync ? safe(function () { return wxApi.getSystemInfoSync(); }, null) : null;
  info = info || {};
  return {
    width: clamp(Number(info.windowWidth) || 390, 300, 1200),
    height: clamp(Number(info.windowHeight) || 720, 500, 1600),
    dpr: clamp(Number(info.pixelRatio) || 1, 1, 4)
  };
}

function createCanvas(wxApi) {
  if (wxApi && wxApi.createCanvas) return wxApi.createCanvas();
  return { width: 390, height: 720, getContext: function () { return null; } };
}

function call(ctx, name, args) {
  if (ctx && typeof ctx[name] === "function") return ctx[name].apply(ctx, args || []);
  return undefined;
}

function setFont(ctx, size, weight) {
  ctx.font = (weight ? weight + " " : "") + Math.round(size) + "px sans-serif";
}

function measure(ctx, value) {
  if (ctx && typeof ctx.measureText === "function") return ctx.measureText(String(value)).width;
  return String(value).length * 8;
}

function text(ctx, value, x, y, options) {
  options = options || {};
  var size = options.size || 14;
  var min = options.minSize || 9;
  setFont(ctx, size, options.weight || "700");
  while (size > min && measure(ctx, value) > (options.maxWidth || 9999)) {
    size -= 1;
    setFont(ctx, size, options.weight || "700");
  }
  ctx.fillStyle = options.color || "#F8FAFC";
  ctx.textAlign = options.align || "left";
  ctx.textBaseline = options.baseline || "middle";
  call(ctx, "fillText", [String(value), x, y]);
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  call(ctx, "beginPath");
  if (ctx && typeof ctx.moveTo === "function" && typeof ctx.quadraticCurveTo === "function") {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    call(ctx, "rect", [x, y, w, h]);
  }
  call(ctx, "closePath");
}

function fillRound(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, r);
  call(ctx, "fill");
}

function strokeRound(ctx, x, y, w, h, r, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width || 1;
  roundRect(ctx, x, y, w, h, r);
  call(ctx, "stroke");
}

function computeLayout(width, height) {
  var pad = clamp(width * 0.045, 14, 24);
  var gap = 8;
  var sectionW = width - pad * 2;
  var tileW = (sectionW - gap * 2) / 3;
  var suspectY = 344;
  var buttonY = height - 122;
  var buttonW = (sectionW - gap * 3) / 4;
  return {
    width: width,
    height: height,
    pad: pad,
    gap: gap,
    casePanel: { x: pad, y: 104, w: sectionW, h: 112 },
    clueY: 244,
    suspectY: suspectY,
    tileW: tileW,
    tileH: 74,
    buttons: [
      { id: "connect", label: "Link", x: pad, y: buttonY, w: buttonW, h: 48 },
      { id: "accuse", label: "Accuse", x: pad + (buttonW + gap), y: buttonY, w: buttonW, h: 48 },
      { id: "day", label: "Day", x: pad + (buttonW + gap) * 2, y: buttonY, w: buttonW, h: 48 },
      { id: "next", label: "Next", x: pad + (buttonW + gap) * 3, y: buttonY, w: buttonW, h: 48 }
    ],
    reset: { id: "reset", label: "Reset", x: pad, y: height - 62, w: sectionW, h: 42 }
  };
}

function tileRect(layout, kind, index) {
  return {
    x: layout.pad + index * (layout.tileW + layout.gap),
    y: kind === "clue" ? layout.clueY : layout.suspectY,
    w: layout.tileW,
    h: layout.tileH
  };
}

function hitRect(rect, x, y) {
  return x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
}

function targetFromPoint(layout, x, y) {
  for (var i = 0; i < 3; i += 1) {
    if (hitRect(tileRect(layout, "clue", i), x, y)) return { kind: "clue", index: i };
    if (hitRect(tileRect(layout, "suspect", i), x, y)) return { kind: "suspect", index: i };
  }
  for (var j = 0; j < layout.buttons.length; j += 1) {
    if (hitRect(layout.buttons[j], x, y)) return { kind: "button", id: layout.buttons[j].id };
  }
  if (hitRect(layout.reset, x, y)) return { kind: "button", id: "reset" };
  return null;
}

function drawBackground(ctx, layout) {
  var gradient = ctx && typeof ctx.createLinearGradient === "function" ? ctx.createLinearGradient(0, 0, 0, layout.height) : null;
  if (gradient && gradient.addColorStop) {
    gradient.addColorStop(0, "#101820");
    gradient.addColorStop(0.45, "#263238");
    gradient.addColorStop(1, "#18111F");
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = "#101820";
  }
  call(ctx, "fillRect", [0, 0, layout.width, layout.height]);
}

function drawHud(ctx, state, layout) {
  var dossier = Logic.currentCase(state);
  text(ctx, "Detective Dossier", layout.pad, 30, { size: 23, weight: "900", maxWidth: layout.width * 0.62 });
  text(ctx, dossier.location, layout.width - layout.pad, 30, { size: 14, align: "right", color: "#FDE68A", maxWidth: layout.width * 0.32 });
  text(ctx, "Day " + state.day + "  Actions " + state.actions + "  Insight " + state.insight + "  Pressure " + state.pressure, layout.pad, 62, { size: 13, color: "#D1FAE5", maxWidth: layout.width - layout.pad * 2 });
  text(ctx, state.message, layout.pad, 86, { size: 13, color: "#E0F2FE", maxWidth: layout.width - layout.pad * 2 });
}

function drawCasePanel(ctx, state, layout) {
  var dossier = Logic.currentCase(state);
  fillRound(ctx, layout.casePanel.x, layout.casePanel.y, layout.casePanel.w, layout.casePanel.h, 8, "rgba(15,23,42,0.78)");
  strokeRound(ctx, layout.casePanel.x, layout.casePanel.y, layout.casePanel.w, layout.casePanel.h, 8, "rgba(253,230,138,0.45)", 1);
  text(ctx, dossier.title, layout.casePanel.x + 16, layout.casePanel.y + 26, { size: 19, weight: "900", maxWidth: layout.casePanel.w - 32 });
  text(ctx, "Culprit file requires " + dossier.requiredInsight + " insight", layout.casePanel.x + 16, layout.casePanel.y + 56, { size: 13, color: "#CBD5E1", maxWidth: layout.casePanel.w - 32 });
  var solved = state.phase === "solved" ? "Case closed" : state.phase === "failed" ? "Cold trail" : "Active investigation";
  text(ctx, solved, layout.casePanel.x + 16, layout.casePanel.y + 86, { size: 14, color: state.phase === "solved" ? "#FACC15" : "#F8FAFC", maxWidth: layout.casePanel.w - 32 });
}

function drawClues(ctx, state, layout) {
  var dossier = Logic.currentCase(state);
  text(ctx, "Evidence", layout.pad, layout.clueY - 18, { size: 13, weight: "900", color: "#FDE68A", maxWidth: 120 });
  dossier.clues.forEach(function (clue, index) {
    var rect = tileRect(layout, "clue", index);
    var found = state.clues[clue.id];
    fillRound(ctx, rect.x, rect.y, rect.w, rect.h, 8, found ? "#BBF7D0" : "#E2E8F0");
    strokeRound(ctx, rect.x, rect.y, rect.w, rect.h, 8, found ? "#15803D" : "#64748B", found ? 2 : 1);
    text(ctx, clue.name, rect.x + rect.w / 2, rect.y + 24, { size: 13, weight: "900", align: "center", color: found ? "#14532D" : "#0F172A", maxWidth: rect.w - 10 });
    text(ctx, found ? "+" + clue.insight + " insight" : "Inspect", rect.x + rect.w / 2, rect.y + 52, { size: 11, align: "center", color: "#334155", maxWidth: rect.w - 10 });
  });
}

function drawSuspects(ctx, state, layout) {
  var dossier = Logic.currentCase(state);
  text(ctx, "Suspects", layout.pad, layout.suspectY - 18, { size: 13, weight: "900", color: "#FDE68A", maxWidth: 120 });
  dossier.suspects.forEach(function (suspect, index) {
    var rect = tileRect(layout, "suspect", index);
    var interviewed = state.interviews[suspect.name];
    var selected = state.selectedSuspect === index;
    fillRound(ctx, rect.x, rect.y, rect.w, rect.h, 8, selected ? "#FACC15" : interviewed ? "#DBEAFE" : "#F8FAFC");
    strokeRound(ctx, rect.x, rect.y, rect.w, rect.h, 8, selected ? "#92400E" : "#64748B", selected ? 2 : 1);
    text(ctx, suspect.name, rect.x + rect.w / 2, rect.y + 24, { size: 13, weight: "900", align: "center", color: "#111827", maxWidth: rect.w - 10 });
    text(ctx, interviewed ? "Filed" : "Interview", rect.x + rect.w / 2, rect.y + 52, { size: 11, align: "center", color: "#334155", maxWidth: rect.w - 10 });
  });
}

function drawControls(ctx, state, layout) {
  layout.buttons.forEach(function (button) {
    var active = button.id === "next" && state.phase === "solved" || button.id === "accuse" && state.phase === "investigating";
    fillRound(ctx, button.x, button.y, button.w, button.h, 8, active ? "#FACC15" : "#E2E8F0");
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2, { size: 13, weight: "900", align: "center", color: "#0F172A", maxWidth: button.w - 8 });
  });
  fillRound(ctx, layout.reset.x, layout.reset.y, layout.reset.w, layout.reset.h, 8, "#CBD5E1");
  text(ctx, layout.reset.label, layout.reset.x + layout.reset.w / 2, layout.reset.y + layout.reset.h / 2, { size: 14, weight: "900", align: "center", color: "#0F172A", maxWidth: layout.reset.w - 12 });
}

function render(ctx, state, layout, cloudStatus) {
  drawBackground(ctx, layout);
  drawHud(ctx, state, layout);
  drawCasePanel(ctx, state, layout);
  drawClues(ctx, state, layout);
  drawSuspects(ctx, state, layout);
  drawControls(ctx, state, layout);
  SessionUI.draw(ctx, layout, cloudStatus || {});
}

function extractTouch(event) {
  var touch = event && event.changedTouches && event.changedTouches[0] || event && event.touches && event.touches[0] || event;
  if (!touch) return null;
  var x = Number(touch.clientX);
  var y = Number(touch.clientY);
  if (!isFinite(x) || !isFinite(y)) return null;
  return { x: x, y: y };
}

function saveState(wxApi, state, cloudSync) {
  if (state && typeof state === "object") state._clientUpdatedAt = Date.now();
  if (wxApi && wxApi.setStorageSync) safe(function () { wxApi.setStorageSync(STORAGE_KEY, state); }, null);
  if (cloudSync && typeof cloudSync.save === "function") cloudSync.save(state);
}

function loadState(wxApi) {
  if (!wxApi || !wxApi.getStorageSync) return Logic.startLevel(0);
  var stored = safe(function () { return wxApi.getStorageSync(STORAGE_KEY); }, null);
  return stored ? Logic.sanitizeState(stored) : Logic.startLevel(0);
}

function scheduleFrame(canvas, wxApi, cb) {
  if (canvas && typeof canvas.requestAnimationFrame === "function") return canvas.requestAnimationFrame(cb);
  if (wxApi && typeof wxApi.requestAnimationFrame === "function") return wxApi.requestAnimationFrame(cb);
  if (typeof requestAnimationFrame !== "undefined") return requestAnimationFrame(cb);
  return setTimeout(function () { cb(Date.now()); }, 16);
}

function createRuntime(options) {
  options = options || {};
  var wxApi = options.wx || getWx();
  var canvas = options.canvas || createCanvas(wxApi);
  var ctx = canvas.getContext && canvas.getContext("2d");
  var system = getSystemInfo(wxApi);
  var runtime = {
    wx: wxApi,
    canvas: canvas,
    ctx: ctx,
    state: options.state ? Logic.sanitizeState(options.state) : loadState(wxApi),
    layout: computeLayout(system.width, system.height),
    stopped: false,
    cloudSync: null
  };
  runtime.cloudSync = CloudState.create({
    wx: wxApi,
    gameId: GAME_ID,
    storageKey: STORAGE_KEY,
    env: CloudConfig.envId,
    sanitize: Logic.sanitizeState
  });

  function resize() {
    system = getSystemInfo(wxApi);
    canvas.width = Math.floor(system.width * system.dpr);
    canvas.height = Math.floor(system.height * system.dpr);
    if (canvas.style) {
      canvas.style.width = system.width + "px";
      canvas.style.height = system.height + "px";
    }
    ctx = canvas.getContext && canvas.getContext("2d");
    runtime.ctx = ctx;
    if (ctx && typeof ctx.setTransform === "function") ctx.setTransform(system.dpr, 0, 0, system.dpr, 0, 0);
    else if (ctx && typeof ctx.scale === "function") ctx.scale(system.dpr, system.dpr);
    runtime.layout = computeLayout(system.width, system.height);
  }

  function redraw() {
    if (runtime.ctx) render(runtime.ctx, runtime.state, runtime.layout, runtime.cloudSync && runtime.cloudSync.getStatus());
  }

  function applyRemoteState(remoteState) {
    if (!remoteState) return;
    var remoteStamp = Number(remoteState._clientUpdatedAt) || 0;
    var localStamp = Number(runtime.state && runtime.state._clientUpdatedAt) || 0;
    if (localStamp && remoteStamp && remoteStamp < localStamp) return;
    runtime.state = Logic.sanitizeState(remoteState);
    saveState(wxApi, runtime.state, null);
    redraw();
  }

  function commit(nextState) {
    runtime.state = Logic.sanitizeState(nextState);
    saveState(wxApi, runtime.state, runtime.cloudSync);
    redraw();
  }

  function handleTarget(target) {
    if (!target) return;
    if (target.kind === "clue") commit(Logic.inspectClue(runtime.state, target.index));
    else if (target.kind === "suspect") commit(Logic.interviewSuspect(runtime.state, target.index));
    else if (target.id === "connect") commit(Logic.connectEvidence(runtime.state));
    else if (target.id === "accuse") commit(Logic.accuse(runtime.state, runtime.state.selectedSuspect));
    else if (target.id === "day") commit(Logic.endDay(runtime.state));
    else if (target.id === "next" && runtime.state.phase === "solved") commit(Logic.nextLevel(runtime.state));
    else if (target.id === "reset") commit(Logic.resetLevel(runtime.state));
  }

  function tap(point) {
    if (runtime.cloudSync && SessionUI.hit(runtime.layout, point.x, point.y)) {
      runtime.cloudSync.requestUserProfile(CloudConfig.profileDesc, redraw);
      return;
    }
    handleTarget(targetFromPoint(runtime.layout, point.x, point.y));
  }

  function onTouchEnd(event) {
    var point = extractTouch(event);
    if (point) tap(point);
  }

  function loop() {
    if (runtime.stopped) return;
    redraw();
    scheduleFrame(canvas, wxApi, loop);
  }

  function bind() {
    if (wxApi && wxApi.onTouchEnd) wxApi.onTouchEnd(onTouchEnd);
    else if (canvas && canvas.addEventListener) canvas.addEventListener("pointerup", onTouchEnd);
    if (wxApi && wxApi.onHide) wxApi.onHide(function () { saveState(wxApi, runtime.state, runtime.cloudSync); });
    if (wxApi && wxApi.onShow) wxApi.onShow(function () {
      if (runtime.cloudSync && runtime.cloudSync.load(function (remoteState) {
        if (remoteState) applyRemoteState(remoteState);
        else {
          runtime.state = loadState(wxApi);
          redraw();
        }
      })) return;
      runtime.state = loadState(wxApi);
      redraw();
    });
    if (wxApi && wxApi.onWindowResize) wxApi.onWindowResize(function () { resize(); redraw(); });
  }

  resize();
  bind();
  redraw();
  if (runtime.cloudSync) runtime.cloudSync.start(applyRemoteState);
  if (options.autoLoop !== false) scheduleFrame(canvas, wxApi, loop);
  runtime.tap = tap;
  runtime.redraw = redraw;
  runtime.stop = function () { runtime.stopped = true; };
  return runtime;
}

if (getWx() && getWx().createCanvas) createRuntime();

if (typeof module !== "undefined") {
  module.exports = {
    STORAGE_KEY: STORAGE_KEY,
    computeLayout: computeLayout,
    tileRect: tileRect,
    targetFromPoint: targetFromPoint,
    render: render,
    createRuntime: createRuntime
  };
}
