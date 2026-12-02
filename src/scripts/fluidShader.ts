/**
 * Raw WebGL domain-warped marbled-ink background shader (~60 lines GLSL).
 * Pauses off-screen via IntersectionObserver; adapts to dark/light theme & reduced motion.
 */

const VERT = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_tint;
uniform vec3 u_bg;
uniform float u_light;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  float t = u_time * 0.075;
  vec2 q = vec2(fbm(uv * 1.4 + t), fbm(uv * 1.4 + vec2(5.2, 1.3) - t * 0.8));
  vec2 r = vec2(fbm(uv * 1.6 + 2.2 * q + vec2(1.7, 9.2)), fbm(uv * 1.6 + 2.2 * q + vec2(8.3, 2.8)));
  float f = fbm(uv * 1.35 + 1.8 * r);

  float edgeMask = smoothstep(1.25, 0.15, length(uv * vec2(0.8, 1.0)));
  float ink = smoothstep(0.28, 0.82, f) * edgeMask;

  // Dark mode: dark-biased marbled ink for AA text. Light mode: pale pigment wash.
  float strength = mix(0.22, 0.16, u_light);
  vec3 col = mix(u_bg, u_tint, ink * strength);
  float rib = smoothstep(0.62, 0.78, f) * (1.0 - smoothstep(0.78, 0.92, f)) * edgeMask;
  col = mix(col, mix(u_tint, vec3(1.0), 0.15 * (1.0 - u_light)), rib * mix(0.14, 0.10, u_light));
  gl_FragColor = vec4(col, 1.0);
}`;

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  }
  return [0.96, 0.42, 0.21];
}

export function initFluidInk(canvas: HTMLCanvasElement, defaultTint = '#F56A36') {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;

  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uTint = gl.getUniformLocation(prog, 'u_tint');
  const uBg = gl.getUniformLocation(prog, 'u_bg');
  const uLight = gl.getUniformLocation(prog, 'u_light');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;
  let raf: number | null = null;
  let time = 1.8;
  let last = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(2, Math.round(rect.width * dpr));
    canvas.height = Math.max(2, Math.round(rect.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function syncColors() {
    const cs = getComputedStyle(document.documentElement);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const accent = cs.getPropertyValue('--accent').trim() || defaultTint;
    const bgHex = cs.getPropertyValue('--bg').trim() || (isLight ? '#F2EFE8' : '#0B0B0C');
    const customTint = canvas.dataset.tint || accent;
    const tint = parseHex(customTint);
    const bg = parseHex(bgHex);
    gl.uniform3f(uTint, tint[0], tint[1], tint[2]);
    gl.uniform3f(uBg, bg[0], bg[1], bg[2]);
    gl.uniform1f(uLight, isLight ? 1.0 : 0.0);
  }

  function drawFrame() {
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function tick(now: number) {
    raf = null;
    if (!visible) return;
    if (last) {
      const dt = Math.min(0.05, (now - last) / 1000);
      time += dt;
    }
    last = now;
    syncColors();
    drawFrame();
    if (!reduced) {
      raf = requestAnimationFrame(tick);
    }
  }

  resize();
  syncColors();
  drawFrame();

  const ro = new ResizeObserver(() => {
    resize();
    syncColors();
    drawFrame();
  });
  ro.observe(canvas);

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? false;
      if (visible && !reduced && raf === null) {
        last = 0;
        raf = requestAnimationFrame(tick);
      } else if (!visible && raf !== null) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    },
    { threshold: 0.01 }
  );
  io.observe(canvas);

  // Redraw immediately on theme / skin change
  const mo = new MutationObserver(() => {
    syncColors();
    drawFrame();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-skin', 'data-accent'] });
}
