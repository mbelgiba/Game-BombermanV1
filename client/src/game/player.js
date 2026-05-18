/* Player renderer — 4 pre-created player elements, positioned via CSS transform */
let players = [];
let mapEl = null;

const COLORS = ['#ff6b35','#00d4ff','#a8ff3e','#ff3eb5'];

export function initPlayers(container) {
  mapEl = container;
  players = [];
  for (let i = 0; i < 4; i++) {
    const el = document.createElement('div');
    el.className = 'player-el';
    el.id = `player-${i}`;
    el.style.display = 'none';
    el.innerHTML = `
      <div class="player-body" style="background:radial-gradient(circle at 35% 35%, ${lighten(COLORS[i])}, ${COLORS[i]});border-color:${COLORS[i]};">
        <div class="player-face">
          <div class="player-eye"></div>
          <div class="player-eye"></div>
        </div>
      </div>
      <div class="player-lives" id="player-lives-${i}"></div>
      <div class="player-name-tag" id="player-name-${i}"></div>
    `;
    container.appendChild(el);
    players.push(el);
  }
}

export function updatePlayers(playerStates, myPlayerIds = []) {
  for (const p of playerStates) {
    const el = players[p.id];
    if (!el) continue;

    if (!p.alive) {
      el.style.display = 'none';
      continue;
    }
    el.style.display = 'flex';

    const cell = getCellSize();
    el.style.left = p.x * cell + 'px';
    el.style.top  = p.y * cell + 'px';

    // Classes
    let cls = 'player-el';
    if (p.moving)     cls += ' moving';
    if (p.invincible) cls += ' invincible';
    cls += ` direction-${p.direction || 'down'}`;
    el.className = cls;

    // Lives
    const livesEl = el.querySelector(`#player-lives-${p.id}`);
    if (livesEl) livesEl.textContent = '❤️'.repeat(Math.max(0, p.lives));

    // Name
    const nameEl = el.querySelector(`#player-name-${p.id}`);
    if (nameEl) {
      nameEl.textContent = p.nickname;
      nameEl.style.color = p.color || COLORS[p.id];
    }

    // Highlight local player
    if (myPlayerIds.includes(p.id)) {
      el.style.zIndex = '15';
    } else {
      el.style.zIndex = '10';
    }
  }
}

function lighten(hex) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgb(${Math.min(255,r+80)},${Math.min(255,g+80)},${Math.min(255,b+80)})`;
}

function getCellSize() {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell')) || 48;
}
