// WebGL fragment shader scene. One fullscreen triangle, three hand-written
// fragment shaders. The pointer bends the field; intensity scales the warp.
const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const COMMON = `
precision highp float;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform float u_time;
uniform float u_intensity;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(11.3, 7.9);
    a *= 0.5;
  }
  return v;
}
`;

export const SHADER_PRESETS = [
  {
    name: 'nebula',
    frag: COMMON + `
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / min(u_res.x, u_res.y);
  vec2 m = (u_mouse * 2.0 - u_res) / min(u_res.x, u_res.y);
  float t = u_time * 0.06;

  vec2 warp = vec2(
    fbm(uv * 1.6 + t),
    fbm(uv * 1.6 - t + 4.7)
  );
  float pull = 0.35 / (0.35 + length(uv - m));
  vec2 p = uv + (warp - 0.5) * (1.1 + u_intensity * 1.6) + (m - uv) * pull * 0.22;

  float n = fbm(p * 2.1 + warp * 1.4);
  float ridge = pow(1.0 - abs(n * 2.0 - 1.0), 3.0);

  vec3 col = mix(vec3(0.02, 0.02, 0.05), u_c2 * 0.55, smoothstep(0.25, 0.75, n));
  col = mix(col, u_c1, smoothstep(0.55, 0.95, n));
  col += u_c3 * ridge * (0.35 + u_intensity * 0.8);
  col += u_c1 * pull * 0.18;

  float vig = 1.0 - dot(uv, uv) * 0.16;
  gl_FragColor = vec4(col * vig, 1.0);
}
`,
  },
  {
    name: 'cells',
    frag: COMMON + `
vec2 hash2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / min(u_res.x, u_res.y);
  vec2 m = (u_mouse * 2.0 - u_res) / min(u_res.x, u_res.y);
  float t = u_time * 0.35;

  vec2 p = uv * (2.2 + u_intensity * 1.6);
  p += (m - uv) * 0.35 / (0.4 + length(uv - m));

  vec2 ip = floor(p);
  vec2 fp = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  vec2 id = vec2(0.0);

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash2(ip + g);
      o = 0.5 + 0.42 * sin(t + 6.2831 * o);
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < f1) { f2 = f1; f1 = d; id = ip + g; }
      else if (d < f2) { f2 = d; }
    }
  }

  float edge = sqrt(f2) - sqrt(f1);
  float glow = smoothstep(0.16, 0.0, edge);
  float fill = hash(id);

  vec3 col = mix(vec3(0.015, 0.015, 0.04), u_c2 * 0.4, fill);
  col = mix(col, u_c1 * 0.8, smoothstep(0.6, 1.0, fill));
  col += u_c3 * glow * (0.5 + u_intensity);
  col += u_c1 * smoothstep(0.35, 0.0, sqrt(f1)) * 0.5;

  gl_FragColor = vec4(col, 1.0);
}
`,
  },
  {
    name: 'tunnel',
    frag: COMMON + `
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / min(u_res.x, u_res.y);
  vec2 m = (u_mouse * 2.0 - u_res) / min(u_res.x, u_res.y);
  uv -= m * 0.35;

  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float t = u_time * 0.45;

  vec2 q = vec2(a / 3.14159, 0.55 / max(r, 0.001) + t);
  float rings = sin(q.y * 9.0 + sin(a * 3.0 + t) * 1.2) * 0.5 + 0.5;
  float spokes = sin(a * 9.0 - t * 1.4) * 0.5 + 0.5;
  float grain = fbm(q * vec2(3.0, 2.0) + t * 0.3);

  float v = rings * 0.55 + spokes * 0.25 + grain * 0.45;
  v *= smoothstep(0.0, 0.35, r);
  v = pow(v, 1.4 - u_intensity * 0.5);

  vec3 col = mix(vec3(0.01, 0.01, 0.03), u_c2, v * 0.7);
  col = mix(col, u_c1, smoothstep(0.55, 1.0, v));
  col += u_c3 * pow(rings, 6.0) * (0.25 + u_intensity * 0.7) * smoothstep(0.05, 0.5, r);
  col += u_c1 * smoothstep(0.28, 0.0, r) * 0.9;

  gl_FragColor = vec4(col, 1.0);
}
`,
  },
];

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('shader compile failed: ' + log);
  }
  return shader;
}

export class ShaderScene {
  constructor(state, canvas) {
    this.state = state;
    this.canvas = canvas;
    this.preset = 0;
    this.time = 0;
    this.gl = null;
    this.programs = [];
    this.mouse = { x: 0.5, y: 0.5 };
  }

  init() {
    if (this.gl) return true;
    const gl = this.canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return false;
    this.gl = gl;

    const vert = compile(gl, gl.VERTEX_SHADER, VERT);
    this.programs = SHADER_PRESETS.map((preset) => {
      const frag = compile(gl, gl.FRAGMENT_SHADER, preset.frag);
      const program = gl.createProgram();
      gl.attachShader(program, vert);
      gl.attachShader(program, frag);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error('program link failed: ' + gl.getProgramInfoLog(program));
      }
      const uniforms = {};
      for (const name of ['u_res', 'u_mouse', 'u_time', 'u_intensity', 'u_c1', 'u_c2', 'u_c3']) {
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return { program, uniforms };
    });

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    // One oversized triangle covers the screen; cheaper than a quad.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    return true;
  }

  setPreset(index) {
    this.preset = index % SHADER_PRESETS.length;
  }

  resize(w, h, dpr) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(dt) {
    if (!this.init()) return false;
    const gl = this.gl;
    const { theme, pointer, intensity, speed } = this.state;
    this.time += dt * speed;

    // Ease the mouse so the field glides instead of snapping.
    const tx = pointer.active ? pointer.x : this.w / 2;
    const ty = pointer.active ? pointer.y : this.h / 2;
    this.mouse.x += (tx - this.mouse.x) * 0.045;
    this.mouse.y += (ty - this.mouse.y) * 0.045;

    const { program, uniforms } = this.programs[this.preset];
    gl.useProgram(program);

    const loc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(uniforms.u_res, this.canvas.width, this.canvas.height);
    gl.uniform2f(
      uniforms.u_mouse,
      this.mouse.x * this.dpr,
      this.canvas.height - this.mouse.y * this.dpr
    );
    gl.uniform1f(uniforms.u_time, this.time);
    gl.uniform1f(uniforms.u_intensity, intensity);

    const toVec = (hex) => {
      const n = parseInt(hex.slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };
    gl.uniform3fv(uniforms.u_c1, toVec(theme.colors[0]));
    gl.uniform3fv(uniforms.u_c2, toVec(theme.colors[3] || theme.colors[1]));
    gl.uniform3fv(uniforms.u_c3, toVec(theme.colors[2]));

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}
