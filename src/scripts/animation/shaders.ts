export const lineVertex = `
  attribute vec3 aOther;
  attribute float aGrow, aU, aPt, aPart;
  uniform float uTime, uGrow, uBloom, uLenMax, uGain, uSk, uDense;
  varying float vA;
  varying float vPulse;

  void main() {
    vec3 p = position;
    p += (position - aOther) * 0.05 * uSk;
    p += vec3(sin(position.y * 5.0 + 1.3), sin(position.z * 5.0 + position.x * 3.0 + 2.1), sin(position.x * 5.0 + 0.7)) * 0.006 * uSk;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float rev = smoothstep(aGrow - 0.02, aGrow + 0.06, uGrow * 1.1);
    float len = distance(position, aOther);
    float keep = 1.0 - smoothstep(uLenMax * 0.35, uLenMax, len);
    float pulse = exp(-pow((aU - fract(uTime * 0.3 + aPt)) * 7.0, 2.0)) * (0.35 + 0.65 * uBloom);
    float depth = smoothstep(9.0, 3.0, -mv.z);
    float dense = abs(aPart - 2.0) < 0.5 ? uDense : 1.0;
    float weight = abs(aPart - 5.0) < 0.5 ? 0.6 : abs(aPart - 6.0) < 0.5 ? 0.8 : 1.0;
    vPulse = pulse;
    vA = rev * keep * (0.07 + 0.06 * aU + 0.14 * pulse) * (0.55 + 0.45 * depth) * uGain * mix(1.0, 0.55, uSk) * dense * weight;
  }
`

export const lineFragment = `
  uniform float uLight;
  varying float vA;
  varying float vPulse;

  void main() {
    const vec3 L = vec3(1.0, 0.984, 0.906);
    vec3 ink = mix(vec3(0.27, 0.22, 0.22), vec3(0.55, 0.34, 0.42), vPulse * 0.5);
    vec3 c = mix(vec3(0.93, 0.92, 0.90), vec3(1.0, 0.84, 0.82), vPulse * 0.6);
    gl_FragColor = vec4(uLight > 0.5 ? (L - ink) * vA * 1.8 : c * vA, 1.0);
  }
`

export const pointVertex = `
  attribute float aU, aPart, aSeed, aGrow, aHill;
  uniform float uTime, uGrow, uBloom, uAdv, uPx, uAmt, uLight, uTint, uCloud, uFall, uCap;
  uniform vec2 uG, uL;
  varying vec3 vC;
  varying float vA;
  varying float vP;
  varying float vT;
  varying float vAdv;
  varying vec3 vPop;
  varying float vPopA;
  varying float vWide;
  varying float vMot;

  void main() {
    float ft = clamp(uFall * 1.7 - aSeed * 0.7, 0.0, 1.0);
    vec3 q = position;
    q.y -= ft * ft * 3.6;
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    bool lightMode = uLight > 0.5;
    int part = int(aPart + 0.5);
    vec3 PNK = vec3(0.910, 0.208, 0.451), GRN = vec3(0.510, 0.788, 0.314), YEL = vec3(0.996, 0.996, 0.337), BLU = vec3(0.016, 0.071, 0.961), TEA = vec3(0.459, 0.984, 0.988);
    vec3 RSL = vec3(1.0, 0.56, 0.70), PCH = vec3(0.98, 0.808, 0.729), LIL = vec3(0.70, 0.66, 1.0), OCH = vec3(1.0, 0.66, 0.36);
    float u = clamp(aU + 0.08 * sin(aSeed * 6.28), 0.0, 1.0);
    vec3 nearWhite = vec3(1.0, 0.9, 0.92);
    vC = part == 0 ? GRN * 0.7
      : part == 1 ? (u < 0.5 ? mix(PNK, RSL, u * 2.0) : mix(RSL, nearWhite, u * 2.0 - 1.0))
      : part == 2 ? GRN
      : (part == 3 || part == 5) ? mix(GRN, TEA, 0.4)
      : part == 4 || part == 8 ? PNK
      : part == 7 ? OCH
      : GRN * 0.5;
    float breathe = 0.7 + 0.3 * sin(aSeed * 6.28);
    float rev = smoothstep(aGrow - 0.02, aGrow + 0.12, uGrow * 1.1);
    float pw = part == 0 ? 0.25 : part == 1 ? 1.0 : part == 2 ? (aHill > 0.5 ? 0.18 : 0.6) : part == 3 ? 0.5 : part == 5 ? 0.35 : part == 6 ? 0.0 : 0.7;
    vA = uAmt * rev * breathe * mix(pw, 1.0, uAdv);
    float hg = exp(-dot(position.xz - uG, position.xz - uG) / 0.5);
    float hl = exp(-dot(position.xz - uL, position.xz - uL) / 0.35);
    vec3 landC = BLU * 0.3 + (PNK * 1.0 + vec3(0.875, 0.208, 0.957) * 0.45) * hg + (GRN * 0.7 + YEL * 0.5) * hl;
    vC = mix(vC, landC, uAdv);
    vA *= mix(1.0, (lightMode ? 0.06 : 0.35) + 1.4 * max(hg, hl), uAdv);
    vAdv = uAdv;

    if (!lightMode) {
      vA *= mix(1.0, 2.9, uAdv);
    }

    if (lightMode) {
      vA *= 2.6 * (part == 1 ? 0.65 : 1.0) * (part == 1 || part == 2 ? 0.3 + 0.7 * smoothstep(0.05, 0.45, aU) : 1.0) * (part == 2 ? 0.55 : 1.0);
    } else {
      vA *= 0.55;
    }

    float pk = fract(aSeed * 7.13);
    vec3 FL = aHill > 0.5 ? (pk < 0.45 ? PNK : pk < 0.7 ? RSL : pk < 0.9 ? PCH : LIL) : (pk < 0.5 ? YEL : GRN);

    if (!lightMode) {
      vA *= 1.0 - 0.38 * uCloud;
      vC = mix(vC, FL, 0.8 * uCloud);
      vA *= 1.0 + uCloud * (1.2 * smoothstep(0.3, 0.8, aU) - 0.75 * (1.0 - smoothstep(0.15, 0.5, aU)));
      float lum = dot(vC, vec3(0.3, 0.55, 0.15));
      vC = mix(vC, vec3(lum) * vec3(1.02, 0.98, 1.04), 0.42 * max(uAdv, uCloud)) + 0.06 * uAdv;
    }

    float size = mix(0.15, 0.09, aU) * mix(1.0, 1.1, uAdv) * (1.0 + (lightMode ? 0.3 : 0.6) * uCloud);
    vP = aPart;

    vec3 T_MAUVE = vec3(0.765, 0.627, 0.784), T_LILAC = vec3(0.686, 0.682, 0.839);
    vec3 T_WINE = vec3(0.494, 0.200, 0.373), T_DRY = vec3(0.725, 0.596, 0.384);
    vec3 T_CORE = vec3(0.80, 0.33, 0.48), T_PINK = vec3(0.90, 0.60, 0.69), T_LIL = vec3(0.80, 0.72, 0.87), T_BG = vec3(0.74, 0.77, 0.83);
    vec3 T_YG = vec3(0.90, 0.90, 0.56), T_SG = vec3(0.76, 0.83, 0.68);

    vPop = part == 1 ? mix(mix(mix(T_CORE, T_PINK, smoothstep(0.04, 0.35, aU)), T_LIL, smoothstep(0.35, 0.72, aU)), T_BG, smoothstep(0.75, 1.0, aU))
      : part == 2 ? T_YG
      : (part == 3 || part == 5) ? mix(mix(T_YG, T_SG, smoothstep(0.0, 0.55, aU)), T_BG, smoothstep(0.6, 1.0, aU))
      : part == 4 ? T_WINE
      : part == 8 ? mix(T_CORE, T_PINK, smoothstep(0.2, 0.9, aU))
      : part == 7 ? T_DRY
      : T_SG;

    float lil = step(0.93, fract(aSeed * 13.7));

    if (part == 2) {
      vPop = mix(vPop, mix(T_MAUVE, T_LILAC, step(0.5, fract(aSeed * 3.1))), lil * 0.8 * smoothstep(0.5, 0.9, aU));
    }

    vec3 CLD = aHill > 0.5 ? mix(vec3(0.90, 0.62, 0.78), vec3(0.80, 0.68, 0.86), step(0.55, pk)) : mix(vec3(0.88, 0.90, 0.60), vec3(0.80, 0.85, 0.72), step(0.6, pk));
    vPop = mix(vPop, CLD, uCloud);

    vPopA = part == 0 ? 0.3
      : part == 6 ? 0.0
      : (part == 3 || part == 5) ? mix(0.85, 0.12, smoothstep(0.05, 0.8, aU)) + 0.12 * smoothstep(0.85, 1.0, aU)
      : part == 1 ? mix(1.0, 0.18, smoothstep(0.12, 0.85, aU)) + 0.2 * smoothstep(0.85, 1.0, aU)
      : part == 4 || part == 8 ? 1.0
      : part == 2 ? 0.5
      : part == 7 ? 0.0
      : 0.75;

    vPopA *= smoothstep(aGrow - 0.02, aGrow + 0.4, uGrow * 1.1) * (1.0 - smoothstep(0.75, 1.0, uAdv));
    vA *= 1.0 - smoothstep(0.75, 1.0, ft);
    vWide = lightMode && vPopA > 0.001 ? ((part == 3 || part == 5) ? 2.0 : part == 8 ? 1.5 : 2.4) * (1.0 + 0.1 * uCloud) : 1.0;
    vMot = mix(1.0, 0.25 + 0.55 * fract(aSeed * 17.3), uCloud);
    gl_PointSize = clamp(size * vWide * uPx / -mv.z, 1.0, mix(uCap * 2.0, uCap, uCloud));
    vT = max(smoothstep(aSeed * 0.6, aSeed * 0.6 + 0.4, uTint), uCloud);
  }
`

export const glowFragment = `
  uniform float uLight, uHatch;
  varying vec3 vC;
  varying float vA;
  varying float vP;
  varying float vT;
  varying float vAdv;
  varying float vWide;

  void main() {
    float dw = length(gl_PointCoord - 0.5) * 2.0;

    if (dw > 1.0) discard;

    float d = min(dw * vWide, 1.0);
    float a = exp(-d * d * 3.5) * (1.0 - d);
    float k = a * vA;
    const vec3 L = vec3(1.0, 0.984, 0.906);
    float hs = (gl_FragCoord.x + (vP > 1.5 ? -1.0 : 1.0) * gl_FragCoord.y) / uHatch;
    float hat = smoothstep(0.30, 0.42, abs(fract(hs) - 0.5));
    vec3 graph = (L - vec3(0.30, 0.24, 0.23)) * k * 0.6 * mix(0.3, 2.4, hat) * (1.0 - smoothstep(0.0, 0.25, vAdv));
    gl_FragColor = vec4(uLight > 0.5 ? graph * (1.0 - 0.5 * vT) : mix(vec3(0.62, 0.64, 0.66) * 0.6, vC, vT) * k, 1.0);
  }
`

export const colourFragment = `
  uniform float uPopK, uW, uCloud;
  varying vec3 vPop;
  varying float vPopA;
  varying float vMot;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    float dw = length(gl_PointCoord - 0.5) * 2.0;

    if (dw > 1.0 || vPopA < 0.002) discard;

    float kw = exp(-dw * dw * 2.2) * (1.0 - dw);
    float gran = 0.82 + 0.18 * h21(floor(gl_FragCoord.xy * 0.5));
    float a = clamp(kw * mix(1.7, 0.95, uCloud), 0.0, 1.0) * vPopA * uPopK * gran * vMot;
    vec3 c = mix(vec3(1.0, 0.984, 0.906), vPop, a);
    gl_FragColor = vec4(mix(vec3(1.0), c, uW), 1.0);
  }
`

export const landscapeVertex = `
  attribute float aDelay, aH;
  uniform float uTime, uLand, uExt, uFall;
  uniform vec2 uG, uL;
  varying float vA;
  varying vec3 vC;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float f = clamp((uLand * 1.5 - aDelay) / 0.5, 0.0, 1.0);
    float rev = smoothstep(0.55, 1.0, f);
    float r = distance(position.xz, uG);
    float ph = fract(-uTime * 0.08);
    float ring = exp(-pow((r - ph * 2.8) * 7.0, 2.0)) + exp(-pow((r - fract(ph + 0.5) * 2.8) * 7.0, 2.0));
    float edge = smoothstep(uExt, uExt * 0.8, max(abs(position.x), abs(position.z)));
    float depth = smoothstep(14.0, 3.0, -mv.z);
    vA = rev * edge * (0.08 + 0.14 * aH + 0.24 * ring * (0.25 + aH)) * (0.5 + 0.5 * depth) * (1.0 - smoothstep(0.0, 0.55, uFall));
    float hg = exp(-dot(position.xz - uG, position.xz - uG) / 0.5);
    float hl = exp(-dot(position.xz - uL, position.xz - uL) / 0.35);
    vec3 tint = vec3(0.95, 0.45, 0.88) * hg + vec3(0.72, 0.92, 0.55) * hl;
    vC = mix(vec3(0.86, 0.86, 0.94), tint + vec3(0.62, 0.62, 0.80) * (1.0 - hg - hl), 0.45 + 0.5 * max(hg, hl));
  }
`

export const landscapeFragment = `
  uniform float uLight;
  varying float vA;
  varying vec3 vC;

  void main() {
    const vec3 L = vec3(1.0, 0.984, 0.906);
    vec3 ink = mix(vec3(0.33, 0.22, 0.20), vC * 0.6, 0.4);
    gl_FragColor = vec4(uLight > 0.5 ? (L - ink) * vA * 1.2 : vC * vA, 1.0);
  }
`

export const sparkleVertex = `
  attribute float aSeed;
  uniform float uTime, uA, uPx, uFall;
  varying float vA;

  void main() {
    float ft = clamp(uFall * 1.7 - aSeed * 0.7, 0.0, 1.0);
    vec3 q = position;
    q.y -= ft * ft * 3.6;
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.6 + 0.4 * sin(uTime * 3.0 + aSeed * 40.0);
    vA = uA * 0.22 * tw * (1.0 - smoothstep(0.7, 1.0, ft));
    gl_PointSize = uPx;
  }
`

export const sparkleFragment = `
  uniform float uLight;
  varying float vA;

  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.15, length(d));
    gl_FragColor = vec4(uLight > 0.5 ? vec3(0.7, 0.75, 0.68) * a * vA * 1.4 : vec3(0.96, 0.95, 1.0) * a * vA, 1.0);
  }
`

export const numberVertex = `
  attribute vec3 aStart;
  attribute float aChar, aSeed, aDelay, aTip, aSize, aND, aHill, aKeep;
  uniform float uTime, uBloom, uAdv, uPx, uIn, uCloudN, uFly, uGraphN, uPlantN, uStage, uFall;
  varying float vChar;
  varying float vA;
  varying float vHot;
  varying float vHill;

  float h(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
  }

  void main() {
    vec3 p0 = aStart + vec3(sin(uTime * 0.13 + aSeed * 20.0) * 0.07, sin(uTime * 0.11 + aSeed * 9.0) * 0.06, 0.0);
    float f = clamp((uFly * 1.45 - aDelay) / 0.32, 0.0, 1.0);
    float e = f * f * (3.0 - 2.0 * f);
    float fl = sin(3.14159 * e);
    vec3 p = mix(p0, position, e);
    p += fl * vec3(sin(aSeed * 31.0 + uTime * 2.0), cos(aSeed * 17.0 + uTime * 1.7), 1.4 * sin(aSeed * 7.0)) * 0.22;
    float ftn = clamp(uFall * 1.7 - aSeed * 0.7, 0.0, 1.0);
    p.y -= ftn * ftn * 3.6;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float flick = step(0.001, f) * step(f, 0.999);
    float spin = mod(aChar + floor(uTime * 14.0 + aSeed * 40.0), 10.0);
    vChar = (aChar < 9.5) ? mix(aChar, spin, flick) : aChar;

    if (f < 0.001) {
      float t1 = 0.18 + 0.22 * h(aSeed * 41.0), t2 = 0.55 + 0.25 * h(aSeed * 67.0);
      vChar = uStage < t1 ? 0.0 : uStage < t2 ? (h(aSeed * 83.0) < 0.5 ? 12.0 : 13.0) : aChar;
    }

    float landed = smoothstep(0.9, 1.0, f);
    float flash = step(0.985, h(floor(uTime * 3.0 + aSeed * 17.0) + aSeed * 311.0)) * smoothstep(0.5, 0.95, aTip) * sin(3.14159 * uBloom);
    float bph = fract(uTime * 1.6 + aSeed * 13.0);
    float blink = step(0.45, h(floor(uTime * 1.6 + aSeed * 13.0) + aSeed * 53.0)) * sin(3.14159 * bph);
    float pre = f > 0.001 ? 1.0 : blink;
    float flight = uIn * mix((0.55 + 0.45 * fl) * pre, 0.9 * flash, landed);
    float c2 = smoothstep(0.12, 0.4, uAdv) * (1.0 - smoothstep(0.5 + 0.25 * aND, 0.7 + 0.25 * aND, uAdv));
    float tw = 0.5 + 0.5 * sin(uTime * (0.5 + 0.9 * aSeed) + aSeed * 40.0);
    float dream = uCloudN * c2 * smoothstep(0.8, 0.995, tw);

    if (dream > flight) {
      vChar = (aChar < 9.5) ? mod(aChar + floor(uTime * 1.2 + aSeed * 30.0), 10.0) : aChar;
    }

    float pph = fract(uTime * 1.3 + aSeed * 11.0);
    float ptw = step(mix(0.8, 0.4, aKeep), h(floor(uTime * 1.3 + aSeed * 11.0) + aSeed * 71.0)) * sin(3.14159 * pph);
    float kept = smoothstep(0.9, 1.0, f) * uPlantN * min(1.0, ptw * 1.6);

    if (kept > flight && kept > dream) {
      vChar = aChar;
    }

    float gph = fract(uTime * 1.6 + aSeed * 13.0);
    float gtw = uGraphN * step(0.88, h(floor(uTime * 1.6 + aSeed * 13.0) + aSeed * 97.0)) * sin(3.14159 * gph);

    if (gtw > max(max(flight, kept), dream * 0.6)) {
      vChar = aChar;
    }

    vA = max(max(max(flight, kept), dream * 0.6), gtw * 1.2);
    vHot = gtw > max(flight, dream) ? 0.0 : max(fl, dream);
    vHill = aHill;
    float size = aSize * mix(1.0, mix(0.8, 0.3, landed), step(dream, flight)) * (1.0 + 0.05 * step(flight, dream));

    if (kept > flight && kept > dream) {
      size = aSize;
    }

    if (gtw * 0.95 > max(max(flight, kept), dream * 0.6)) {
      size = aSize * 1.45;
    }

    gl_PointSize = max(1.0, size * uPx / -mv.z);
  }
`

export const numberFragment = `
  uniform sampler2D uAtlas;
  uniform float uLight;
  varying float vChar;
  varying float vA;
  varying float vHot;
  varying float vHill;

  void main() {
    if (vA < 0.004) discard;

    vec2 pc = gl_PointCoord;
    vec2 uv = vec2((floor(vChar + 0.5) + pc.x) * (64.0 / 1024.0), 1.0 - pc.y);
    float a = texture2D(uAtlas, uv).a;
    const vec3 L = vec3(1.0, 0.984, 0.906);
    vec3 ink = mix(vec3(0.40, 0.33, 0.32), vec3(0.20, 0.24, 0.44), vHot * 0.7);
    vec3 c = mix(vec3(0.82, 0.82, 0.86), vHill > 0.5 ? vec3(1.0, 0.72, 0.80) : vec3(0.88, 1.0, 0.62), vHot * 0.8);
    gl_FragColor = vec4(uLight > 0.5 ? (L - ink) * a * vA * 1.1 : c * a * vA, 1.0);
  }
`

export const backgroundVertex = `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

export const backgroundFragment = `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime, uAmt, uK;
  uniform vec3 uA, uB;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
  }

  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);

    for (int i = 0; i < 5; i++) {
      s += a * vn(p);
      p = m * p;
      a *= 0.5;
    }

    return s;
  }

  float pool(vec2 q, float r, float sd, out float n) {
    vec2 w = vec2(fbm(q / r * 0.9 + sd + uTime * 0.01), fbm(q / r * 0.9 + sd + 5.2 - uTime * 0.012)) - 0.5;
    vec2 w2 = vec2(fbm(q / r * 2.6 + sd * 2.0), fbm(q / r * 2.6 + sd * 3.0 + 1.7)) - 0.5;
    float d = length(q / r + w * 1.4 + w2 * 0.5);
    n = fbm(q / r * 3.2 + sd * 4.0);
    float body = smoothstep(1.1, 0.45, d) * (0.55 + 0.75 * n);
    float rim = exp(-pow((d - 0.98) * 8.0, 2.0)) * 0.35;
    return body + rim;
  }

  vec3 fluor(vec2 q, float r, vec3 c1, vec3 c2, float sd) {
    vec2 w = vec2(fbm(q / r * 0.9 + sd + uTime * 0.02), fbm(q / r * 0.9 + sd + 5.2 - uTime * 0.025)) - 0.5;
    float d = length(q / r + w * 1.5);
    return mix(c1, c2, smoothstep(0.1, 1.3, d)) * exp(-d * d * 2.6) * 0.14;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    float gr = (h21(gl_FragCoord.xy + fract(uTime * 7.0) * 97.0) - 0.5) * 0.024;
    vec3 lt = vec3(1.0, 0.984, 0.906);
    vec3 dk = vec3(0.176, 0.173, 0.173) + gr;
    bool pooled = uAmt > 0.0;

    if (pooled && uK < 1.0 && length(uv - uA.xy) < uA.z * 2.6) {
      float na;
      float pa = pool(uv - uA.xy, uA.z, 1.3, na);
      vec3 pigA = mix(vec3(0.914, 0.706, 0.745), vec3(0.851, 0.604, 0.682), smoothstep(0.35, 0.7, na));
      pigA = mix(pigA, vec3(0.725, 0.690, 0.851), 0.45 * smoothstep(0.6, 0.78, fbm((uv - uA.xy) * 5.0 + 9.0)));
      lt = mix(lt, pigA, clamp(pa * uAmt, 0.0, 0.85));
    }

    if (pooled && uK < 1.0 && length(uv - uB.xy) < uB.z * 2.6) {
      float nb;
      float pb = pool(uv - uB.xy, uB.z, 7.1, nb);
      vec3 pigB = mix(vec3(0.980, 0.808, 0.729), vec3(0.914, 0.706, 0.745), smoothstep(0.4, 0.75, nb));
      pigB = mix(pigB, vec3(0.765, 0.627, 0.784), 0.6 * smoothstep(0.6, 0.78, fbm((uv - uB.xy) * 5.0 + 3.0)));
      lt = mix(lt, pigB, clamp(pb * uAmt, 0.0, 0.85));
    }

    lt += gr * 0.5;

    if (pooled && uK > 0.0) {
      dk += (fluor(uv - uA.xy, uA.z, vec3(0.910, 0.208, 0.451), vec3(0.98, 0.808, 0.729), 1.3) + fluor(uv - uB.xy, uB.z, vec3(0.98, 0.808, 0.729), vec3(0.70, 0.66, 1.0), 7.1)) * uAmt;
    }

    gl_FragColor = vec4(mix(lt, dk, uK), 1.0);
  }
`
