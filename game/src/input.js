// input.js — keyboard and mouse, and nothing else.
// One job: turn key presses and clicks into a clean input state the loop
// reads once a frame. Edge-triggered actions (scan, pause, dock) are
// consumed by main.js so one press never fires twice.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    scanPressed: false,
    chartPressed: false,
    pausePressed: false,
    dockPressed: false,
    mutePressed: false,
    startPressed: false,
    restartPressed: false,
    // Mouse in canvas pixels, plus the last click for nav targeting.
    mouseX: 0,
    mouseY: 0,
    clickX: null,
    clickY: null,
    clicked: false,
    keys: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'brake',
};

export function bindInput(input, canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) onFirstGesture();
    }
  };

  window.addEventListener('keydown', (e) => {
    gesture();
    if (e.code === 'Space') e.preventDefault();
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      input.keys.add(e.code);
    }
    if (e.repeat) return;
    if (e.code === 'KeyE') input.scanPressed = true;
    if (e.code === 'KeyC') input.chartPressed = true;
    if (e.code === 'KeyP' || e.code === 'Escape') input.pausePressed = true;
    if (e.code === 'KeyF') input.dockPressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
    if (e.code === 'Enter') input.startPressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
  });

  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input.keys.delete(e.code);
      // Only release when no twin key still holds the direction.
      const twins = { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'] };
      if (!twins[dir].some((code) => input.keys.has(code))) input[dir] = false;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });

  canvas.addEventListener('mousedown', (e) => {
    gesture();
    const rect = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.clicked = true;
  });

  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.brake = false;
    input.keys.clear();
  });
}

// Clear the edge-triggered flags after the loop has read them.
export function consumeEdges(input) {
  input.scanPressed = false;
  input.chartPressed = false;
  input.pausePressed = false;
  input.dockPressed = false;
  input.mutePressed = false;
  input.startPressed = false;
  input.restartPressed = false;
  input.clicked = false;
  input.clickX = null;
  input.clickY = null;
}
