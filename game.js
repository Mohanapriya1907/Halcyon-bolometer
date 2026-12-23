"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  energyValue: document.getElementById("energyValue"),
  energyFill: document.getElementById("energyFill"),
  cooldownValue: document.getElementById("cooldownValue"),
  cooldownFill: document.getElementById("cooldownFill"),
  foundValue: document.getElementById("foundValue"),
  targetValue: document.getElementById("targetValue"),
  levelLabel: document.getElementById("levelLabel"),
  sourceDots: document.getElementById("sourceDots"),
  overlay: document.getElementById("overlay"),
  overlayEyebrow: document.getElementById("overlayEyebrow"),
  overlayTitle: document.getElementById("overlayTitle"),
  overlayText: document.getElementById("overlayText"),
  overlayButton: document.getElementById("overlayButton"),
  pauseButton: document.getElementById("pauseButton")
};

const CONFIG = {
  pulseCost: 24,
  pulseCooldown: 1.4,
  pulseSpeed: 240,
  maxEnergy: 100,
  rechargeRate: 7
};

const levels = [
  {
    name: "The Glass Shoal",
    player: { x: 170, y: 300 },
    bolometerNodes: [
      { x: 390, y: 290, active: true },
      { x: 680, y: 520, active: true }
    ],
    batteries: [
      { x: 510, y: 260, collected: false },
      { x: 760, y: 110, collected: false }
    ],
    sources: [
      { x: 320, y: 150 }, { x: 650, y: 210 }, { x: 560, y: 470 }
    ],
    rocks: [
      { x: 255, y: 320, r: 54 }, { x: 470, y: 130, r: 42 },
      { x: 720, y: 390, r: 68 }, { x: 430, y: 510, r: 38 }
    ]
  },
  {
    name: "The Ember Grotto",
    player: { x: 120, y: 500 },
    bolometerNodes: [
      { x: 310, y: 420, active: true },
      { x: 660, y: 250, active: true },
      { x: 820, y: 430, active: true }
    ],
    batteries: [
      { x: 250, y: 230, collected: false },
      { x: 500, y: 430, collected: false },
      { x: 720, y: 70, collected: false }
    ],
    sources: [
      { x: 240, y: 130 }, { x: 720, y: 150 }, { x: 620, y: 460 }, { x: 360, y: 330 }
    ],
    rocks: [
      { x: 160, y: 240, r: 58 }, { x: 430, y: 170, r: 72 },
      { x: 570, y: 320, r: 48 }, { x: 790, y: 500, r: 55 },
      { x: 280, y: 510, r: 40 }
    ]
  }
];

const state = {
  mode: "menu",
  levelIndex: 0,
  energy: CONFIG.maxEnergy,
  cooldown: 0,
  found: 0,
  player: { x: 0, y: 0, r: 18, angle: 0 },
  mouse: { x: 0, y: 0, down: false },
  environment: { tidePhase: 0 },
  bolometerNodes: [],
  batteries: [],
  sources: [],
  rocks: [],
  pulses: [],
  particles: [],
  keys: {}
};

function loadLevel(index) {
  state.levelIndex = index;
  const level = levels[index];
  state.player.x = level.player.x;
  state.player.y = level.player.y;
  state.player.angle = 0;
  state.energy = CONFIG.maxEnergy;
  state.cooldown = 0;
  state.found = 0;
  state.pulses = [];
  state.particles = [];
  state.environment.tidePhase = 0;
  state.rocks = level.rocks.map(rock => ({ ...rock }));
  state.bolometerNodes = level.bolometerNodes.map(node => ({ ...node }));
  state.batteries = level.batteries.map(battery => ({ ...battery }));
  state.sources = level.sources.map(source => ({ ...source, found: false, radius: 62 }));
  updateHud();
}

function updateHud() {
  const target = state.sources.length;
  ui.energyValue.textContent = `${Math.round(state.energy)}%`;
  ui.energyFill.style.width = `${state.energy}%`;
  ui.cooldownFill.style.width = `${Math.max(0, 1 - state.cooldown / CONFIG.pulseCooldown) * 100}%`;
  ui.cooldownValue.textContent = state.cooldown <= 0 ? "READY" : `${state.cooldown.toFixed(1)}s`;
  ui.foundValue.textContent = state.found;
  ui.targetValue.textContent = target;
  ui.levelLabel.textContent = `${String(state.levelIndex + 1).padStart(2, "0")} / 02`;
  ui.sourceDots.innerHTML = state.sources.map(source =>
    `<span class="source-dot ${source.found ? "found" : ""}"></span>`
  ).join("");
}

function showOverlay(eyebrow, title, text, buttonText) {
  ui.overlayEyebrow.textContent = eyebrow;
  ui.overlayTitle.textContent = title;
  ui.overlayText.textContent = text;
  ui.overlayButton.textContent = buttonText;
  ui.overlay.classList.remove("hidden");
}

function hideOverlay() {
  ui.overlay.classList.add("hidden");
}

function startGame() {
  loadLevel(state.levelIndex);
  state.mode = "playing";
  hideOverlay();
}

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
    showOverlay("SURVEY SUSPENDED", "Survey Paused", "The tidepool is held in temporal stillness.", "Resume");
  } else if (state.mode === "paused") {
    state.mode = "playing";
    hideOverlay();
  }
}

function castPulse() {
  if (state.mode !== "playing" || state.cooldown > 0 || state.energy < CONFIG.pulseCost) return;

  state.energy -= CONFIG.pulseCost;
  state.cooldown = CONFIG.pulseCooldown;
  const cos = Math.cos(state.player.angle);
  const sin = Math.sin(state.player.angle);
  state.pulses.push({
    x: state.player.x + cos * 28,
    y: state.player.y + sin * 28,
    radius: 8,
    maxRadius: 230,
    angle: state.player.angle
  });
  for (let i = 0; i < 12; i++) {
    state.particles.push({
      x: state.player.x,
      y: state.player.y,
      vx: cos * (35 + Math.random() * 70) + (Math.random() - 0.5) * 40,
      vy: sin * (35 + Math.random() * 70) + (Math.random() - 0.5) * 40,
      life: 0.7
    });
  }
}

function circleHitsRock(x, y, radius) {
  return state.rocks.some(rock => Math.hypot(x - rock.x, y - rock.y) < radius + rock.r);
}

function updatePlayer(dt) {
  let dx = 0;
  let dy = 0;
  if (state.keys.ArrowLeft || state.keys.KeyA) dx--;
  if (state.keys.ArrowRight || state.keys.KeyD) dx++;
  if (state.keys.ArrowUp || state.keys.KeyW) dy--;
  if (state.keys.ArrowDown || state.keys.KeyS) dy++;

  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    state.player.angle = Math.atan2(dy, dx);

    const speed = 175;
    const nextX = state.player.x + dx * speed * dt;
    const nextY = state.player.y + dy * speed * dt;
    if (!circleHitsRock(nextX, state.player.y, state.player.r) &&
        nextX > state.player.r && nextX < canvas.width - state.player.r) state.player.x = nextX;
    if (!circleHitsRock(state.player.x, nextY, state.player.r) &&
        nextY > state.player.r && nextY < canvas.height - state.player.r) state.player.y = nextY;
  }
}

function update(dt) {
  if (state.mode !== "playing") return;

  state.environment.tidePhase += dt;
  state.cooldown = Math.max(0, state.cooldown - dt);
  state.energy = Math.min(CONFIG.maxEnergy, state.energy + CONFIG.rechargeRate * dt);
  if (!state.mouse.down && Math.hypot(state.mouse.x - state.player.x, state.mouse.y - state.player.y) > 1) {
    state.player.angle = Math.atan2(state.mouse.y - state.player.y, state.mouse.x - state.player.x);
  }
  updatePlayer(dt);

  for (const pulse of state.pulses) {
    pulse.radius += CONFIG.pulseSpeed * dt;
  }
  state.pulses = state.pulses.filter(pulse => pulse.radius < pulse.maxRadius);

  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter(particle => particle.life > 0);

  for (const source of state.sources) {
    if (!source.found) {
      const distance = Math.hypot(state.player.x - source.x, state.player.y - source.y);
      if (distance < state.player.r + 24) discoverSource(source);
    }
  }

  for (const battery of state.batteries) {
    if (!battery.collected &&
        Math.hypot(state.player.x - battery.x, state.player.y - battery.y) < state.player.r + 14) {
      battery.collected = true;
      state.energy = Math.min(CONFIG.maxEnergy, state.energy + 35);
    }
  }
  updateHud();
}

function discoverSource(source) {
  source.found = true;
  state.found++;
  for (let i = 0; i < 32; i++) {
    const angle = (i / 32) * Math.PI * 2;
    state.particles.push({
      x: source.x, y: source.y,
      vx: Math.cos(angle) * (45 + Math.random() * 80),
      vy: Math.sin(angle) * (45 + Math.random() * 80),
      life: 1.2
    });
  }

  if (state.found === state.sources.length) {
    state.mode = "levelComplete";
    if (state.levelIndex === levels.length - 1) {
      showOverlay("SURVEY COMPLETE", "Cove Resonance Restored", "Both halcyon tidepools have revealed their hidden heat.", "Survey Again");
    } else {
      showOverlay("ZONE 01 STABILIZED", "Shoal Signature Mapped", "All thermal sources recovered. Proceed to the Ember Grotto.", "Enter Grotto");
    }
  }
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#153f43");
  gradient.addColorStop(0.55, "#0d3438");
  gradient.addColorStop(1, "#09272b");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(109, 190, 178, 0.09)";
  ctx.lineWidth = 1;
  for (let y = 20; y < canvas.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(220, y - 18, 650, y + 18, canvas.width, y - 5);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(7, 25, 28, 0.18)";
  ctx.beginPath();
  ctx.ellipse(140, 470, 190, 95, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(760, 290, 170, 110, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawRocks() {
  for (const rock of state.rocks) {
    ctx.fillStyle = "#09191b";
    ctx.beginPath();
    ctx.arc(rock.x + 5, rock.y + 7, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#315052";
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(145, 238, 225, 0.12)";
    ctx.stroke();
  }
}

function drawSources() {
  for (const source of state.sources) {
    if (source.found) {
      ctx.fillStyle = "rgba(232, 198, 106, 0.16)";
      ctx.beginPath();
      ctx.arc(source.x, source.y, 30, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const pulse = 18 + Math.sin(performance.now() / 500 + source.x) * 4;
      ctx.strokeStyle = "rgba(145, 238, 225, 0.08)";
      ctx.beginPath();
      ctx.arc(source.x, source.y, pulse + 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBolometerNodes() {
  for (const node of state.bolometerNodes) {
    const phase = Math.sin(state.environment.tidePhase * 2 + node.x * 0.01);
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(state.environment.tidePhase * 0.18);
    ctx.strokeStyle = "rgba(145, 238, 225, 0.42)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-16 - phase * 2, -16 - phase * 2, 32 + phase * 4, 32 + phase * 4);
    ctx.fillStyle = "rgba(105, 214, 197, 0.13)";
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
  }
}

function drawBatteries() {
  for (const battery of state.batteries) {
    if (battery.collected) continue;
    ctx.fillStyle = "#e8c66a";
    ctx.fillRect(battery.x - 8, battery.y - 12, 16, 24);
    ctx.fillStyle = "#091b20";
    ctx.fillRect(battery.x - 5, battery.y - 8, 10, 16);
    ctx.fillStyle = "#91eee1";
    ctx.fillRect(battery.x - 3, battery.y - 6, 6, 12);
  }
}

function drawPulses() {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const pulse of state.pulses) {
    const alpha = 1 - pulse.radius / pulse.maxRadius;
    ctx.strokeStyle = `rgba(145, 238, 225, ${alpha * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(232, 198, 106, ${alpha * 0.35})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer() {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);

  ctx.fillStyle = "#09191b";
  ctx.beginPath();
  ctx.arc(3, 4, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#77bdb0";
  ctx.beginPath();
  ctx.arc(0, 0, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#b1eee1";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#d7bf72";
  ctx.beginPath();
  ctx.moveTo(13, -7);
  ctx.lineTo(26, 0);
  ctx.lineTo(13, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  ctx.fillStyle = "#e8c66a";
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.min(1, particle.life * 2);
    ctx.fillRect(particle.x - 1.5, particle.y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  drawSources();
  drawBolometerNodes();
  drawBatteries();
  drawRocks();
  drawPulses();
  drawParticles();
  drawPlayer();
}

let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}

window.addEventListener("keydown", event => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  state.keys[event.code] = true;
  if (event.code === "Space") castPulse();
  if (event.code === "KeyP" || event.code === "Escape") togglePause();
});
window.addEventListener("keyup", event => { state.keys[event.code] = false; });

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height)
  };
}

canvas.addEventListener("pointermove", event => {
  const point = getCanvasPoint(event);
  state.mouse.x = point.x;
  state.mouse.y = point.y;
  if (state.mode === "playing") {
    state.player.angle = Math.atan2(point.y - state.player.y, point.x - state.player.x);
  }
});

canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  const point = getCanvasPoint(event);
  state.mouse.x = point.x;
  state.mouse.y = point.y;
  state.mouse.down = true;
  state.player.angle = Math.atan2(point.y - state.player.y, point.x - state.player.x);
  castPulse();
});

canvas.addEventListener("pointerup", () => {
  state.mouse.down = false;
});

ui.overlayButton.addEventListener("click", () => {
  if (state.mode === "menu") {
    startGame();
  } else if (state.mode === "paused") {
    togglePause();
  } else if (state.mode === "levelComplete") {
    if (state.levelIndex === levels.length - 1) {
      state.levelIndex = 0;
      startGame();
    } else {
      loadLevel(state.levelIndex + 1);
      state.mode = "playing";
      hideOverlay();
    }
  }
});

ui.pauseButton.addEventListener("click", togglePause);

loadLevel(0);
showOverlay(
  "G0931 // HALCYON COVE",
  "Awaken the Rig",
  "Chart the sheltered tidepool and uncover every hidden thermal source.",
  "Begin Survey"
);
requestAnimationFrame(gameLoop);
