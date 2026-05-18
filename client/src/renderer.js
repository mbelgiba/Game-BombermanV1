/* Main renderer — requestAnimationFrame loop, batches all DOM updates */
import { initMap, updateMap } from './game/map.js';
import { initPlayers, updatePlayers } from './game/player.js';
import { initBombs, updateBombs, updateExplosions, clearBombs } from './game/bomb.js';
import { initPowerUps, updatePowerUps, clearPowerUps } from './game/powerUp.js';
import { sound } from './soundManager.js';

let gameState  = null;
let prevState  = null;
let rafId      = null;
let mapEl      = null;
let myPlayerIds = [];

export function initRenderer(container, playerIds) {
  myPlayerIds = playerIds;
  container.innerHTML = '';

  mapEl = initMap(container);
  initPlayers(mapEl);
  initBombs(mapEl);
  initPowerUps(mapEl);

  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(renderLoop);
}

export function receiveState(state) {
  // Detect events by comparing with previous state
  if (prevState && state) {
    // Explosion sound
    if (state.explosions.length > (prevState.explosions?.length || 0)) {
      sound.explosion();
    }
    // Power-up collected
    if (state.powerUps.length < (prevState.powerUps?.length || 0)) {
      sound.powerUp();
    }
    // Player death
    for (const p of state.players) {
      const prev = prevState.players?.find(pp => pp.id === p.id);
      if (prev && prev.alive && !p.alive) sound.playerDeath();
    }
    // Bomb placed
    if (state.bombs.length > (prevState.bombs?.length || 0)) {
      sound.placeBomb();
    }
  }

  prevState = gameState;
  gameState = state;
}

function renderLoop() {
  if (gameState) {
    updateMap(gameState.map);
    updatePlayers(gameState.players, myPlayerIds);
    updateBombs(gameState.bombs);
    updateExplosions(gameState.explosions);
    updatePowerUps(gameState.powerUps);
    updateHUD(gameState);
  }
  rafId = requestAnimationFrame(renderLoop);
}

function updateHUD(state) {
  // Timer
  const timerEl = document.getElementById('hud-timer');
  if (timerEl && state.timer !== null) {
    const secs = Math.ceil(state.timer / 60);
    const m = Math.floor(secs / 60).toString().padStart(2,'0');
    const s = (secs % 60).toString().padStart(2,'0');
    timerEl.textContent = `${m}:${s}`;
    timerEl.className = `game-timer${secs <= 30 ? ' urgent' : ''}`;
  }

  // Scores
  for (const p of state.players) {
    const scoreEl = document.getElementById(`hud-score-${p.id}`);
    if (scoreEl) scoreEl.textContent = state.scores[p.id] || 0;
    const cardEl = document.getElementById(`hud-card-${p.id}`);
    if (cardEl) {
      cardEl.className = `player-card ${p.alive ? 'alive' : 'dead'}`;
      cardEl.style.setProperty('--pc', p.color);
      const livesEl = cardEl.querySelector('.pc-lives');
      if (livesEl) livesEl.textContent = p.alive ? '❤️'.repeat(Math.max(0,p.lives)) : '💀';
      const statsEl = cardEl.querySelector('.pc-stats');
      if (statsEl) statsEl.innerHTML = `
        <span class="pc-stat">💣×${p.maxBombs}</span>
        <span class="pc-stat">🔥×${p.flameRange}</span>
        <span class="pc-stat">⚡${p.speed}</span>
      `;
    }
  }
}

export function stopRenderer() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  clearBombs();
  clearPowerUps();
  gameState = null;
  prevState = null;
}
