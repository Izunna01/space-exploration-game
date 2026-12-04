// input.js — keyboard and mouse, kept in one place so the game loop never
// reads the DOM directly. Clicks are queued: the loop consumes them once.
export function createInput(canvas) {
  const keys = new Set();
  const clicks = [];
  let mouseX = 0;
  let mouseY = 0;

  const keyName = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') return 'thrust';
    if (k === 'arrowdown' || k === 's') return 'brake';
    if (k === 'arrowleft' || k === 'a') return 'left';
    if (k === 'arrowright' || k === 'd') return 'right';
    if (k === ' ') return 'scan';
    if (k === 'e') return 'mine';
    return k;
  };

  window.addEventListener('keydown', (e) => {
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
    keys.add(keyName(e));
    if (e.key.toLowerCase() === 'enter') keys.add('enter');
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyName(e));
    if (e.key.toLowerCase() === 'enter') keys.delete('enter');
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = e.clientX - r.left;
    mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    clicks.push({ x: e.clientX - r.left, y: e.clientY - r.top, button: e.button });
  });

  return {
    get thrust() { return keys.has('thrust'); },
    get brake() { return keys.has('brake'); },
    get left() { return keys.has('left'); },
    get right() { return keys.has('right'); },
    get scan() { return keys.has('scan'); },
    get mine() { return keys.has('mine'); },
    get enter() { return keys.has('enter'); },
    get paused() { return keys.has('p') || keys.has('escape'); },
    get restart() { return keys.has('r'); },
    get mute() { return keys.has('m'); },
    get stationRefuel() { return keys.has('1'); },
    get stationRepair() { return keys.has('2'); },
    get stationSell() { return keys.has('3'); },
    mouse: { get x() { return mouseX; }, get y() { return mouseY; } },
    takeClicks() { return clicks.splice(0, clicks.length); },
    clearKey(name) { keys.delete(name); },
  };
}
