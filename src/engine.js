/* ===================================================================
   Intaglio engine. One field of engraved lines (anti-aliased WebGL
   ribbons) that re-forms for every slide: a guilloche medallion, a
   certificate border, sunrise rays, a fingerprint, ledger rules, two
   interlocking rosettes, a moat, waves with a tide, rails, a long hill,
   golden spirals. Coordinates are stage pixels (1920 x 1080).
   =================================================================== */
const Engine = (() => {
  'use strict';
  const N = 200, M = 400, CHUNK = 80;          // curves, vertices per curve, curves per draw call
  const SCENES = {
    rest: 0, medallion: 1, certificate: 2, sunrise: 3, fingerprint: 4, ledger: 5, twin: 6,
    moat: 7, waves: 8, rails: 9, hill: 10, spiral: 11, calm: 12
  };
  const DEF = {                                 // default params per scene
    sunrise: [820, 0, 0, 0], waves: [560, 1, 1, 0], hill: [0, 0, 0, 0], medallion: [960, 540, 1, 0],
    spiral: [1460, 560, 1, 0], twin: [0, 0, 0, 0], moat: [1400, 610, 1, 0]
  };
  const THEMES = {
    paper: { ink: [0.11, 0.17, 0.14, 0.50], acc: [0.62, 0.22, 0.15] },
    night: { ink: [0.80, 0.66, 0.40, 0.58], acc: [0.95, 0.88, 0.70] }
  };
  let gl = null, prog = null, L = {}, vbo = null, ibo = null, nIdxChunk = [], ok = false;
  let Wc = 1920, Hc = 1080, S = 1, OX = 0, OY = 0, dpr = 1, dprCap = 2;
  let sa = 'medallion', sb = 'medallion', mix = 1, mixDur = 2.4;
  let pa = DEF.medallion.slice(), pb = DEF.medallion.slice(), pbT = DEF.medallion.slice();
  let ink = THEMES.night.ink.slice(), inkT = ink.slice(), acc = THEMES.night.acc.slice(), accT = acc.slice();
  let width = 0.62, widthT = 0.62, fade = 1, fadeT = 1;
  let t0 = performance.now(), last = t0, slow = 0, frames = 0, cv = null;

  const VS = `
precision highp float;
attribute vec3 a;
uniform int uA, uB;
uniform float uMix, uT, uW;
uniform vec4 uPA, uPB;
uniform vec2 uRes;
uniform vec3 uStage;
varying float vD, vHW, vAl, vTi;
const float TAU = 6.2831853, PI = 3.14159265;
const float NC = ${N}.0;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

vec4 rrect(float s01, vec2 h, float r) {
  float L1 = 2.0 * (h.x - r), L2 = 2.0 * (h.y - r), Q = 1.5707963 * r;
  float P = 2.0 * (L1 + L2) + 4.0 * Q;
  float s = fract(s01) * P;
  if (s < L1) return vec4(-h.x + r + s, -h.y, 0.0, -1.0);
  s -= L1;
  if (s < Q) { float q = -1.5707963 + s / r; return vec4(h.x - r + r * cos(q), -h.y + r + r * sin(q), cos(q), sin(q)); }
  s -= Q;
  if (s < L2) return vec4(h.x, -h.y + r + s, 1.0, 0.0);
  s -= L2;
  if (s < Q) { float q = s / r; return vec4(h.x - r + r * cos(q), h.y - r + r * sin(q), cos(q), sin(q)); }
  s -= Q;
  if (s < L1) return vec4(h.x - r - s, h.y, 0.0, 1.0);
  s -= L1;
  if (s < Q) { float q = 1.5707963 + s / r; return vec4(-h.x + r + r * cos(q), h.y - r + r * sin(q), cos(q), sin(q)); }
  s -= Q;
  if (s < L2) return vec4(-h.x, h.y - r - s, -1.0, 0.0);
  s -= L2;
  float q = PI + s / r; return vec4(-h.x + r + r * cos(q), -h.y + r + r * sin(q), cos(q), sin(q));
}

/* guilloche band: rotated copies of r(th) = R0 + A1 cos(n1 th) + A2 sin(n2 th) */
vec2 rosette(vec2 c, float j, float v, float t, float R0, float A1, float n1, float A2, float n2, float rot) {
  float th = TAU * v;
  float ph = j * TAU / n1;
  float q = th + t * rot;
  float r = R0 + A1 * cos(n1 * (q + ph)) + A2 * sin(n2 * (q - ph) + t * 0.35);
  return c + r * vec2(cos(th), sin(th));
}

vec4 sRest(float u, float v, float t) {
  float i = floor(u * NC);
  float vis = step(mod(i, 6.0), 0.5);
  float y = 70.0 + floor(i / 6.0) * 31.0;
  return vec4(-40.0 + v * 2000.0, y, 0.22 * vis, 0.0);
}

vec4 sMedallion(float u, float v, float t, vec4 P) {
  vec2 c = P.xy; float sc = P.z;
  float k = u * 4.0; float b = floor(k); float j = fract(k);
  vec2 p;
  if (b < 0.5) p = rosette(c, j, v, t, 118.0 * sc, 44.0 * sc, 8.0, 10.0 * sc, 24.0, 0.030);
  else if (b < 1.5) p = rosette(c, j, v, t, 245.0 * sc, 56.0 * sc, 13.0, 12.0 * sc, 39.0, -0.020);
  else if (b < 2.5) p = rosette(c, j, v, t, 360.0 * sc, 40.0 * sc, 21.0, 9.0 * sc, 63.0, 0.015);
  else p = rosette(c, j, v, t, 452.0 * sc, 15.0 * sc, 34.0, 6.0 * sc, 102.0, -0.010);
  return vec4(p, 0.78 - 0.12 * b, b < 0.5 ? 0.55 : 0.0);
}

vec4 sCertificate(float u, float v, float t) {
  if (u < 0.42) {
    float j = u / 0.42;
    vec4 e = rrect(v + 0.125, vec2(920.0, 500.0), 34.0);
    float d = -j * 24.0 + 3.6 * sin(v * TAU * 140.0 + j * TAU * 1.5 + t * 0.4);
    return vec4(vec2(960.0, 540.0) + e.xy + e.zw * d, 0.62, 0.0);
  }
  float k = (u - 0.42) / 0.58 * 2.0; float b = floor(k); float j = fract(k);
  vec2 c = vec2(1500.0, 590.0);
  vec2 p = b < 0.5 ? rosette(c, j, v, t, 120.0, 40.0, 11.0, 8.0, 33.0, 0.025)
                   : rosette(c, j, v, t, 212.0, 26.0, 18.0, 6.0, 54.0, -0.018);
  return vec4(p, 0.66, 0.0);
}

vec4 sSunrise(float u, float v, float t, vec4 P) {
  vec2 c = vec2(960.0, P.x);
  if (u < 0.62) {
    float j = u / 0.62;
    float ang = PI + j * PI + 0.004 * sin(t * 0.5 + j * 30.0);
    float lg = mod(floor(u * NC), 2.0) < 0.5 ? 1.0 : 0.72;
    float r0 = 104.0, r1 = 1500.0 * lg;
    float r = mix(r0, r1, v);
    float w = 0.62 * pow(1.0 - v, 0.8);
    return vec4(c + r * vec2(cos(ang), sin(ang)), w, 0.0);
  }
  if (u < 0.74) {
    float j = (u - 0.62) / 0.12;
    float r = 14.0 + j * 76.0;
    float ang = PI + v * PI;
    return vec4(c + r * vec2(cos(ang), sin(ang)), 0.75, 1.0);
  }
  float j = (u - 0.74) / 0.26;
  float y = c.y + 8.0 + pow(j, 1.7) * 420.0;
  return vec4(-40.0 + v * 2000.0, y + 1.5 * sin(v * 40.0 + j * 9.0), 0.5 * (0.35 + 0.65 * j), 0.0);
}

vec4 sFingerprint(float u, float v, float t) {
  if (u > 0.3) return vec4(1440.0, 540.0, 0.0, 1.0);
  float i = floor(u / 0.3 * 60.0);
  float f = i / 60.0;
  float th = TAU * v;
  float a = 8.0 + i * 5.0;
  float b = a * 1.3;
  float x = a * cos(th) + 0.10 * a * sin(2.0 * th) * (1.0 - f);
  float y = b * sin(th);
  if (y > 0.0) y *= mix(1.0, 0.8, f);
  x += 2.0 * sin(th * 9.0 + i * 0.9);
  y += 1.6 * cos(th * 7.0 + i * 1.3);
  float ga = hash(i * 3.17) * TAU;
  float gap = smoothstep(0.05, 0.13, abs(mod(th - ga + PI, TAU) - PI));
  float gb = hash(i * 5.91 + 2.0) * TAU;
  gap *= mix(1.0, smoothstep(0.04, 0.10, abs(mod(th - gb + PI, TAU) - PI)), step(0.45, f));
  float edge = 1.0 - smoothstep(0.86, 1.0, length(vec2(x / 312.0, y / 400.0)));
  return vec4(1440.0 + x, 540.0 + y, 0.9 * gap * edge, 1.0);
}

vec4 sLedger(float u, float v, float t) {
  float i = floor(u * NC);
  if (i < 0.5) return vec4(205.0, -20.0 + v * 1120.0, 0.55, 1.0);
  if (i < 1.5) return vec4(211.0, -20.0 + v * 1120.0, 0.55, 1.0);
  float k = floor(i / 7.0);
  float vis = step(mod(i, 7.0), 0.5);
  return vec4(-40.0 + v * 2000.0, 96.0 + k * 32.0, 0.30 * vis, 0.0);
}

vec4 sTwin(float u, float v, float t) {
  float side = step(0.5, u);
  float k = fract(u * 2.0) * 2.0; float b = floor(k); float j = fract(k);
  vec2 c = side < 0.5 ? vec2(1232.0, 560.0) : vec2(1588.0, 560.0);
  vec2 p;
  if (side < 0.5) p = b < 0.5 ? rosette(c, j, v, t, 150.0, 40.0, 11.0, 8.0, 33.0, 0.02) : rosette(c, j, v, t, 244.0, 24.0, 17.0, 6.0, 51.0, -0.015);
  else p = b < 0.5 ? rosette(c, j, v, t, 150.0, 40.0, 13.0, 8.0, 39.0, -0.02) : rosette(c, j, v, t, 244.0, 24.0, 19.0, 6.0, 57.0, 0.015);
  return vec4(p, 0.6, side);
}

vec4 sMoat(float u, float v, float t, vec4 P) {
  vec2 c = P.xy;
  if (u < 0.06) {
    float j = u / 0.06;
    vec4 e = rrect(v + 0.125, vec2(86.0, 86.0), 4.0);
    float crenel = step(0.5, fract((e.x + 86.0) / 24.0)) * step(e.y, -85.0);
    return vec4(c + e.xy - e.zw * j * 14.0 - vec2(0.0, 12.0 * crenel * (1.0 - j)), 0.9, 0.0);
  }
  float j = (u - 0.06) / 0.94;
  float vis = step(mod(floor(u * NC), 4.0), 0.5);
  float th = TAU * v;
  float R = 150.0 + j * 300.0;
  float r = R + 3.5 * sin(th * 22.0 + t * 0.9 + j * 40.0) + 2.0 * sin(th * 9.0 - t * 0.6 + j * 17.0);
  float w = 0.7 * (1.0 - 0.7 * j) * vis;
  return vec4(c + r * vec2(cos(th), sin(th)), w, 0.0);
}

vec4 sWaves(float u, float v, float t, vec4 P) {
  float x = -60.0 + v * 2040.0;
  float yb = P.x + pow(u, 1.55) * 560.0;
  float amp = (2.5 + 20.0 * pow(u, 1.4)) * P.y;
  float sp = P.z;
  float y = yb + amp * sin(x * 0.0042 * (2.0 - u) + t * (0.6 + 0.4 * u) * sp + u * 40.0)
               + amp * 0.35 * sin(x * 0.013 + t * 1.3 * sp + u * 17.0);
  return vec4(x, y, 0.22 + 0.55 * u, 0.0);
}

vec4 sRails(float u, float v, float t) {
  float i = floor(u * NC);
  float F = 760.0, vy = 404.0;
  if (i < 8.0) {
    float X = i < 4.0 ? (mod(i, 2.0) < 0.5 ? -0.74 : -0.68) : (mod(i, 2.0) < 0.5 ? 0.68 : 0.74);
    if (i == 2.0 || i == 3.0) X = i == 2.0 ? -1.9 : -1.86;
    if (i == 6.0 || i == 7.0) X = i == 6.0 ? 1.86 : 1.9;
    float z = 0.45 * pow(160.0, v);
    return vec4(960.0 + F * X / z, vy + F / z, (i == 2.0 || i == 3.0 || i == 6.0 || i == 7.0) ? 0.4 : 0.95, 0.0);
  }
  if (i < 150.0) {
    float k = i - 8.0;
    float span = 142.0 * 0.42;
    float z = 0.45 + mod(k * 0.42 - t * 1.7, span);
    float X = mix(-1.08, 1.08, v);
    float w = 0.9 * clamp(2.6 / z, 0.0, 1.0) * smoothstep(0.45, 0.9, z);
    return vec4(960.0 + F * X / z, vy + F / z, w, 0.0);
  }
  float k = i - 150.0;
  float y = vy - 6.0 - pow(k / 50.0, 1.6) * 360.0;
  return vec4(-40.0 + v * 2000.0, y + 2.0 * sin(v * 23.0 + k), 0.16 + 0.1 * (1.0 - k / 50.0), 0.0);
}

float slope(float x) { return 300.0 + 0.30 * x - 60.0 * sin(x * 0.0021); }
vec4 sHill(float u, float v, float t) {
  float x = -40.0 + v * 2000.0;
  if (u < 0.78) {
    float j = u / 0.78;
    float y = slope(x) + 6.0 + pow(j, 1.45) * 820.0 + 3.0 * sin(x * 0.01 + j * 50.0) * j;
    return vec4(x, y, 0.62 * pow(1.0 - j, 0.35), 0.0);
  }
  float j = (u - 0.78) / 0.22;
  float y = 250.0 + j * 120.0 - 90.0 * sin(x * 0.0019 + 1.2 + j * 0.9) * (1.0 - j * 0.5) - 30.0 * sin(x * 0.0061 + j * 3.0);
  return vec4(x, min(y, slope(x) - 4.0), 0.16, 0.0);
}

vec4 sSpiral(float u, float v, float t, vec4 P) {
  vec2 c = P.xy;
  float dir = u < 0.5 ? 1.0 : -1.0;
  float j = fract(u * 2.0);
  float vis = step(mod(floor(u * NC), 8.0), 0.5);
  float th = v * 4.4 * PI;
  float r = 5.0 * exp(0.3063 * th) * P.z;
  float a = dir * th + j * TAU + t * 0.02 * dir;
  float w = 0.75 * smoothstep(8.0, 60.0, r) * vis;
  return vec4(c + r * vec2(cos(a), sin(a)), w, 0.0);
}

vec4 sCalm(float u, float v, float t) {
  float top = step(u, 0.5);
  float j = fract(u * 2.0);
  float y = top > 0.5 ? 80.0 + j * 6.0 : 1006.0 + j * 6.0;
  return vec4(96.0 + v * 1728.0, y, 0.07, 0.0);
}

vec4 S(int id, float u, float v, float t, vec4 P) {
  if (id == 1) return sMedallion(u, v, t, P);
  if (id == 2) return sCertificate(u, v, t);
  if (id == 3) return sSunrise(u, v, t, P);
  if (id == 4) return sFingerprint(u, v, t);
  if (id == 5) return sLedger(u, v, t);
  if (id == 6) return sTwin(u, v, t);
  if (id == 7) return sMoat(u, v, t, P);
  if (id == 8) return sWaves(u, v, t, P);
  if (id == 9) return sRails(u, v, t);
  if (id == 10) return sHill(u, v, t);
  if (id == 11) return sSpiral(u, v, t, P);
  if (id == 12) return sCalm(u, v, t);
  return sRest(u, v, t);
}

void main() {
  float u = a.x, v = a.y, side = a.z;
  float dv = 1.0 / ${M - 1}.0;
  float k = clamp(uMix * 1.6 - u * 0.6, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
  float v2 = v < 0.999 ? v + dv : v - dv;
  vec4 p, q;
  if (uMix >= 0.999) {            // at rest only the target scene is evaluated
    p = S(uB, u, v, uT, uPB);
    q = S(uB, u, v2, uT, uPB);
  } else {
    p = mix(S(uA, u, v, uT, uPA), S(uB, u, v, uT, uPB), k);
    q = mix(S(uA, u, v2, uT, uPA), S(uB, u, v2, uT, uPB), k);
  }
  vec2 tg = (q.xy - p.xy) * (v < 0.999 ? 1.0 : -1.0);
  float l = length(tg); tg = l > 1e-4 ? tg / l : vec2(1.0, 0.0);
  vec2 n = vec2(-tg.y, tg.x);
  float hw = uW * (0.45 + 0.55 * p.z);
  float pad = 1.0 / uStage.x;
  vec2 pos = p.xy + n * side * (hw + pad);
  vec2 dev = pos * uStage.x + uStage.yz;
  gl_Position = vec4(dev.x / uRes.x * 2.0 - 1.0, 1.0 - dev.y / uRes.y * 2.0, 0.0, 1.0);
  if (p.z < 0.004) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  vD = side * (hw + pad) * uStage.x; vHW = hw * uStage.x; vAl = p.z; vTi = p.w;
}`;

  const FS = `
precision mediump float;
uniform vec4 uInk; uniform vec3 uAcc; uniform float uFade;
varying float vD, vHW, vAl, vTi;
void main() {
  float a = clamp(vHW + 0.5 - abs(vD), 0.0, 1.0) * min(1.0, vHW * 1.6 + 0.3);
  a *= vAl * uInk.a * uFade;
  if (a < 0.003) discard;
  vec3 c = mix(uInk.rgb, uAcc, clamp(vTi, 0.0, 1.0));
  gl_FragColor = vec4(c * a, a);
}`;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('shader: ' + e); }
    return s;
  }

  function buildGeometry() {
    const verts = new Float32Array(N * M * 2 * 3);
    let o = 0;
    for (let c = 0; c < N; c++) {
      const u = (c + 0.5) / N;
      for (let i = 0; i < M; i++) {
        const v = i / (M - 1);
        verts[o++] = u; verts[o++] = v; verts[o++] = -1;
        verts[o++] = u; verts[o++] = v; verts[o++] = 1;
      }
    }
    vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    // one index pattern per chunk of CHUNK curves (local vertex numbers fit 16 bits)
    const idx = new Uint16Array(CHUNK * (M - 1) * 6);
    let k = 0;
    for (let c = 0; c < CHUNK; c++) {
      const b = c * M * 2;
      for (let i = 0; i < M - 1; i++) {
        const a0 = b + i * 2, a1 = a0 + 1, b0 = a0 + 2, b1 = a0 + 3;
        idx[k++] = a0; idx[k++] = a1; idx[k++] = b0; idx[k++] = a1; idx[k++] = b1; idx[k++] = b0;
      }
    }
    ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    for (let c = 0; c < N; c += CHUNK) nIdxChunk.push([c, Math.min(CHUNK, N - c) * (M - 1) * 6]);
  }

  function init(canvas) {
    cv = canvas;
    try {
      const want = /[?&]nogl=1/.test(location.search);
      gl = want ? null : (canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }) ||
                          canvas.getContext('experimental-webgl'));
      if (!gl) throw new Error('no webgl');
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      ['uA', 'uB', 'uMix', 'uT', 'uW', 'uPA', 'uPB', 'uRes', 'uStage', 'uInk', 'uAcc', 'uFade'].forEach(n => { L[n] = gl.getUniformLocation(prog, n); });
      L.a = gl.getAttribLocation(prog, 'a');
      buildGeometry();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; document.documentElement.classList.add('no-gl'); });
      ok = true;
    } catch (e) {
      ok = false; gl = null;
      document.documentElement.classList.add('no-gl');
    }
    requestAnimationFrame(frame);
    return ok;
  }

  function resize(W, H, s, ox, oy) {
    Wc = W; Hc = H; S = s; OX = ox; OY = oy;
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }

  function scene(name, params, theme) {
    const id = SCENES[name] != null ? name : 'rest';
    const p = (params && params.length === 4) ? params.slice() : (DEF[id] || [0, 0, 0, 0]).slice();
    if (theme && THEMES[theme]) { inkT = THEMES[theme].ink.slice(); accT = THEMES[theme].acc.slice(); }
    if (id === sb && mix >= 1) { pbT = p; return; }
    // a change during a morph starts from whichever scene dominates
    if (mix < 0.5 && mix < 1) { /* keep sa */ } else { sa = sb; pa = pb.slice(); }
    sb = id; pb = p.slice(); pbT = p.slice(); mix = 0;
  }
  function param(p) { if (p && p.length === 4) pbT = p.slice(); }
  function setWidth(w) { widthT = w; }
  function setFade(f) { fadeT = f; }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!ok || !gl) return;
    if (document.hidden) return;
    frames++;
    if (dt > 0.034) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 90 && dprCap > 1) { dprCap = 1; slow = 0; resize(Wc, Hc, S, OX, OY); }
    if (mix < 1) mix = Math.min(1, mix + dt / mixDur);
    const e = Math.min(1, dt * 2.2);
    for (let i = 0; i < 4; i++) pb[i] += (pbT[i] - pb[i]) * e;
    for (let i = 0; i < 4; i++) ink[i] += (inkT[i] - ink[i]) * Math.min(1, dt * 1.6);
    for (let i = 0; i < 3; i++) acc[i] += (accT[i] - acc[i]) * Math.min(1, dt * 1.6);
    width += (widthT - width) * e; fade += (fadeT - fade) * Math.min(1, dt * 1.5);
    const t = (now - t0) / 1000;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1i(L.uA, SCENES[sa]); gl.uniform1i(L.uB, SCENES[sb]);
    gl.uniform1f(L.uMix, mix); gl.uniform1f(L.uT, t); gl.uniform1f(L.uW, width);
    gl.uniform4fv(L.uPA, pa); gl.uniform4fv(L.uPB, pb);
    gl.uniform2f(L.uRes, cv.width, cv.height);
    gl.uniform3f(L.uStage, S * dpr, OX * dpr, OY * dpr);
    gl.uniform4fv(L.uInk, ink); gl.uniform3fv(L.uAcc, acc); gl.uniform1f(L.uFade, fade);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.enableVertexAttribArray(L.a);
    for (const [c0, n] of nIdxChunk) {
      gl.vertexAttribPointer(L.a, 3, gl.FLOAT, false, 12, c0 * M * 2 * 12);
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
    }
  }

  function info() { return { ok, scene: sb, from: sa, mix: +mix.toFixed(3), dpr, frames, renderer: gl ? (gl.getParameter(gl.RENDERER) || '') : 'none' }; }
  return { init, resize, scene, param, setWidth, setFade, info, get ok() { return ok; } };
})();
