/* Main App — screen router, network setup, PWA registration */
import { network } from './network.js';
import { showMainMenu, showHowToPlay } from './screens/mainMenu.js';
import { showLobby } from './screens/lobbyScreen.js';
import { showGameScreen } from './screens/gameScreen.js';
import { showResults } from './screens/resultsScreen.js';

// ── State ─────────────────────────────────────────────────────────────────
let myPlayerIds = [];
let myLocalCount = 1;
let myNickname   = '';
let currentScreen = 'menu';

// ── Screen management ─────────────────────────────────────────────────────
function setScreen(name) {
  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(`screen-${name}`);
  if (target) target.classList.add('active');
  currentScreen = name;
}

// ── Connect to WebSocket ───────────────────────────────────────────────────
function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const url   = `${proto}://${location.host}`;
  network.connect(url);
}

// ── Nickname prompt ────────────────────────────────────────────────────────
function promptNickname(localCount) {
  // Overlay modal for nickname entry
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position:fixed;inset:0;z-index:1000;
    background:rgba(10,10,15,0.95);
    display:flex;align-items:center;justify-content:center;
    backdrop-filter:blur(8px);
  `;
  overlay.innerHTML = `
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:16px;padding:40px;width:min(420px,90vw);text-align:center;">
      <div style="font-family:var(--font-px);font-size:16px;color:var(--p1);margin-bottom:8px;">ENTER NICKNAME</div>
      <div style="color:var(--muted);font-size:13px;margin-bottom:24px;">
        ${localCount === 2 ? 'Playing locally with 2 players (WASD + Arrow keys)' : 'Playing online via IP'}
      </div>
      <input id="nick-input" type="text" maxlength="20" placeholder="YourName"
        style="width:100%;background:var(--bg3);border:1px solid var(--border);color:var(--text);
               padding:14px 18px;border-radius:10px;font-size:16px;outline:none;font-family:var(--font-ui);
               text-align:center;margin-bottom:16px;"
        value="${myNickname || ''}">
      <button id="nick-confirm" class="btn btn-primary" style="width:100%;font-size:14px;padding:14px;">
        JOIN GAME
      </button>
    </div>
  `;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('#nick-input');
  input.focus();
  input.select();

  const confirm = () => {
    const nick = input.value.trim() || `Player${Math.floor(Math.random()*999)}`;
    myNickname   = nick;
    myLocalCount = localCount;
    overlay.remove();
    joinGame(nick, localCount);
  };

  overlay.querySelector('#nick-confirm').onclick = confirm;
  input.addEventListener('keydown', e => { if (e.key === 'Enter') confirm(); });
  // Style input focus
  input.addEventListener('focus', () => input.style.borderColor = 'var(--p1)');
  input.addEventListener('blur',  () => input.style.borderColor = 'var(--border)');
}

// ── Join game ──────────────────────────────────────────────────────────────
function showConnecting() {
  setScreen('lobby');
  document.getElementById('screen-lobby').innerHTML = `
    <div style="text-align:center;">
      <div style="font-family:var(--font-px);font-size:24px;color:var(--p1);margin-bottom:16px;">💣</div>
      <div style="font-family:var(--font-px);font-size:14px;color:var(--text);margin-bottom:8px;">CONNECTING...</div>
      <div style="color:var(--muted);font-size:13px;">Joining game server, please wait...</div>
    </div>
  `;
}

function joinGame(nickname, localCount) {
  showConnecting();

  const doJoin = () => {
    network.send({ type: 'JOIN', nickname, localCount });
  };

  const offJoined = network.on('JOINED', (data) => {
    offJoined();
    myPlayerIds  = data.playerIds;
    myLocalCount = localCount;
    // Now show the real lobby — only once
    setScreen('lobby');
    showLobby(myPlayerIds, myLocalCount, onGameStart);
  });

  if (network.connected) {
    doJoin();
  } else {
    const offConn = network.on('connected', () => {
      offConn();
      doJoin();
    });
  }
}

// ── Game flow callbacks ────────────────────────────────────────────────────
function onGameStart() {
  setScreen('game');
  showGameScreen(myPlayerIds, myLocalCount, onGameOver);
}

function onGameOver(data) {
  setScreen('results');
  showResults(
    data,
    myPlayerIds,
    onPlayAgain,
    onMainMenu
  );
}

function onPlayAgain() {
  joinGame(myNickname, myLocalCount);
}

function onMainMenu() {
  network.disconnect();
  myPlayerIds  = [];
  myNickname   = '';
  setScreen('menu');
  renderMenu();
}

// ── Main menu render ───────────────────────────────────────────────────────
function renderMenu() {
  showMainMenu(
    (localCount) => {
      if (!network.connected) connectWS();
      promptNickname(localCount);
    },
    () => showHowToPlay(() => renderMenu())
  );
}

// ── Boot ───────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setScreen('menu');
  renderMenu();

  // Pre-connect WebSocket
  connectWS();

  // PWA Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
});
