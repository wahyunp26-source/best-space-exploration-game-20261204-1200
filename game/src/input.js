// Astral Chart — keyboard and mouse input. Keys are tracked as a held set so
// the game loop can read them every frame; clicks set a nav target in world
// space, and the game decides what was clicked.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    thrust: false,
    turn: 0,
    brake: false,
    interactPressed: false, // E — consumed by the game once per press
    refuelHeld: false,
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    click: null, // {x, y} in canvas pixels, consumed by the game
    hover: { x: 0, y: 0 },
    demoThrust: false, // set by the screenshot staging hook
  };

  const KEY_MAP = {
    KeyW: 'thrust',
    ArrowUp: 'thrust',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'turnLeft',
    ArrowLeft: 'turnLeft',
    KeyD: 'turnRight',
    ArrowRight: 'turnRight',
    KeyF: 'refuel',
    KeyE: 'interact',
    KeyP: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
  };

  function refreshHeld() {
    input.thrust = input.keys.has('thrust') || input.demoThrust;
    input.brake = input.keys.has('brake');
    input.refuelHeld = input.keys.has('refuel');
    const left = input.keys.has('turnLeft');
    const right = input.keys.has('turnRight');
    input.turn = (right ? 1 : 0) - (left ? 1 : 0);
  }

  window.addEventListener('keydown', (event) => {
    const action = KEY_MAP[event.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(action);
    if (action === 'interact') input.interactPressed = true;
    if (action === 'pause') input.pausePressed = true;
    if (action === 'mute') input.mutePressed = true;
    if (action === 'restart') input.restartPressed = true;
    refreshHeld();
  });

  window.addEventListener('keyup', (event) => {
    const action = KEY_MAP[event.code];
    if (!action) return;
    input.keys.delete(action);
    refreshHeld();
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
    refreshHeld();
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.hover.x = event.clientX - rect.left;
    input.hover.y = event.clientY - rect.top;
  });

  return input;
}
