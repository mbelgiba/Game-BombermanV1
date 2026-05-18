/* Bomb + explosion renderer */
let bombEls = new Map();   // id → el
let expEls  = [];
let container = null;

export function initBombs(mapEl) {
  container = mapEl;
}

export function updateBombs(bombs) {
  const cell = getCellSize();
  const seen = new Set();

  for (const b of bombs) {
    const id = `${b.x}_${b.y}`;
    seen.add(id);
    if (!bombEls.has(id)) {
      const el = document.createElement('div');
      el.className = 'bomb-el';
      el.innerHTML = '<div class="bomb-body"></div>';
      container.appendChild(el);
      bombEls.set(id, el);
    }
    const el = bombEls.get(id);
    el.style.left = b.x * cell + 'px';
    el.style.top  = b.y * cell + 'px';

    // Pulse faster as timer runs out
    const body = el.querySelector('.bomb-body');
    if (body && b.timer < 60) {
      body.style.animationDuration = '0.2s';
    }
  }

  // Remove old bombs
  for (const [id, el] of bombEls) {
    if (!seen.has(id)) {
      el.remove();
      bombEls.delete(id);
    }
  }
}

export function updateExplosions(explosions) {
  const cell = getCellSize();

  // Remove old
  expEls.forEach(el => el.remove());
  expEls = [];

  for (const exp of explosions) {
    for (const c of exp.cells) {
      const el = document.createElement('div');
      const typeClass = c.type === 'center' ? 'explosion-center'
        : c.type === 'h' ? 'explosion-h'
        : c.type === 'v' ? 'explosion-v'
        : 'explosion-tip';
      el.className = `explosion-cell ${typeClass}`;
      el.style.left = c.x * cell + 'px';
      el.style.top  = c.y * cell + 'px';
      el.style.animationDuration = (exp.duration / 60).toFixed(2) + 's';
      container.appendChild(el);
      expEls.push(el);
    }
  }
}

export function clearBombs() {
  bombEls.forEach(el => el.remove());
  bombEls.clear();
  expEls.forEach(el => el.remove());
  expEls = [];
}

function getCellSize() {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell')) || 48;
}
