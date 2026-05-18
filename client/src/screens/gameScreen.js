/* Game Screen — HUD + map container */
import { network } from '../network.js';
import { initRenderer, receiveState, stopRenderer } from '../renderer.js';
import { inputHandler } from '../inputHandler.js';
import { sound } from '../soundManager.js';

export function showGameScreen(playerIds, localCount, onGameOver) {
  const el = document.getElementById('screen-game');

  el.innerHTML = `
    <div class="game-layout">
      <!-- Left HUD: player cards -->
      <div class="game-hud-left" id="hud-left">
        <div class="hud-title">PLAYERS</div>
        <div id="hud-players"></div>
        <div style="margin-top:auto;">
          <div class="hud-title">MODE</div>
          <div id="hud-mode" class="glass-card" style="text-align:center;font-family:var(--font-px);font-size:10px;padding:10px;color:var(--p2);">-</div>
        </div>
      </div>

      <!-- Center: map -->
      <div class="game-center">
        <div id="map-container" style="position:relative;"></div>
      </div>

      <!-- Right HUD: scores + chat -->
      <div class="game-hud-right" id="hud-right">
        <div class="hud-title">SCORES</div>
        <div id="hud-scores" class="glass-card" style="padding:12px;"></div>

        <div id="hud-timer-wrap" style="display:none;">
          <div class="hud-title" style="margin-top:8px;">TIME</div>
          <div id="hud-timer" class="game-timer">3:00</div>
        </div>

        <div style="margin-top:auto;">
          <div class="hud-title">CHAT</div>
          <div class="chat-messages" id="game-chat" style="height:140px;"></div>
          <div class="chat-input-row" style="margin-top:6px;">
            <input class="chat-input" id="game-chat-input" type="text" placeholder="Chat..." maxlength="100" style="font-size:11px;">
            <button class="btn btn-secondary" id="btn-game-chat" style="padding:6px 10px;font-size:10px;">→</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // Init renderer
  initRenderer(document.getElementById('map-container'), playerIds);

  // Init input
  inputHandler.start(playerIds, localCount);

  // Network handlers
  let lastPlayers = null;
  const offState = network.on('GAME_STATE', (state) => {
    receiveState(state);
    // Build player cards on first state
    if (!lastPlayers) {
      buildPlayerCards(state.players, playerIds);
      updateMode(state.mode);
      if (state.timer !== null) {
        document.getElementById('hud-timer-wrap').style.display = 'block';
      }
    }
    updateScores(state);
    lastPlayers = state.players;
  });

  const offOver = network.on('GAME_OVER', (data) => {
    offState(); offOver(); offChat();
    inputHandler.stop();
    stopRenderer();
    onGameOver(data);
  });

  // Chat
  const chatInput = document.getElementById('game-chat-input');
  const sendChat = () => {
    const text = chatInput.value.trim();
    if (!text) return;
    network.send({ type: 'CHAT', text });
    chatInput.value = '';
  };
  document.getElementById('btn-game-chat').onclick = sendChat;
  chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });
  const offChat = network.on('CHAT', (d) => {
    const el = document.getElementById('game-chat');
    if (!el) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg';
    msg.innerHTML = `<span class="who" style="color:var(--p2);font-size:10px;">${esc(d.nickname)}:</span><span style="font-size:11px;">${esc(d.text)}</span>`;
    el.appendChild(msg);
    el.scrollTop = el.scrollHeight;
    sound.chat();
  });
}

function buildPlayerCards(players, myIds) {
  const container = document.getElementById('hud-players');
  if (!container) return;
  container.innerHTML = players.map(p => `
    <div class="player-card alive" id="hud-card-${p.id}" style="--pc:${p.color}">
      <div class="pc-name" style="color:${p.color}">${esc(p.nickname)}${myIds.includes(p.id) ? ' <span style="color:var(--muted);font-size:10px;">(YOU)</span>' : ''}</div>
      <div class="pc-lives" id="hud-lives-${p.id}">❤️❤️❤️</div>
      <div class="pc-stats" id="hud-stats-${p.id}">
        <span class="pc-stat">💣×1</span>
        <span class="pc-stat">🔥×2</span>
        <span class="pc-stat">⚡3</span>
      </div>
    </div>
  `).join('');
}

function updateMode(mode) {
  const el = document.getElementById('hud-mode');
  if (!el) return;
  const icons = { classic:'🏆 CLASSIC', score:'⭐ SCORE', territory:'🏰 TERRITORY' };
  el.textContent = icons[mode] || mode;
}

function updateScores(state) {
  const el = document.getElementById('hud-scores');
  if (!el) return;
  const sorted = [...state.players].sort((a,b) => (state.scores[b.id]||0) - (state.scores[a.id]||0));
  el.innerHTML = sorted.map(p => `
    <div class="score-row">
      <span style="color:${p.color};font-weight:600;">${esc(p.nickname)}</span>
      <span class="score-val" id="hud-score-${p.id}">${state.scores[p.id]||0}</span>
    </div>
  `).join('');
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
