/* Lobby Screen — player slots, countdown, chat, mode selection */
import { network } from '../network.js';
import { sound } from '../soundManager.js';

let chatLog = [];
let currentMode = 'classic';

const MODE_INFO = {
  classic:   { icon:'🏆', name:'CLASSIC',   desc:'Last man standing' },
  score:     { icon:'⭐', name:'SCORE',     desc:'Most points in 3 min' },
  territory: { icon:'🏰', name:'TERRITORY', desc:'Claim the most land' },
};

export function showLobby(playerIds, localCount, onGameStart) {
  const el = document.getElementById('screen-lobby');
  el.innerHTML = `
    <div class="particles" id="lobby-particles"></div>
    <div class="lobby-wrap" style="position:relative;z-index:1;">
      <div class="lobby-header">
        <div class="lobby-title">💣 GAME LOBBY</div>
        <div class="lobby-subtitle">Waiting for players... Share your IP to invite friends!</div>
      </div>

      <!-- Player slots -->
      <div class="glass-card">
        <div class="section-title">PLAYERS</div>
        <div class="player-slots" id="player-slots">
          ${[0,1,2,3].map(i => slotHTML(i)).join('')}
        </div>
        <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;">
          <button class="btn btn-secondary" id="btn-add-bot" style="font-size:10px;padding:10px 16px;">🤖 ADD BOT</button>
          <button class="btn btn-secondary" id="btn-remove-bot" style="font-size:10px;padding:10px 16px;">➖ REMOVE BOT</button>
          <button class="btn btn-primary"   id="btn-start-now" style="font-size:10px;padding:10px 16px;margin-left:auto;">▶ START NOW</button>
        </div>
      </div>

      <!-- Mode + Countdown -->
      <div class="glass-card" style="display:flex;flex-direction:column;gap:16px;">
        <div>
          <div class="section-title">GAME MODE</div>
          <div class="mode-cards">
            ${Object.entries(MODE_INFO).map(([k,v]) => `
              <div class="mode-card${k===currentMode?' selected':''}" data-mode="${k}">
                <div class="mode-icon">${v.icon}</div>
                <div class="mode-name">${v.name}</div>
                <div class="mode-desc">${v.desc}</div>
              </div>`).join('')}
          </div>
        </div>

        <div id="countdown-area" style="display:none;text-align:center;">
          <div class="section-title">STARTING IN</div>
          <div class="countdown-ring">
            <svg width="80" height="80" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="34"/>
              <circle class="progress" cx="40" cy="40" r="34" id="countdown-ring-path"
                stroke-dasharray="213.6" stroke-dashoffset="0"/>
            </svg>
            <div class="countdown-num" id="countdown-num">10</div>
          </div>
        </div>

        <div id="wait-status" style="text-align:center;color:var(--muted);font-size:12px;">
          Waiting for 2+ players to auto-start (20s) or press START NOW
        </div>
      </div>

      <!-- Chat -->
      <div class="glass-card" style="grid-column:1/-1;">
        <div class="section-title">CHAT</div>
        <div class="chat-area">
          <div class="chat-messages" id="lobby-chat"></div>
          <div class="chat-input-row">
            <input class="chat-input" id="chat-input" type="text" placeholder="Type a message..." maxlength="200">
            <button class="btn btn-secondary" id="btn-send-chat" style="padding:8px 16px;font-size:11px;">SEND</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // Particles
  spawnSmallParticles();

  // Mode selection
  document.querySelectorAll('.mode-card').forEach(card => {
    card.onclick = () => {
      currentMode = card.dataset.mode;
      document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      network.send({ type: 'MODE_SELECT', mode: currentMode });
    };
  });

  // Buttons
  document.getElementById('btn-add-bot').onclick    = () => network.send({ type: 'ADD_BOT' });
  document.getElementById('btn-remove-bot').onclick = () => network.send({ type: 'REMOVE_BOT' });
  document.getElementById('btn-start-now').onclick  = () => network.send({ type: 'START_GAME' });

  // Chat
  const chatInput = document.getElementById('chat-input');
  const sendChat = () => {
    const text = chatInput.value.trim();
    if (!text) return;
    network.send({ type: 'CHAT', text });
    chatInput.value = '';
  };
  document.getElementById('btn-send-chat').onclick = sendChat;
  chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

  // Network handlers
  const offLobby  = network.on('LOBBY_STATE',  (d) => updateLobbyUI(d, playerIds));
  const offCDwn   = network.on('COUNTDOWN',    (d) => updateCountdown(d.count));
  const offChat   = network.on('CHAT',         (d) => appendChat(d.nickname, d.text));
  const offStart  = network.on('GAME_START',   () => {
    offLobby(); offCDwn(); offChat(); offStart();
    onGameStart();
  });
}

function slotHTML(i) {
  const colors = ['var(--p1)','var(--p2)','var(--p3)','var(--p4)'];
  return `<div class="player-slot" id="slot-${i}" style="--slot-color:${colors[i]}">
    <div class="slot-avatar" id="slot-avatar-${i}">👤</div>
    <div>
      <div class="slot-name slot-empty" id="slot-name-${i}">Waiting...</div>
      <div class="slot-badge" id="slot-badge-${i}">EMPTY</div>
    </div>
  </div>`;
}

const AVATARS = ['🧑','👩','🧒','👴'];
const COLORS  = ['var(--p1)','var(--p2)','var(--p3)','var(--p4)'];

function updateLobbyUI(data, myIds) {
  const { players, total } = data;

  // Update mode if changed
  if (data.mode && data.mode !== currentMode) {
    currentMode = data.mode;
    document.querySelectorAll('.mode-card').forEach(c => {
      c.classList.toggle('selected', c.dataset.mode === currentMode);
    });
  }

  for (let i = 0; i < 4; i++) {
    const p = players.find(p => p.slot === i);
    const slot   = document.getElementById(`slot-${i}`);
    const avatar = document.getElementById(`slot-avatar-${i}`);
    const name   = document.getElementById(`slot-name-${i}`);
    const badge  = document.getElementById(`slot-badge-${i}`);
    if (!slot) continue;

    if (p) {
      slot.className = `player-slot ${p.isBot ? 'bot' : 'filled'}`;
      slot.style.setProperty('--slot-color', p.isBot ? 'var(--p3)' : COLORS[i]);
      avatar.textContent = p.isBot ? '🤖' : AVATARS[i];
      name.textContent   = p.nickname;
      name.className     = 'slot-name';
      badge.textContent  = p.isBot ? 'BOT' : (myIds.includes(i) ? 'YOU' : 'ONLINE');
    } else {
      slot.className = 'player-slot';
      avatar.textContent = '👤';
      name.textContent   = 'Waiting...';
      name.className     = 'slot-name slot-empty';
      badge.textContent  = 'EMPTY';
    }
  }

  const status = document.getElementById('wait-status');
  if (status) {
    status.textContent = total >= 2
      ? `${total} player${total>1?'s':''} ready. Game starts in 20s or press START NOW`
      : 'Need at least 2 players to start. Add bots or wait for friends!';
  }
}

function updateCountdown(count) {
  sound.countdown();
  const area = document.getElementById('countdown-area');
  const num  = document.getElementById('countdown-num');
  const ring = document.getElementById('countdown-ring-path');
  const wait = document.getElementById('wait-status');
  if (area) area.style.display = 'block';
  if (wait) wait.style.display = 'none';
  if (num)  num.textContent = count;
  if (ring) {
    const dashTotal = 213.6;
    ring.style.strokeDashoffset = dashTotal * (1 - count / 10);
  }
  if (count === 0) sound.countdownGo();
}

function appendChat(nickname, text) {
  sound.chat();
  chatLog.push({ nickname, text });
  if (chatLog.length > 50) chatLog.shift();
  const el = document.getElementById('lobby-chat');
  if (!el) return;
  const msg = document.createElement('div');
  msg.className = 'chat-msg';
  msg.innerHTML = `<span class="who" style="color:var(--p2)">${escHtml(nickname)}:</span>${escHtml(text)}`;
  el.appendChild(msg);
  el.scrollTop = el.scrollHeight;
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function spawnSmallParticles() {
  const c = document.getElementById('lobby-particles');
  if (!c) return;
  for (let i = 0; i < 12; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.cssText = `width:8px;height:8px;left:${Math.random()*100}%;animation-duration:${8+Math.random()*8}s;animation-delay:${-Math.random()*10}s;background:${['#ff6b35','#00d4ff','#a8ff3e','#ff3eb5'][i%4]};`;
    c.appendChild(p);
  }
}
