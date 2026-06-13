"use strict";

var assert = require("assert");
var CloudState = require("../js/cloud-state");

var calls = [];
var loginCalled = false;
var initCalled = false;
var profileCalled = false;
var remoteState = {
  caseIndex: 0,
  phase: "investigating",
  day: 2,
  actions: 3,
  insight: 8,
  pressure: 2,
  selectedSuspect: 0,
  clues: { gear: true, ledger: true, mud: false },
  interviews: { "Mara Vale": true, "Oren Pike": false, "Nia Sol": false },
  links: 1,
  best: { clocktower: 700, harbor: 0, observatory: 0 },
  message: "remote dossier state"
};

var mockWx = {
  getStorageSync: function () { return null; },
  setStorageSync: function () {},
  getUserProfile: function (options) {
    profileCalled = true;
    options.success({ userInfo: { nickName: "Tester", avatarUrl: "https://example.com/avatar.png" } });
  },
  login: function (options) {
    loginCalled = true;
    options.success({ code: "login-code" });
  },
  cloud: {
    init: function (options) {
      initCalled = options && options.traceUser === true && options.env === "test-env";
    },
    callFunction: function (options) {
      calls.push(options);
      if (options.data.action === "load") {
        options.success({ result: { ok: true, openid: "openid-dossier", state: remoteState } });
      } else {
        options.success({ result: { ok: true, openid: "openid-dossier", saved: true } });
      }
    }
  }
};

var sanitized = 0;
var service = CloudState.create({
  wx: mockWx,
  gameId: "wechat-mini-detective-dossier",
  storageKey: "dossier-state",
  env: "test-env",
  sanitize: function (state) {
    sanitized += 1;
    return state;
  }
});

var loaded = null;
assert.strictEqual(service.start(function (state) {
  loaded = state;
}), true);

assert.strictEqual(loginCalled, true, "wx.login should be called");
assert.strictEqual(initCalled, true, "wx.cloud.init should enable traceUser");
assert.deepStrictEqual(loaded, remoteState);
assert.strictEqual(calls[0].name, "playerState");
assert.strictEqual(calls[0].data.action, "load");
assert.strictEqual(calls[0].data.gameId, "wechat-mini-detective-dossier");
assert.strictEqual(calls[0].data.storageKey, "dossier-state");
assert.strictEqual(calls[0].data.loginCode, "login-code");

assert.strictEqual(service.save(remoteState), true);
assert.strictEqual(calls[1].data.action, "save");
assert.strictEqual(calls[1].data.payload.state.phase, remoteState.phase);
assert.ok(calls[1].data.payload.state._clientUpdatedAt >= 0);

assert.strictEqual(service.requestUserProfile("用于测试", function () {}), true, "profile request should be available from a tap handler");
assert.strictEqual(profileCalled, true, "wx.getUserProfile should be called");
assert.strictEqual(calls[2].data.action, "profile");
assert.strictEqual(calls[2].data.profile.nickName, "Tester");

var status = service.getStatus();
assert.strictEqual(status.mode, "cloud");
assert.strictEqual(status.loggedIn, true);
assert.strictEqual(status.loginCode, "login-code");
assert.strictEqual(status.openid, "openid-dossier");
assert.ok(status.lastSyncAt >= 0);
assert.ok(sanitized >= 2, "load and save should sanitize state");

var localOnly = CloudState.create({ wx: {}, gameId: "offline" });
assert.strictEqual(localOnly.start(function () {}), false);
assert.strictEqual(localOnly.getStatus().mode, "local");

var noEnv = CloudState.create({ wx: mockWx, gameId: "offline" });
assert.strictEqual(noEnv.start(function () {}), false, "missing env should keep local mode");
assert.strictEqual(noEnv.getStatus().envConfigured, false);

console.log("cloud state tests passed");
