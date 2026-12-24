// Keyboard, mouse and touch input, gathered into one state object.

export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouseX: 0, mouseY: 0, mouseDown: false, clicked: false,
  touchMove: null, touchButtons: new Set(),
};

export function initInput(canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => { if (!gestured) { gestured = true; onFirstGesture(); } };
  window.addEventListener("keydown", (e) => {
    gesture();
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener("keyup", (e) => input.keys.delete(e.key.toLowerCase()));
  canvas.addEventListener("mousemove", (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; });
  canvas.addEventListener("mousedown", (e) => {
    gesture();
    input.mouseX = e.clientX; input.mouseY = e.clientY;
    input.mouseDown = true; input.clicked = true;
  });
  window.addEventListener("mouseup", () => { input.mouseDown = false; });
  canvas.addEventListener("touchstart", (e) => {
    gesture();
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.45) input.touchMove = { id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
      else input.touchButtons.add(t.identifier);
    }
    input.clicked = true;
    input.mouseX = e.changedTouches[0].clientX; input.mouseY = e.changedTouches[0].clientY;
  }, { passive: true });
  canvas.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (input.touchMove && t.identifier === input.touchMove.id) {
        input.touchMove.dx = t.clientX - input.touchMove.sx;
        input.touchMove.dy = t.clientY - input.touchMove.sy;
      }
    }
  }, { passive: true });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (input.touchMove && t.identifier === input.touchMove.id) input.touchMove = null;
      input.touchButtons.delete(t.identifier);
    }
  };
  canvas.addEventListener("touchend", endTouch);
  canvas.addEventListener("touchcancel", endTouch);
}

export function moveVector() {
  let x = 0, y = 0;
  const k = input.keys;
  if (k.has("a") || k.has("arrowleft")) x -= 1;
  if (k.has("d") || k.has("arrowright")) x += 1;
  if (k.has("w") || k.has("arrowup")) y -= 1;
  if (k.has("s") || k.has("arrowdown")) y += 1;
  if (input.touchMove) {
    const { dx, dy } = input.touchMove;
    const len = Math.hypot(dx, dy);
    if (len > 12) { x = dx / len; y = dy / len; }
  }
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

export function endFrame() {
  input.pressed.clear();
  input.clicked = false;
}
