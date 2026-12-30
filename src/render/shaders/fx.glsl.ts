import { COMMON } from './common.glsl';

/**
 * Mapping from ShaderCatalog ID to `uEffect` integer uniform in `FS_FX`.
 * Every effect except `glyph-dither` (which renders font glyphs via 2D fillText)
 * runs natively on the GPU in WebGL2 with zero CPU readback.
 */
export const GPU_FX_ID: Record<string, number> = {
  // Blur / Optics
  blur: 1,
  'bokeh-blur': 2,
  'progressive-blur': 3,
  'gooey-merge': 4,
  bloom: 5,
  'star-glow': 6,
  'light-rays': 7,
  chromatic: 8,
  'crystal-prism': 9,
  'pattern-refraction': 10,
  'lens-distortion': 11,
  'edge-lens': 12,
  // Retro / Glitch
  pixelate: 13,
  mosaic: 14,
  cubify: 15,
  crt: 16,
  'apple-ii': 17,
  glitch: 18,
  'slice-shift': 19,
  'slice-stretch': 20,
  'block-swap': 21,
  'jpeg-glitch': 22,
  vhs: 23,
  ntsc: 24,
  // Stylize / Color
  halftone: 25,
  risograph: 26,
  hatching: 27,
  dither: 28,
  posterize: 29,
  'tone-layers': 30,
  cyanotype: 31,
  'gradient-map': 32,
  'edge-detect': 33,
  outlines: 34,
  emboss: 35,
  // Distort
  water: 36,
  turbulence: 37,
  warp: 38,
  modulation: 39,
  'elastic-grid': 40,
  trails: 41,
  'pixel-sort': 42,
  'pixel-stretch': 43,
  scatter: 44,
  shatter: 45,
  'grid-split': 46,
  'camera-shake': 47,
  kaleidoscope: 48,
  // Film / Adjust
  'light-leak': 49,
  vignette: 50,
  grain: 51,
  'dust-scratches': 52,
  'paper-texture': 53,
  adjust: 54,
  'paper-cutout': 55,
  'ink-bleed': 56,
  'blob-tracking': 57,
};

export const FS_FX = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform int uEffect;
uniform float uAmt;
uniform float uTime;
uniform float uOpacity;
uniform vec4 uRegion;    // cx, cy (0..1, top-down), w, h (0..1)
uniform float uRegionR;  // 0..1 normalized corner radius
uniform int uHasRegion;
out vec4 o;
${COMMON}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

float bayer4(vec2 p) {
  int x = int(mod(floor(p.x), 4.0));
  int y = int(mod(floor(p.y), 4.0));
  int idx = y * 4 + x;
  float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return m[idx] / 16.0 - 0.5;
}

vec4 sampleBlur(vec2 uv, float lod) {
  vec2 px = pow(2.0, max(0.0, lod - 0.5)) / max(uRes, vec2(1.0));
  vec4 acc = textureLod(uSrc, uv, lod) * 0.28;
  acc += textureLod(uSrc, clamp(uv + vec2( px.x,  0.0), 0.001, 0.999), lod) * 0.12;
  acc += textureLod(uSrc, clamp(uv + vec2(-px.x,  0.0), 0.001, 0.999), lod) * 0.12;
  acc += textureLod(uSrc, clamp(uv + vec2( 0.0,  px.y), 0.001, 0.999), lod) * 0.12;
  acc += textureLod(uSrc, clamp(uv + vec2( 0.0, -px.y), 0.001, 0.999), lod) * 0.12;
  acc += textureLod(uSrc, clamp(uv + vec2( px.x,  px.y), 0.001, 0.999), lod) * 0.06;
  acc += textureLod(uSrc, clamp(uv + vec2(-px.x,  px.y), 0.001, 0.999), lod) * 0.06;
  acc += textureLod(uSrc, clamp(uv + vec2( px.x, -px.y), 0.001, 0.999), lod) * 0.06;
  acc += textureLod(uSrc, clamp(uv + vec2(-px.x, -px.y), 0.001, 0.999), lod) * 0.06;
  return acc;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));
  vec4 base = texture(uSrc, uv);
  float amt = clamp(uAmt, 0.0, 1.5);
  if (amt <= 0.005 || uEffect <= 0) {
    o = base;
    return;
  }

  // Optional rounded-rect sub-region mask (uRegion.y is top-down)
  float mask = clamp(uOpacity, 0.0, 1.0);
  if (uHasRegion > 0) {
    vec2 pPx = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 rc = uRegion.xy * uRes;
    vec2 halfSize = uRegion.zw * uRes * 0.5;
    float rad = min(halfSize.x, halfSize.y) * clamp(uRegionR, 0.0, 1.0);
    float d = sdRoundBox(pPx - rc, halfSize, rad);
    mask *= 1.0 - smoothstep(-1.0, 1.0, d);
    if (mask <= 0.001) {
      o = base;
      return;
    }
  }

  vec3 col = base.rgb;
  float alpha = base.a;
  vec2 px = 1.0 / max(uRes, vec2(1.0));

  if (uEffect >= 1 && uEffect <= 4) {
    // blur / bokeh-blur / progressive-blur / gooey-merge
    float lod = (uEffect == 2 ? 3.2 : 2.5) * amt;
    if (uEffect == 3) lod *= smoothstep(0.15, 0.95, abs(uv.y - 0.5) * 2.0);
    vec4 bl = sampleBlur(uv, lod);
    col = mix(col, bl.rgb, min(1.0, amt));
    if (uEffect == 4) col = smoothstep(0.18, 0.82, col);
  } else if (uEffect >= 5 && uEffect <= 7) {
    // bloom / star-glow / light-rays
    vec3 glow = sampleBlur(uv, 2.2 + amt * 2.0).rgb * 1.35;
    if (uEffect == 6) {
      for (int i = -3; i <= 3; i++) {
        float fi = float(i) * amt * 4.0;
        glow += textureLod(uSrc, clamp(uv + vec2(fi * px.x, 0.0), 0.0, 1.0), 1.5).rgb * 0.08;
        glow += textureLod(uSrc, clamp(uv + vec2(0.0, fi * px.y), 0.0, 1.0), 1.5).rgb * 0.08;
      }
    } else if (uEffect == 7) {
      vec2 rayDir = (uv - vec2(0.5)) * 0.025 * amt;
      for (int i = 1; i <= 6; i++) {
        glow += textureLod(uSrc, clamp(uv - rayDir * float(i), 0.0, 1.0), 1.5).rgb * 0.12;
      }
    }
    vec3 screenCol = 1.0 - (1.0 - col) * (1.0 - clamp(glow, 0.0, 1.0));
    col = mix(col, screenCol, min(0.85, amt * 0.65));
  } else if (uEffect >= 8 && uEffect <= 10) {
    // chromatic / crystal-prism / pattern-refraction
    float shift = (1.0 + amt * 8.0) * px.x;
    float r = texture(uSrc, clamp(uv + vec2(shift, 0.0), 0.0, 1.0)).r;
    float b = texture(uSrc, clamp(uv - vec2(shift, 0.0), 0.0, 1.0)).b;
    vec3 splitCol = vec3(r, col.g, b);
    col = mix(col, splitCol, min(1.0, amt));
  } else if (uEffect == 11 || uEffect == 12) {
    // lens-distortion / edge-lens
    vec2 p = uv - 0.5;
    float r2 = dot(p, p);
    float k = uEffect == 11 ? amt * 0.55 : amt * 0.85;
    vec2 duv = 0.5 + p * (1.0 + k * r2) / (1.0 + k * 0.25);
    col = texture(uSrc, clamp(duv, 0.0, 1.0)).rgb;
  } else if (uEffect >= 13 && uEffect <= 15) {
    // pixelate / mosaic / cubify
    float stepPx = max(2.0, floor(2.0 + amt * 18.0));
    vec2 q = (floor(gl_FragCoord.xy / stepPx) + 0.5) * stepPx * px;
    col = texture(uSrc, clamp(q, 0.0, 1.0)).rgb;
  } else if (uEffect == 16 || uEffect == 17) {
    // crt / apple-ii
    float row = mod(floor(gl_FragCoord.y), 3.0);
    if (row < 0.5) col *= 1.0 - 0.35 * min(1.0, amt);
    else if (row < 1.5) col += (uEffect == 17 ? vec3(0.22, 1.0, 0.47) : vec3(0.47, 0.82, 1.0)) * (uEffect == 17 ? 0.14 : 0.08) * amt;
    if (uEffect == 17) {
      float lum = luma(col);
      col = mix(col, vec3(0.15, 1.0, 0.43) * (0.25 + lum * 0.95), min(1.0, 0.72 * amt));
    }
  } else if (uEffect >= 18 && uEffect <= 24) {
    // glitch / slice-shift / slice-stretch / block-swap / jpeg-glitch / vhs / ntsc
    float tick = floor(uTime * 12.0);
    float band = floor(uv.y * (8.0 + amt * 14.0));
    float h = hash12(vec2(band, tick));
    float dx = (h > 0.58) ? (sin(band * 9.7 + tick * 5.3) * amt * 24.0 * px.x) : 0.0;
    vec2 guv = vec2(fract(uv.x + dx), uv.y);
    col = texture(uSrc, guv).rgb;
    if (uEffect == 23 || uEffect == 24) {
      float r = texture(uSrc, clamp(guv + vec2(3.0 * amt * px.x, 0.0), 0.0, 1.0)).r;
      float b = texture(uSrc, clamp(guv - vec2(3.0 * amt * px.x, 0.0), 0.0, 1.0)).b;
      col = mix(col, vec3(r, col.g, b), 0.65);
      if (mod(floor(gl_FragCoord.y), 4.0) < 1.0) col += 0.06 * amt;
    }
  } else if (uEffect == 25 || uEffect == 26) {
    // halftone / risograph
    float cell = max(6.0, floor(12.0 - amt * 4.0));
    vec2 center = (floor(gl_FragCoord.xy / cell) + 0.5) * cell;
    vec3 c0 = texture(uSrc, clamp(center * px, 0.0, 1.0)).rgb;
    float lum = luma(c0);
    float rad = max(0.8, (0.15 + lum * 0.42) * cell);
    float d = length(gl_FragCoord.xy - center);
    float dotMask = 1.0 - smoothstep(rad - 0.8, rad + 0.8, d);
    vec3 dotCol = uEffect == 26 ? (lum > 0.45 ? vec3(1.0, 0.30, 0.43) : vec3(0.22, 0.74, 0.97)) : c0;
    vec3 bg = mix(col, vec3(0.04, 0.04, 0.055), min(0.82, amt * 0.65));
    col = mix(bg, dotCol, dotMask);
  } else if (uEffect == 27) {
    // hatching
    float cell = max(6.0, floor(12.0 - amt * 4.0));
    float lum = luma(col);
    float diag = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / cell) - 0.5);
    float stroke = (1.0 - smoothstep(0.04, 0.14, diag)) * step(0.15, lum);
    col = mix(col, vec3(0.94, 0.96, 1.0), stroke * min(0.85, 0.3 + amt * 0.5));
  } else if (uEffect >= 28 && uEffect <= 30) {
    // dither / posterize / tone-layers
    float levels = uEffect == 28 ? 3.0 : max(2.0, floor(8.0 - amt * 5.0));
    float bias = uEffect == 28 ? bayer4(gl_FragCoord.xy) * 0.32 * amt : 0.0;
    col = clamp(floor((col + bias) * (levels - 1.0) + 0.5) / (levels - 1.0), 0.0, 1.0);
  } else if (uEffect == 31 || uEffect == 32) {
    // cyanotype / gradient-map
    float lum = luma(col);
    vec3 mapped = uEffect == 31
      ? vec3(lum * 0.725, 0.157 + lum * 0.784, 0.373 + lum * 0.627)
      : vec3(min(1.0, lum * 1.255), sin(lum * 3.14159265) * 0.824, (1.0 - lum) * 0.863 + 0.137);
    col = mix(col, mapped, min(1.0, amt));
  } else if (uEffect >= 33 && uEffect <= 35) {
    // edge-detect / outlines / emboss
    float lC = luma(col);
    float lR = luma(texture(uSrc, clamp(uv + vec2(px.x, 0.0), 0.0, 1.0)).rgb);
    float lD = luma(texture(uSrc, clamp(uv - vec2(0.0, px.y), 0.0, 1.0)).rgb);
    float gx = lR - lC;
    float gy = lD - lC;
    if (uEffect == 35) {
      float v = clamp(0.5 + (gx + gy) * 2.2, 0.0, 1.0);
      col = mix(col, vec3(v), min(1.0, amt));
    } else {
      float mag = min(1.0, length(vec2(gx, gy)) * 3.4);
      float v = uEffect == 34 ? (1.0 - mag) : mag;
      col = mix(col, vec3(v), min(1.0, amt));
    }
  } else if (uEffect >= 36 && uEffect <= 40) {
    // water / turbulence / warp / modulation / elastic-grid
    float amp = amt * (uEffect == 36 ? 14.0 : 20.0) * px.x;
    float freq = uEffect == 39 ? 0.08 : 0.035;
    float dx = sin(gl_FragCoord.y * freq + uTime * 4.2) * amp;
    col = texture(uSrc, clamp(uv + vec2(dx, 0.0), 0.0, 1.0)).rgb;
  } else if (uEffect == 41) {
    // trails
    vec3 acc = col;
    for (int i = 1; i <= 4; i++) {
      float fi = float(i);
      vec2 off = vec2(fi * 8.0 * amt * px.x, -fi * 3.0 * amt * px.y);
      vec3 s = texture(uSrc, clamp(uv - off, 0.0, 1.0)).rgb;
      float w = max(0.08, (0.35 * amt) / fi);
      acc = 1.0 - (1.0 - acc) * (1.0 - s * w);
    }
    col = acc;
  } else if (uEffect == 42 || uEffect == 43) {
    // pixel-sort / pixel-stretch
    float band = max(3.0, floor(6.0 - amt * 2.0));
    float yRow = floor(gl_FragCoord.y / band) * band;
    float s = sin(yRow * 0.13 + uTime * 2.5) * 0.5 + 0.5;
    float stretch = amt * 0.18;
    if (s > 0.35 && uv.x >= s && uv.x <= s + stretch) {
      col = texture(uSrc, vec2(s, uv.y)).rgb;
    }
  } else if (uEffect >= 44 && uEffect <= 46) {
    // scatter / shatter / grid-split
    vec2 grid = uEffect == 46 ? vec2(4.0, 4.0) : vec2(7.0, 6.0);
    vec2 cell = floor(uv * grid);
    float seed = cell.y * 31.0 + cell.x * 17.0;
    vec2 off = vec2(sin(seed + uTime * 2.0), cos(seed * 1.3 + uTime * 2.0)) * amt * 18.0 * px;
    col = texture(uSrc, clamp(uv - off, 0.0, 1.0)).rgb;
  } else if (uEffect == 47) {
    // camera-shake
    vec2 off = vec2(sin(uTime * 37.3) * 14.0, cos(uTime * 29.1) * 10.0) * amt * px;
    col = texture(uSrc, clamp(uv - off, 0.0, 1.0)).rgb;
  } else if (uEffect == 48) {
    // kaleidoscope
    vec2 muv = vec2(uv.x > 0.5 ? 1.0 - uv.x : uv.x, uv.y);
    col = mix(col, texture(uSrc, muv).rgb, min(0.85, amt));
  } else if (uEffect == 49) {
    // light-leak
    float asp = uRes.x / max(1.0, uRes.y);
    vec2 d = (vec2(uv.x, 1.0 - uv.y) - vec2(0.15, 0.2)) * vec2(asp, 1.0);
    float r = length(d) / (max(asp, 1.0) * 0.75);
    vec3 leak = mix(vec3(1.0, 0.55, 0.24) * 0.42, vec3(1.0, 0.24, 0.59) * 0.2, smoothstep(0.0, 0.5, r));
    leak *= (1.0 - smoothstep(0.45, 1.0, r)) * amt;
    col = 1.0 - (1.0 - col) * (1.0 - clamp(leak, 0.0, 1.0));
  } else if (uEffect == 50) {
    // vignette
    float d = length((uv - 0.5) * 2.0);
    float vig = smoothstep(0.5, 1.4, d) * 0.65 * min(1.0, amt);
    col *= 1.0 - vig;
  } else if (uEffect >= 51 && uEffect <= 53) {
    // grain / dust-scratches / paper-texture
    float strength = (uEffect == 53 ? 28.0 : 44.0) / 255.0 * min(1.2, amt);
    float n = (hash12(gl_FragCoord.xy + floor(uTime * 24.0) * 17.31) - 0.5) * 2.0 * strength;
    col = clamp(col + n, 0.0, 1.0);
    if (uEffect == 52) {
      float tStep = floor(uTime * 8.0);
      for (int k = 0; k < 6; k++) {
        float sx = sin(float(k) * 73.1 + tStep) * 0.5 + 0.5;
        float distPx = abs(uv.x - sx) * uRes.x;
        if (distPx < 1.0) col = mix(col, vec3(1.0), 0.28 * amt);
      }
    }
  } else if (uEffect >= 54 && uEffect <= 57) {
    // adjust / paper-cutout / ink-bleed / blob-tracking
    if (uEffect == 56) col = sampleBlur(uv, 1.1 * amt).rgb;
    float contrast = uEffect == 55 ? (1.6 + amt) : uEffect == 56 ? (1.4 + amt * 0.8) : (1.15 + amt * 0.45);
    float sat = uEffect == 55 ? (1.2 + amt * 0.4) : uEffect == 56 ? 1.0 : (1.25 + amt * 0.6);
    col = (col - 0.5) * contrast + 0.5;
    float l = luma(col);
    col = clamp(mix(vec3(l), col, sat), 0.0, 1.0);
  }

  o = vec4(mix(base.rgb, col, mask), alpha);
}
`;
