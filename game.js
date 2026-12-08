"use strict";

/**
 * G0919: Ember Chronograph — 5-Level Split-Hand Physics & Rhythm Puzzle
 * 1. Basic Synchronization: 2 relay nodes, simple rotation, slow master beat
 * 2. Rising Water: 3 relay nodes at different heights, water rises every 10s
 * 3. Charcoal Hazard: 4 relay nodes, rising water, moving hot charcoal drafts
 * 4. Mechanical Pressure: 5 relay nodes, faster beat, rotating obstacles, limited time
 * 5. Ultimate Forge: 6 relay nodes, multiple timing offsets, fastest beat, rising water, charcoal hazards
 */

const CONFIG = {
  WIDTH: 960,
  HEIGHT: 560,
  DIAL_X: 480,
  DIAL_Y: 280,
  HAND_LEN: 155,
  HAND_ROT_SPEED: 2.8,
  STORAGE_KEY: "ember_chronograph_progress_v1",
};

const GAME_STATES = {
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  WON: "WON",
  LOST: "LOST",
};

const LEVELS = [
  {
    id: 1,
    name: "Basic Synchronization",
    description: "2 relay nodes, simple rotation controls, slow master beat.",
    beatPeriod: 1.6,
    timeLimit: 50,
    waterStep: 0,
    hasDrafts: false,
    rotatingObstacles: 0,
    relays: [
      { id: "R1", x: 325, y: 280, offset: 0.0 },
      { id: "R2", x: 635, y: 280, offset: 0.0 },
    ],
  },
  {
    id: 2,
    name: "Rising Water",
    description: "3 relay nodes at different heights. Water rises every 10 seconds.",
    beatPeriod: 1.45,
    timeLimit: 55,
    waterStep: 22,
    hasDrafts: false,
    rotatingObstacles: 0,
    relays: [
      { id: "R1", x: 345, y: 420, offset: 0.0 },
      { id: "R2", x: 480, y: 125, offset: 0.1 },
      { id: "R3", x: 615, y: 375, offset: 0.0 },
    ],
  },
  {
    id: 3,
    name: "Charcoal Hazard",
    description: "4 relay nodes, rising water, and moving hot charcoal drafts.",
    beatPeriod: 1.35,
    timeLimit: 60,
    waterStep: 20,
    hasDrafts: true,
    rotatingObstacles: 0,
    relays: [
      { id: "R1", x: 325, y: 400, offset: 0.0 },
      { id: "R2", x: 325, y: 160, offset: 0.15 },
      { id: "R3", x: 635, y: 160, offset: 0.0 },
      { id: "R4", x: 635, y: 400, offset: 0.15 },
    ],
  },
  {
    id: 4,
    name: "Mechanical Pressure",
    description: "5 relay nodes, faster beat intervals, rotating obstacles, limited time.",
    beatPeriod: 1.15,
    timeLimit: 52,
    waterStep: 0,
    hasDrafts: false,
    rotatingObstacles: 2,
    relays: [
      { id: "R1", x: 325, y: 200, offset: 0.0 },
      { id: "R2", x: 325, y: 360, offset: 0.12 },
      { id: "R3", x: 480, y: 120, offset: 0.0 },
      { id: "R4", x: 635, y: 200, offset: 0.12 },
      { id: "R5", x: 635, y: 360, offset: 0.0 },
    ],
  },
  {
    id: 5,
    name: "Ultimate Forge",
    description: "6 relay nodes, multiple timing offsets, rising water, charcoal & rotating hazards.",
    beatPeriod: 1.0,
    timeLimit: 60,
    waterStep: 24,
    hasDrafts: true,
    rotatingObstacles: 2,
    relays: [
      { id: "R1", x: 315, y: 410, offset: 0.0 },
      { id: "R2", x: 315, y: 280, offset: 0.15 },
      { id: "R3", x: 315, y: 150, offset: 0.0 },
      { id: "R4", x: 645, y: 150, offset: 0.15 },
      { id: "R5", x: 645, y: 280, offset: 0.0 },
      { id: "R6", x: 645, y: 410, offset: 0.15 },
    ],
  },
];

const hasDOM = typeof document !== "undefined";
const canvas = hasDOM ? document.getElementById("gameCanvas") : null;
const ctx = canvas ? canvas.getContext("2d") : null;

const ui = hasDOM
  ? {
      levelBadge: document.getElementById("levelBadge"),
      levelSubtitle: document.getElementById("levelSubtitle"),
      hudBeat: document.getElementById("hudBeat"),
      hudRelays: document.getElementById("hudRelays"),
      waterFill: document.getElementById("waterFill"),
      hudWater: document.getElementById("hudWater"),
      hudTimer: document.getElementById("hudTimer"),
      hudScore: document.getElementById("hudScore"),
      soundBtn: document.getElementById("soundBtn"),
      pauseBtn: document.getElementById("pauseBtn"),
      levelsBtn: document.getElementById("levelsBtn"),
      restartBtn: document.getElementById("restartBtn"),
      menuOverlay: document.getElementById("menuOverlay"),
      playBtn: document.getElementById("playBtn"),
      menuLevelsBtn: document.getElementById("menuLevelsBtn"),
      levelSelectOverlay: document.getElementById("levelSelectOverlay"),
      closeLevelsBtn: document.getElementById("closeLevelsBtn"),
      levelCardsGrid: document.getElementById("levelCardsGrid"),
      pauseOverlay: document.getElementById("pauseOverlay"),
      resumeBtn: document.getElementById("resumeBtn"),
      pauseRestartBtn: document.getElementById("pauseRestartBtn"),
      pauseMenuBtn: document.getElementById("pauseMenuBtn"),
      resultOverlay: document.getElementById("resultOverlay"),
      resultCard: document.getElementById("resultCard"),
      resultTitle: document.getElementById("resultTitle"),
      resultBody: document.getElementById("resultBody"),
      nextLevelBtn: document.getElementById("nextLevelBtn"),
      retryBtn: document.getElementById("retryBtn"),
      resultMenuBtn: document.getElementById("resultMenuBtn"),
    }
  : null;

const audio = {
  ctx: null,
  enabled: true,
  ensure() {
    if (!this.enabled || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  play(freq, dur, type = "triangle", gainVal = 0.06) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  sfx(kind) {
    if (!this.enabled) return;
    if (kind === "tick") this.play(420, 0.04, "sine", 0.03);
    else if (kind === "sync") this.play(740, 0.12, "triangle", 0.08);
    else if (kind === "fail") this.play(210, 0.14, "square", 0.06);
    else if (kind === "lose") this.play(140, 0.28, "sawtooth", 0.1);
    else if (kind === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.play(f, 0.14, "triangle", 0.07), i * 80));
  },
  toggle() {
    this.enabled = !this.enabled;
    if (hasDOM && ui.soundBtn) ui.soundBtn.textContent = this.enabled ? "Sound: ON" : "Sound: OFF";
  },
};

const input = { left: false, right: false };
let progress = loadProgress();
let state = null;
let lastTime = 0;

function loadProgress() {
  const fallback = { unlockedLevel: 1, completed: {} };
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.max(1, Math.min(LEVELS.length, Number(parsed.unlockedLevel) || 1)),
      completed: parsed.completed && typeof parsed.completed === "object" ? parsed.completed : {},
    };
  } catch {
    return fallback;
  }
}

function saveProgress() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

function createLevelState(levelIndex, gameState = GAME_STATES.PLAYING) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const spec = LEVELS[idx];
  const obstacles = [];
  for (let i = 0; i < spec.rotatingObstacles; i++) {
    obstacles.push({ angle: i * Math.PI, radius: 115, speed: i % 2 === 0 ? 1.5 : -1.5, r: 16 });
  }
  return {
    gameState,
    levelIndex: idx,
    levelId: spec.id,
    levelName: spec.name,
    timeLeft: spec.timeLimit,
    score: 0,
    elapsed: 0,
    beatPhase: 0,
    waterLevel: 0,
    waterTimer: 10,
    draftActive: false,
    draftTimer: 4.5,
    hands: [{ angle: Math.PI, len: CONFIG.HAND_LEN }],
    activeHandIdx: 0,
    relays: spec.relays.map((r) => ({ ...r, synced: false, submerged: false })),
    obstacles,
  };
}

function hideAllOverlays() {
  if (!hasDOM) return;
  ui.menuOverlay.classList.add("hidden");
  ui.levelSelectOverlay.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  ui.resultOverlay.classList.add("hidden");
}

function startLevel(levelIndex) {
  const targetId = (LEVELS[levelIndex] && LEVELS[levelIndex].id) || 1;
  if (targetId > progress.unlockedLevel) return false;
  state = createLevelState(levelIndex, GAME_STATES.PLAYING);
  hideAllOverlays();
  updateHUD();
  return true;
}

function restartLevel() {
  startLevel(state ? state.levelIndex : 0);
}

function splitHand() {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return false;
  if (state.hands.length >= 2) return false;
  const h0 = state.hands[0];
  state.hands.push({ angle: h0.angle + Math.PI, len: CONFIG.HAND_LEN });
  return true;
}

function isInBeatWindow(offset = 0) {
  if (!state) return false;
  const p = (state.beatPhase + offset) % 1;
  return p <= 0.25 || p >= 0.75;
}

function syncRelay(idx) {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return false;
  const r = state.relays[idx];
  if (!r || r.synced || r.submerged) return false;

  if (state.draftActive) {
    r.synced = false;
    audio.sfx("fail");
    triggerEnd(false, "Synced a relay during a hot charcoal draft!");
    return false;
  }

  if (!isInBeatWindow(r.offset)) {
    r.synced = false;
    state.score = Math.max(0, state.score - 25);
    audio.sfx("fail");
    return false;
  }

  r.synced = true;
  state.score += 200;
  audio.sfx("sync");

  if (state.relays.every((node) => node.synced)) {
    state.score += Math.round(state.timeLeft * 10);
    triggerEnd(true, "All relay nodes synchronized with the master beat!");
  }
  updateHUD();
  return true;
}

function triggerEnd(won, reason) {
  if (!state) return;
  state.gameState = won ? GAME_STATES.WON : GAME_STATES.LOST;
  if (won) {
    progress.completed[state.levelId] = true;
    if (state.levelId >= progress.unlockedLevel && state.levelId < LEVELS.length) {
      progress.unlockedLevel = state.levelId + 1;
    }
    saveProgress();
    audio.sfx("win");
  } else {
    audio.sfx("lose");
  }
  if (!hasDOM) return;
  ui.resultOverlay.classList.remove("hidden");
  ui.resultCard.classList.toggle("lose", !won);
  if (won) {
    const hasNext = state.levelIndex < LEVELS.length - 1;
    ui.resultTitle.textContent = hasNext ? `LEVEL ${state.levelId} SYNCED!` : "MASTER CHRONOGRAPH!";
    ui.resultBody.textContent = `${reason} Score: ${state.score}`;
    ui.nextLevelBtn.classList.toggle("hidden", !hasNext);
  } else {
    ui.resultTitle.textContent = "FORGE OVERWHELMED";
    ui.resultBody.textContent = reason;
    ui.nextLevelBtn.classList.add("hidden");
  }
  updateHUD();
}

function update(dt) {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  const spec = LEVELS[state.levelIndex];
  state.elapsed += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);

  if (state.timeLeft <= 0) {
    triggerEnd(false, "Time expired before all relays were synchronized!");
    return;
  }

  // Rotate active lap-hand
  const rotDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (rotDir !== 0 && state.hands[state.activeHandIdx]) {
    state.hands[state.activeHandIdx].angle += rotDir * CONFIG.HAND_ROT_SPEED * dt;
  }

  const prevPhase = state.beatPhase;
  state.beatPhase = (state.beatPhase + dt / spec.beatPeriod) % 1;
  if (state.beatPhase < prevPhase) audio.sfx("tick");

  // Rising water every 10 seconds
  if (spec.waterStep > 0) {
    state.waterTimer -= dt;
    if (state.waterTimer <= 0) {
      state.waterTimer = 10;
      state.waterLevel = Math.min(100, state.waterLevel + spec.waterStep);
      const waterY = CONFIG.HEIGHT - (state.waterLevel / 100) * (CONFIG.HEIGHT * 0.65);
      for (const r of state.relays) {
        if (!r.synced && r.y >= waterY) {
          r.submerged = true;
          triggerEnd(false, "Rising water submerged an unsynchronized relay switch!");
          return;
        }
      }
    }
  }

  // Charcoal drafts
  if (spec.hasDrafts) {
    state.draftTimer -= dt;
    if (state.draftTimer <= 0) {
      state.draftActive = !state.draftActive;
      state.draftTimer = state.draftActive ? 1.8 : 4.2;
    }
  }

  // Rotating obstacles
  for (const o of state.obstacles) {
    o.angle += o.speed * dt;
  }
}

function updateHUD() {
  if (!hasDOM || !state) return;
  ui.levelBadge.textContent = `LVL ${state.levelId} / ${LEVELS.length}`;
  ui.levelSubtitle.textContent = state.levelName;
  ui.hudBeat.textContent = isInBeatWindow(0) ? "SYNC!" : "WAIT";
  const synced = state.relays.filter((r) => r.synced).length;
  ui.hudRelays.textContent = `${synced} / ${state.relays.length}`;
  ui.waterFill.style.width = `${state.waterLevel}%`;
  ui.hudWater.textContent = `${state.waterLevel}%`;
  ui.hudTimer.textContent = `${Math.ceil(state.timeLeft)}s`;
  ui.hudScore.textContent = `${state.score}`;
  ui.pauseBtn.textContent = state.gameState === GAME_STATES.PAUSED ? "Resume" : "Pause";
}

function openLevelSelect() {
  if (!hasDOM) return;
  ui.levelCardsGrid.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const unlocked = lvl.id <= progress.unlockedLevel;
    const completed = Boolean(progress.completed[lvl.id]);
    const card = document.createElement("button");
    card.type = "button";
    card.className = `level-card${unlocked ? "" : " locked"}${completed ? " completed" : ""}`;
    card.innerHTML = `<strong>Level ${lvl.id}: ${lvl.name}</strong><span>${lvl.description}</span><small>${completed ? "COMPLETED" : unlocked ? "UNLOCKED" : "LOCKED"}</small>`;
    if (unlocked) card.addEventListener("click", () => startLevel(idx));
    ui.levelCardsGrid.appendChild(card);
  });
  hideAllOverlays();
  ui.levelSelectOverlay.classList.remove("hidden");
}

function render() {
  if (!ctx || !state) return;
  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.fillStyle = "#1a0e09";
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  if (state.waterLevel > 0) {
    const wh = (state.waterLevel / 100) * (CONFIG.HEIGHT * 0.65);
    ctx.fillStyle = "rgba(14, 165, 233, 0.25)";
    ctx.fillRect(0, CONFIG.HEIGHT - wh, CONFIG.WIDTH, wh);
  }

  if (state.draftActive) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }

  // Central Chronograph Dial
  const inBeat = isInBeatWindow(0);
  ctx.beginPath();
  ctx.arc(CONFIG.DIAL_X, CONFIG.DIAL_Y, 92, 0, Math.PI * 2);
  ctx.fillStyle = inBeat ? "rgba(251, 191, 36, 0.18)" : "rgba(45, 22, 13, 0.65)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = inBeat ? "#fbbf24" : "#f97316";
  ctx.stroke();

  // Split-driven lap hands
  state.hands.forEach((h, idx) => {
    const tx = CONFIG.DIAL_X + Math.cos(h.angle) * h.len;
    const ty = CONFIG.DIAL_Y + Math.sin(h.angle) * h.len;
    ctx.beginPath();
    ctx.moveTo(CONFIG.DIAL_X, CONFIG.DIAL_Y);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = idx === state.activeHandIdx ? "#fef3c7" : "#f97316";
    ctx.lineWidth = idx === state.activeHandIdx ? 4 : 2.5;
    ctx.stroke();
  });

  // Relays
  state.relays.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(r.x, r.y, 26, 0, Math.PI * 2);
    ctx.fillStyle = r.synced ? "#065f46" : r.submerged ? "#1e293b" : "#3d1d10";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = r.synced ? "#34d399" : isInBeatWindow(r.offset) ? "#fbbf24" : "#f97316";
    ctx.stroke();
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${idx + 1}: ${r.id}`, r.x, r.y + 4);
    ctx.textAlign = "left";
  });

  // Rotating obstacles
  for (const o of state.obstacles) {
    const ox = CONFIG.DIAL_X + Math.cos(o.angle) * o.radius;
    const oy = CONFIG.DIAL_Y + Math.sin(o.angle) * o.radius;
    ctx.beginPath();
    ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
    ctx.fillStyle = "#ef4444";
    ctx.fill();
  }
}

function gameLoop(ts) {
  if (!lastTime) lastTime = ts;
  const dt = Math.min(0.05, (ts - lastTime) / 1000);
  lastTime = ts;
  update(dt);
  updateHUD();
  render();
  if (typeof requestAnimationFrame !== "undefined") requestAnimationFrame(gameLoop);
}

if (hasDOM) {
  canvas.addEventListener("click", (evt) => {
    if (!state) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * CONFIG.WIDTH;
    const y = ((evt.clientY - rect.top) / rect.height) * CONFIG.HEIGHT;
    const idx = state.relays.findIndex((r) => Math.hypot(r.x - x, r.y - y) <= 30);
    if (idx !== -1) syncRelay(idx);
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k >= "1" && k <= "6") syncRelay(Number(k) - 1);
    if (k.toLowerCase() === "a" || e.key === "ArrowLeft") input.left = true;
    if (k.toLowerCase() === "d" || e.key === "ArrowRight") input.right = true;
    if (k.toLowerCase() === "s" || e.key === "Shift") splitHand();
    if (e.key === "Tab" && state && state.hands.length > 1) {
      e.preventDefault();
      state.activeHandIdx = (state.activeHandIdx + 1) % state.hands.length;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (state) {
        const nextIdx = state.relays.findIndex((r) => !r.synced && !r.submerged);
        if (nextIdx !== -1) syncRelay(nextIdx);
      }
    }
    if (k.toLowerCase() === "p" || k === "Escape") {
      if (state && state.gameState === GAME_STATES.PLAYING) {
        state.gameState = GAME_STATES.PAUSED;
        ui.pauseOverlay.classList.remove("hidden");
      } else if (state && state.gameState === GAME_STATES.PAUSED) {
        state.gameState = GAME_STATES.PLAYING;
        ui.pauseOverlay.classList.add("hidden");
      }
      updateHUD();
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === "a" || e.key === "ArrowLeft") input.left = false;
    if (k === "d" || e.key === "ArrowRight") input.right = false;
  });

  ui.playBtn.addEventListener("click", () => startLevel(0));
  ui.menuLevelsBtn.addEventListener("click", openLevelSelect);
  ui.levelsBtn.addEventListener("click", openLevelSelect);
  ui.closeLevelsBtn.addEventListener("click", () => {
    ui.levelSelectOverlay.classList.add("hidden");
    if (state && state.gameState === GAME_STATES.MENU) ui.menuOverlay.classList.remove("hidden");
  });
  ui.soundBtn.addEventListener("click", () => audio.toggle());
  ui.pauseBtn.addEventListener("click", () => {
    if (!state) return;
    if (state.gameState === GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PAUSED;
      ui.pauseOverlay.classList.remove("hidden");
    } else if (state.gameState === GAME_STATES.PAUSED) {
      state.gameState = GAME_STATES.PLAYING;
      ui.pauseOverlay.classList.add("hidden");
    }
    updateHUD();
  });
  ui.resumeBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.PLAYING;
    ui.pauseOverlay.classList.add("hidden");
    updateHUD();
  });
  ui.pauseRestartBtn.addEventListener("click", restartLevel);
  ui.pauseMenuBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.MENU;
    hideAllOverlays();
    ui.menuOverlay.classList.remove("hidden");
  });
  ui.restartBtn.addEventListener("click", restartLevel);
  ui.retryBtn.addEventListener("click", restartLevel);
  ui.resultMenuBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.MENU;
    hideAllOverlays();
    ui.menuOverlay.classList.remove("hidden");
  });
  ui.nextLevelBtn.addEventListener("click", () => {
    if (state && state.levelIndex < LEVELS.length - 1) startLevel(state.levelIndex + 1);
  });

  state = createLevelState(0, GAME_STATES.MENU);
  updateHUD();
  requestAnimationFrame(gameLoop);
} else {
  startLevel(0);
}

const EmberAPI = {
  CONFIG,
  GAME_STATES,
  LEVELS,
  startLevel,
  restartLevel,
  splitHand,
  syncRelay,
  step: update,
  getProgress: () => ({ ...progress, completed: { ...progress.completed } }),
  getState: () => state,
};

if (typeof window !== "undefined") window.EmberChronograph = EmberAPI;
if (typeof module !== "undefined" && module.exports) module.exports = EmberAPI;
