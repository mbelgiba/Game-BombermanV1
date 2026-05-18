/* Power-up renderer */
let puEls = new Map();
let container = null;

const ICONS = { bombs: '💣', flames: '🔥', speed: '⚡' };
const CLASSES = { bombs: 'powerup-bombs', flames: 'powerup-flames', speed: 'powerup-speed' };

export function initPowerUps(mapEl) { container = mapEl; }

export function updatePowerUps(powerUps) {
  const cell = getCellSize();
  const seen = new Set();

  for (const pu of powerUps) {
    const id = pu.id || `${pu.x}_${pu.y}`;
    seen.add(id);
    if (!puEls.has(id)) {
      const el = document.createElement('div');
      el.className = 'powerup-el';
      el.innerHTML = `<div class="powerup-icon ${CLASSES[pu.type] || ''}">${ICONS[pu.type] || '⭐'}</div>`;
      container.appendChild(el);
      puEls.set(id, el);
    }
    const el = puEls.get(id);
    el.style.left = pu.x * cell + 'px';
    el.style.top  = pu.y * cell + 'px';
  }

  for (const [id, el] of puEls) {
    if (!seen.has(id)) { el.remove(); puEls.delete(id); }
  }
}

export function clearPowerUps() {
  puEls.forEach(el => el.remove());
  puEls.clear();
}

function getCellSize() {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell')) || 48;
}
