import { THEMES } from './themes.js';
import { FlowScene } from './flow.js';
import { ShaderScene, SHADER_PRESETS } from './shader.js';
import { AudioScene } from './audio.js';
import { BoidsScene } from './boids.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

// WebGL needs its own canvas — a canvas can only hold one context type.
const glCanvas = document.createElement('canvas');
glCanvas.id = 'gl-stage';
glCanvas.style.cssText =
  'position:fixed;inset:0;width:100%;height:100%;display:none;touch-action:none;';
document.body.insertBefore(glCanvas, canvas);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  theme: THEMES[0],
  intensity: 0.55,
  speed: reducedMotion ? 0.45 : 1,
  reducedMotion,
  pointer: { x: innerWidth / 2, y: innerHeight / 2, active: false, down: false },
};

const scenes = {
  flow: new FlowScene(state),
  shader: new ShaderScene(state, glCanvas),
  audio: new AudioScene(state),
  boids: new BoidsScene(state),
};

const SCENE_INFO = {
  flow: { name: 'flow field', hint: 'drag to stir the current' },
  shader: { name: 'fragment shader', hint: 'hand-written glsl, move to bend it' },
  audio: { name: 'generative audio', hint: 'synth beat + fft visuals, pointer height is volume' },
  boids: { name: 'boids + gravity', hint: 'click to drop a well, drag wells, double-click removes' },
};

let mode = 'flow';
let paused = false;
let width = 0;
let height = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  width = window.innerWidth;
  height = window.innerHeight;
  for (const c of [canvas, glCanvas]) {
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const scene of Object.values(scenes)) {
    if (scene.resize) scene.resize(width, height, dpr);
  }
  paintBackground();
}

function paintBackground() {
  const [r, g, b] = state.theme.bg;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, width, height);
}

// ---------- UI wiring ----------

const sceneName = document.getElementById('scene-name');
const sceneHint = document.getElementById('scene-hint');
const actionsEl = document.getElementById('scene-actions');
const hero = document.getElementById('hero');

function actionButton(label, onClick, isOn) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  if (isOn) btn.classList.add('is-on');
  btn.addEventListener('click', () => onClick(btn));
  return btn;
}

function buildActions() {
  actionsEl.innerHTML = '';
  if (mode === 'shader') {
    SHADER_PRESETS.forEach((preset, i) => {
      actionsEl.appendChild(
        actionButton(preset.name, () => {
          scenes.shader.setPreset(i);
          buildActions();
        }, scenes.shader.preset === i)
      );
    });
  } else if (mode === 'audio') {
    actionsEl.appendChild(
      actionButton(scenes.audio.playing ? 'stop the beat' : 'play the beat', async () => {
        await scenes.audio.toggle();
        buildActions();
      }, scenes.audio.playing)
    );
  } else if (mode === 'boids') {
    actionsEl.appendChild(actionButton('add well', () => scenes.boids.addWell()));
    actionsEl.appendChild(actionButton('scatter', () => scenes.boids.scatter()));
  } else {
    actionsEl.appendChild(actionButton('reseed', () => {
      scenes.flow.particles = [];
      scenes.flow.resize(width, height);
      paintBackground();
    }));
  }
}

function setMode(next) {
  if (!scenes[next]) return;
  mode = next;
  document.querySelectorAll('.mode').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mode === mode);
  });
  sceneName.textContent = SCENE_INFO[mode].name;
  sceneHint.textContent = SCENE_INFO[mode].hint;
  glCanvas.style.display = mode === 'shader' ? 'block' : 'none';
  canvas.style.visibility = mode === 'shader' ? 'hidden' : 'visible';
  if (mode !== 'shader') paintBackground();
  buildActions();
}

document.querySelectorAll('.mode').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

document.getElementById('intensity').addEventListener('input', (e) => {
  state.intensity = e.target.value / 100;
});

const speedInput = document.getElementById('speed');
speedInput.value = String(Math.round(state.speed * 100));
speedInput.addEventListener('input', (e) => {
  state.speed = e.target.value / 100;
});

document.getElementById('theme').addEventListener('change', (e) => {
  state.theme = THEMES[Number(e.target.value)] || THEMES[0];
  document.documentElement.style.setProperty('--accent', state.theme.accent);
  paintBackground();
});

const fpsEl = document.getElementById('fps');
function toggleFps() {
  fpsEl.hidden = !fpsEl.hidden;
}

function toggleUi() {
  document.body.classList.toggle('ui-hidden');
}

document.getElementById('hide-ui').addEventListener('click', toggleUi);

window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  const order = ['flow', 'shader', 'audio', 'boids'];
  if (e.key >= '1' && e.key <= '4') setMode(order[Number(e.key) - 1]);
  else if (e.key === ' ') {
    e.preventDefault();
    paused = !paused;
  } else if (e.key.toLowerCase() === 'f') toggleFps();
  else if (e.key.toLowerCase() === 'h') toggleUi();
});

// ---------- pointer ----------

let interacted = false;
function onPointerMove(e) {
  state.pointer.x = e.clientX;
  state.pointer.y = e.clientY;
  state.pointer.active = true;
  if (!interacted) {
    interacted = true;
    hero.classList.add('is-gone');
  }
  if (mode === 'boids') scenes.boids.pointerMove(e.clientX, e.clientY);
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('pointerdown', (e) => {
  onPointerMove(e);
  state.pointer.down = true;
  if (mode === 'boids' && e.target === canvas) scenes.boids.pointerDown(e.clientX, e.clientY);
});
window.addEventListener('pointerup', () => {
  state.pointer.down = false;
  scenes.boids.pointerUp();
});
window.addEventListener('pointerleave', () => {
  state.pointer.active = false;
  state.pointer.down = false;
});
window.addEventListener('dblclick', (e) => {
  if (mode === 'boids') scenes.boids.doubleClick(e.clientX, e.clientY);
});

setTimeout(() => hero.classList.add('is-gone'), 5200);

// ---------- main loop ----------

let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
let running = true;

document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  last = performance.now();
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!running || paused || dt <= 0) return;

  if (!fpsEl.hidden) {
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      fpsEl.textContent = `${Math.round(fpsFrames / fpsTime)} fps`;
      fpsFrames = 0;
      fpsTime = 0;
    }
  }

  if (mode === 'shader') {
    const ok = scenes.shader.draw(dt);
    if (!ok) {
      // No WebGL: fall back to flow rather than showing a black screen.
      setMode('flow');
      sceneHint.textContent = 'webgl is not available in this browser, showing flow instead';
    }
  } else {
    scenes[mode].draw(ctx, dt);
  }
}

window.addEventListener('resize', resize);
resize();
setMode('flow');
requestAnimationFrame(frame);
