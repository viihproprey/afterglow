# afterglow

An interactive playground that runs in the browser: four scenes you can
poke at, built with vanilla JavaScript, Canvas2D, WebGL and the Web Audio
API. No libraries, no build step, no external assets.

Live demo: https://viihproprey.github.io/afterglow/

I built this to practice creative coding — the kind of thing where the
interesting part is not the framework, it is the math and the feel of the
interaction. Everything is hand-written, including the GLSL.

## Scenes

**01 flow** — a particle flow field. Up to ~1500 particles follow a
layered sine field and leave fading trails. The pointer stirs the current
with a tangential swirl; pressing pushes particles outward.

**02 shader** — three fragment shaders written from scratch (fbm nebula,
animated voronoi cells, a polar tunnel). The pointer bends the field
through a smoothed mouse uniform. One fullscreen triangle, no textures.

**03 audio** — a generative beat synthesized live with WebAudio: kick,
hats, a sawtooth bass following a chord walk, and a triangle arp through
a feedback delay. There are no audio files. The analyser FFT drives radial
bars, a waveform ring and a bass-reactive core. While it plays, pointer
height works as a volume fader.

**04 boids** — flocking simulation (separation, alignment, cohesion) with
draggable gravity wells. Click empty space to drop a well, drag wells
around, double-click one to remove it. Wells have a slight orbital bias so
the flock circles them instead of collapsing into a point.

## Controls

- `1`–`4` switch scenes, `space` pauses, `f` toggles the FPS meter,
  `h` hides the interface
- Sliders control intensity and speed for whichever scene is active
- Four color themes shared across scenes
- Touch works everywhere the mouse does

## Running it

Open `index.html` in a browser, or serve the folder:

```sh
npx serve .
```

ES modules need http(s) in some browsers, so a static server or GitHub
Pages is the reliable way. Audio starts only after pressing play, which is
also what browsers require.

## Notes on performance

- Device pixel ratio is capped at 1.75 so fullscreen canvas stays cheap
  on retina displays
- Rendering pauses when the tab is hidden
- `prefers-reduced-motion` lowers particle counts and default speed
- Boids neighbor checks are O(n²), which is fine at the current counts
  (110–240) and keeps the code readable; a spatial grid would be the next
  step if I raise the flock size

## Structure

```
index.html
css/style.css
js/main.js     scene switching, pointer, keyboard, main loop
js/themes.js   shared palettes
js/flow.js     particle flow field
js/shader.js   webgl setup + glsl presets
js/audio.js    synth sequencer + fft visuals
js/boids.js    flocking + gravity wells
```

## Limitations

- The shader scene needs WebGL; without it the page falls back to flow
- The synth is a fixed pattern in A minor at 112 bpm — fun to listen to
  for a minute, not a DAW
- Boids wells are capped at six so the simulation stays readable

MIT licensed. Do what you want with it.
