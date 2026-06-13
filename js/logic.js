"use strict";

var ACTIONS_PER_DAY = 4;
var MAX_DAYS = 4;

var LEVELS = [
  {
    id: "clocktower",
    title: "Clocktower Case",
    location: "North Arcade",
    culprit: "Mara Vale",
    requiredInsight: 9,
    clues: [
      { id: "gear", name: "Brass Gear", text: "Fresh oil on a rare clock gear.", insight: 2 },
      { id: "ledger", name: "Shift Ledger", text: "A forged patrol sign-out.", insight: 3 },
      { id: "mud", name: "Blue Mud", text: "Mud from the closed east stair.", insight: 2 }
    ],
    suspects: [
      { name: "Mara Vale", tell: "Claims the east stair was locked.", insight: 3 },
      { name: "Oren Pike", tell: "Saw a blue-stained coat.", insight: 2 },
      { name: "Nia Sol", tell: "Heard a clock chime early.", insight: 1 }
    ]
  },
  {
    id: "harbor",
    title: "Harbor Cipher",
    location: "Fog Pier",
    culprit: "Ivo Rusk",
    requiredInsight: 11,
    clues: [
      { id: "cipher", name: "Salt Cipher", text: "A tide table hides cargo marks.", insight: 3 },
      { id: "rope", name: "Cut Rope", text: "Fibers match the old customs shed.", insight: 2 },
      { id: "stamp", name: "Wax Stamp", text: "A private seal was pressed twice.", insight: 3 }
    ],
    suspects: [
      { name: "Ivo Rusk", tell: "Knows the false tide code.", insight: 3 },
      { name: "Lena Quay", tell: "Moved crates after midnight.", insight: 2 },
      { name: "Tamsin Reed", tell: "Saw a broken red seal.", insight: 2 }
    ]
  },
  {
    id: "observatory",
    title: "Observatory Blind",
    location: "Hill Dome",
    culprit: "Sel Venn",
    requiredInsight: 13,
    clues: [
      { id: "lens", name: "Scored Lens", text: "A scratch redirects moonlight.", insight: 3 },
      { id: "chart", name: "Star Chart", text: "One chart is dated tomorrow.", insight: 4 },
      { id: "ash", name: "White Ash", text: "Burned notes used imported paper.", insight: 2 }
    ],
    suspects: [
      { name: "Sel Venn", tell: "Predicted the false eclipse.", insight: 4 },
      { name: "Dr. Om", tell: "Kept the dome key safe.", insight: 2 },
      { name: "Pax Lumen", tell: "Delivered the paper stock.", insight: 2 }
    ]
  }
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function number(value, fallback) {
  value = Number(value);
  if (isFinite(value)) return value;
  fallback = Number(fallback);
  return isFinite(fallback) ? fallback : 0;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function currentCase(state) {
  return LEVELS[clamp(Math.floor(number(state && state.caseIndex, 0)), 0, LEVELS.length - 1)];
}

function bestTemplate() {
  var best = {};
  LEVELS.forEach(function (item) {
    best[item.id] = 0;
  });
  return best;
}

function sanitizeBest(input) {
  var best = bestTemplate();
  input = input || {};
  LEVELS.forEach(function (item) {
    best[item.id] = Math.max(0, Math.floor(number(input[item.id], 0)));
  });
  return best;
}

function unlockedFromBest(best) {
  var unlocked = {};
  LEVELS.forEach(function (item, index) {
    unlocked[item.id] = index === 0 || best[LEVELS[index - 1].id] > 0;
  });
  return unlocked;
}

function mapFlags(items, input) {
  var flags = {};
  input = input || {};
  items.forEach(function (item) {
    flags[item.id || item.name] = !!input[item.id || item.name];
  });
  return flags;
}

function countTrue(flags) {
  var total = 0;
  Object.keys(flags || {}).forEach(function (key) {
    if (flags[key]) total += 1;
  });
  return total;
}

function startLevel(caseIndex, best) {
  best = sanitizeBest(best);
  var unlocked = unlockedFromBest(best);
  caseIndex = clamp(Math.floor(number(caseIndex, 0)), 0, LEVELS.length - 1);
  if (!unlocked[LEVELS[caseIndex].id]) caseIndex = 0;
  var dossier = LEVELS[caseIndex];
  return {
    caseIndex: caseIndex,
    phase: "investigating",
    day: 1,
    actions: ACTIONS_PER_DAY,
    insight: 0,
    pressure: 0,
    selectedSuspect: 0,
    clues: mapFlags(dossier.clues, {}),
    interviews: mapFlags(dossier.suspects, {}),
    links: 0,
    score: 0,
    best: best,
    unlocked: unlockedFromBest(best),
    message: "Build the case"
  };
}

function finishCase(state) {
  state.phase = "solved";
  var id = LEVELS[state.caseIndex].id;
  var clearScore = state.score + state.insight * 80 + state.actions * 35 + Math.max(0, MAX_DAYS + 1 - state.day) * 90;
  if (clearScore > state.best[id]) state.best[id] = clearScore;
  state.score = clearScore;
  state.unlocked = unlockedFromBest(state.best);
  state.message = "Case closed";
  return state;
}

function failCase(state, message) {
  state.phase = "failed";
  state.actions = 0;
  state.message = message || "Case went cold";
  return state;
}

function sanitizeState(input) {
  if (!input || typeof input !== "object") return startLevel(0);
  var best = sanitizeBest(input.best);
  var caseIndex = clamp(Math.floor(number(input.caseIndex, 0)), 0, LEVELS.length - 1);
  var dossier = LEVELS[caseIndex];
  return {
    caseIndex: caseIndex,
    phase: input.phase === "solved" || input.phase === "failed" || input.phase === "investigating" ? input.phase : "investigating",
    day: clamp(Math.floor(number(input.day, 1)), 1, MAX_DAYS + 1),
    actions: clamp(Math.floor(number(input.actions, ACTIONS_PER_DAY)), 0, ACTIONS_PER_DAY),
    insight: clamp(Math.floor(number(input.insight, 0)), 0, 99),
    pressure: clamp(Math.floor(number(input.pressure, 0)), 0, 99),
    selectedSuspect: clamp(Math.floor(number(input.selectedSuspect, 0)), 0, dossier.suspects.length - 1),
    clues: mapFlags(dossier.clues, input.clues),
    interviews: mapFlags(dossier.suspects, input.interviews),
    links: clamp(Math.floor(number(input.links, 0)), 0, 9),
    score: Math.max(0, Math.floor(number(input.score, 0))),
    best: best,
    unlocked: unlockedFromBest(best),
    message: typeof input.message === "string" ? input.message.slice(0, 54) : "Build the case"
  };
}

function spendAction(state) {
  if (state.phase !== "investigating") return false;
  if (state.actions <= 0) return false;
  state.actions -= 1;
  return true;
}

function inspectClue(state, clueIndex) {
  state = sanitizeState(state);
  var dossier = currentCase(state);
  clueIndex = clamp(Math.floor(number(clueIndex, 0)), 0, dossier.clues.length - 1);
  var clue = dossier.clues[clueIndex];
  if (state.clues[clue.id]) {
    state.message = clue.name + " already filed";
    return state;
  }
  if (!spendAction(state)) {
    state.message = "No actions left";
    return state;
  }
  state.clues[clue.id] = true;
  state.insight += clue.insight;
  state.pressure += 1;
  state.score += clue.insight * 45;
  state.message = clue.name + " logged";
  return state;
}

function interviewSuspect(state, suspectIndex) {
  state = sanitizeState(state);
  var dossier = currentCase(state);
  suspectIndex = clamp(Math.floor(number(suspectIndex, 0)), 0, dossier.suspects.length - 1);
  var suspect = dossier.suspects[suspectIndex];
  state.selectedSuspect = suspectIndex;
  if (state.interviews[suspect.name]) {
    state.message = suspect.name + " already interviewed";
    return state;
  }
  if (!spendAction(state)) {
    state.message = "No actions left";
    return state;
  }
  state.interviews[suspect.name] = true;
  state.insight += suspect.insight;
  state.pressure += suspect.name === dossier.culprit ? 2 : 1;
  state.score += suspect.insight * 40;
  state.message = suspect.tell;
  return state;
}

function connectEvidence(state) {
  state = sanitizeState(state);
  if (!spendAction(state)) {
    state.message = "No actions left";
    return state;
  }
  var clueCount = countTrue(state.clues);
  var interviewCount = countTrue(state.interviews);
  if (clueCount < 2 || interviewCount < 1) {
    state.pressure += 1;
    state.message = "Need more material";
    return state;
  }
  state.links += 1;
  state.insight += 3 + Math.min(2, clueCount);
  state.score += 160;
  state.message = "Theory strengthened";
  return state;
}

function accuse(state, suspectIndex) {
  state = sanitizeState(state);
  var dossier = currentCase(state);
  suspectIndex = clamp(Math.floor(number(suspectIndex, state.selectedSuspect)), 0, dossier.suspects.length - 1);
  state.selectedSuspect = suspectIndex;
  var suspect = dossier.suspects[suspectIndex];
  var ready = state.insight >= dossier.requiredInsight && state.links >= 1 && countTrue(state.clues) >= 2;
  if (suspect.name === dossier.culprit && ready) return finishCase(state);
  state.pressure += 3;
  if (state.pressure >= 8) return failCase(state, "Bad accusation");
  state.message = suspect.name + " does not hold";
  return state;
}

function endDay(state) {
  state = sanitizeState(state);
  if (state.phase !== "investigating") return state;
  state.day += 1;
  state.actions = ACTIONS_PER_DAY;
  state.pressure += 1;
  if (state.day > MAX_DAYS) return failCase(state, "Deadline missed");
  state.message = "New lead window";
  return state;
}

function resetLevel(state) {
  state = sanitizeState(state);
  return startLevel(state.caseIndex, state.best);
}

function nextLevel(state) {
  state = sanitizeState(state);
  if (state.phase !== "solved") return state;
  var next = (state.caseIndex + 1) % LEVELS.length;
  return startLevel(next, state.best);
}

function applySolution(state) {
  state = sanitizeState(state);
  var dossier = currentCase(state);
  for (var i = 0; i < dossier.clues.length; i += 1) state = inspectClue(state, i);
  state = interviewSuspect(state, 0);
  state = connectEvidence(state);
  if (state.actions <= 0 && state.phase === "investigating") state = endDay(state);
  state = interviewSuspect(state, 1);
  state = connectEvidence(state);
  state = accuse(state, dossier.suspects.findIndex(function (suspect) {
    return suspect.name === dossier.culprit;
  }));
  return state;
}

module.exports = {
  ACTIONS_PER_DAY: ACTIONS_PER_DAY,
  MAX_DAYS: MAX_DAYS,
  LEVELS: LEVELS,
  currentCase: currentCase,
  countTrue: countTrue,
  startLevel: startLevel,
  sanitizeState: sanitizeState,
  sanitizeBest: sanitizeBest,
  inspectClue: inspectClue,
  interviewSuspect: interviewSuspect,
  connectEvidence: connectEvidence,
  accuse: accuse,
  endDay: endDay,
  resetLevel: resetLevel,
  nextLevel: nextLevel,
  applySolution: applySolution,
  clone: clone
};
