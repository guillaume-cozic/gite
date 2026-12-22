// Commandes tactiles : manette pour marcher, glisser pour regarder, deux doigts pour déplacer la vue en survol.

// Oriente le regard en marche : un doigt glissé sur la scène entraîne l'image avec lui.
function lookByDrag(canvas, walk, active) {
  let id = null, x = 0, y = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!active() || id !== null) return;
    id = e.pointerId;
    x = e.clientX;
    y = e.clientY;
    canvas.setPointerCapture(id);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id || !active()) return;
    walk.rotation.y += (e.clientX - x) / 220; // repère main droite : angle qui augmente = regard vers la gauche
    walk.rotation.x = Math.max(-1.4, Math.min(1.4, walk.rotation.x - (e.clientY - y) / 220));
    x = e.clientX;
    y = e.clientY;
  });
  const end = (e) => { if (e.pointerId === id) id = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

// Manette : renvoie un vecteur { x, y } entre -1 et 1 (y positif = avancer), mis à jour en continu.
function joystick(pad) {
  const knob = pad.firstElementChild, v = { x: 0, y: 0 };
  let id = null;
  const move = (e) => {
    const r = pad.getBoundingClientRect(), max = r.width * 0.36;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const k = Math.min(1, max / (Math.hypot(dx, dy) || 1));
    dx *= k;
    dy *= k;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const live = Math.hypot(dx, dy) > max * 0.15; // petite zone morte au centre
    v.x = live ? dx / max : 0;
    v.y = live ? -dy / max : 0;
  };
  const release = () => {
    id = null;
    v.x = v.y = 0;
    knob.style.transform = '';
  };
  pad.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId;
    pad.setPointerCapture(id);
    move(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, (e) => { if (e.pointerId === id) release(); });
  }
  window.addEventListener('blur', release);
  return v;
}

// Survol : le pincement est géré par le moteur ; ici, le milieu des deux doigts fait glisser le point visé.
function panByTwoFingers(canvas, active, pan) {
  const fingers = new Map();
  const mid = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  canvas.addEventListener('pointerdown', (e) => fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }));
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const before = fingers.size === 2 && mid();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!before || !active()) return;
    const after = mid();
    pan(after.x - before.x, after.y - before.y);
  });
  const end = (e) => fingers.delete(e.pointerId);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

export function touchControls({ scene, canvas, pad, walk, orbit, pace, pan }) {
  const walking = () => scene.activeCamera === walk;
  walk.inputs.removeByType('FreeCameraTouchInput'); // les gestes d'origine font avancer et tourner en même temps
  walk.inputs.removeByType('FreeCameraMouseInput');
  lookByDrag(canvas, walk, walking);
  panByTwoFingers(canvas, () => scene.activeCamera === orbit, pan);
  const stick = joystick(pad);
  scene.onBeforeCameraRenderObservable.add(() => {
    if (!walking() || (!stick.x && !stick.y)) return;
    const ms = Math.min(100, scene.getEngine().getDeltaTime());
    // Même dosage que les touches du clavier ; manette poussée à fond, on marche d'un bon pas.
    const step = pace * 1.7 * Math.sqrt((ms * ms) / 1e5);
    const f = walk.getForwardRay(1).direction;
    const l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l;
    walk.cameraDirection.addInPlaceFromFloats((fx * stick.y - fz * stick.x) * step, 0, (fz * stick.y + fx * stick.x) * step);
  });
}
