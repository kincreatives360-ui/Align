export const FS_TRANSITION = `#version 300 es
precision highp float;
uniform sampler2D uTexA, uTexB;
uniform vec2 uRes;
uniform int uKind;
uniform float uProgress;
uniform vec2 uDir;
uniform float uSoft;
uniform vec3 uColor;
out vec4 o;

vec4 blurSample(sampler2D tex, vec2 uv, vec2 dir, float radius) {
  vec4 acc = vec4(0.0);
  float wSum = 0.0;
  for (int i = -3; i <= 3; i++) {
    float fi = float(i);
    float w = exp(-0.22 * fi * fi);
    acc += texture(tex, clamp(uv + dir * fi * radius, 0.001, 0.999)) * w;
    wSum += w;
  }
  return acc / max(wSum, 0.0001);
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));
  vec2 dir = length(uDir) > 0.001 ? normalize(uDir) : vec2(1.0, 0.0);

  if (uKind == 0) {
    // cut
    o = p < 0.5 ? texture(uTexA, uv) : texture(uTexB, uv);
    return;
  }

  if (uKind == 1) {
    // crossfade
    o = mix(texture(uTexA, uv), texture(uTexB, uv), p);
    return;
  }

  if (uKind == 2) {
    // dip to color
    vec4 dipCol = vec4(uColor, 1.0);
    if (p < 0.5) {
      o = mix(texture(uTexA, uv), dipCol, p * 2.0);
    } else {
      o = mix(dipCol, texture(uTexB, uv), (p - 0.5) * 2.0);
    }
    return;
  }

  if (uKind == 3) {
    // slide (B slides in over A along dir)
    vec2 uvB = uv + dir * (1.0 - p);
    bool inB = uvB.x >= 0.0 && uvB.x <= 1.0 && uvB.y >= 0.0 && uvB.y <= 1.0;
    o = inB ? texture(uTexB, uvB) : texture(uTexA, uv);
    return;
  }

  if (uKind == 4) {
    // push (A exits along dir as B enters along dir)
    vec2 uvA = uv - dir * p;
    vec2 uvB = uv + dir * (1.0 - p);
    bool inB = uvB.x >= 0.0 && uvB.x <= 1.0 && uvB.y >= 0.0 && uvB.y <= 1.0;
    o = inB ? texture(uTexB, uvB) : texture(uTexA, clamp(uvA, 0.0, 1.0));
    return;
  }

  if (uKind == 5) {
    // wipe
    float soft = max(0.01, uSoft);
    float proj = dot(uv - 0.5, dir) + 0.5;
    float edge = mix(-soft, 1.0 + soft, p);
    float m = 1.0 - smoothstep(edge - soft, edge + soft, proj);
    o = mix(texture(uTexA, uv), texture(uTexB, uv), m);
    return;
  }

  if (uKind == 6) {
    // zoom
    float sA = mix(1.0, 1.28, p);
    float sB = mix(0.76, 1.0, p);
    vec2 uvA = (uv - 0.5) / sA + 0.5;
    vec2 uvB = (uv - 0.5) / sB + 0.5;
    o = mix(texture(uTexA, clamp(uvA, 0.0, 1.0)), texture(uTexB, clamp(uvB, 0.0, 1.0)), p);
    return;
  }

  if (uKind == 7) {
    // blur crossfade
    float amt = sin(p * 3.14159265) * 0.008;
    vec4 a = 0.5 * (blurSample(uTexA, uv, vec2(1.0, 0.0), amt) + blurSample(uTexA, uv, vec2(0.0, 1.0), amt));
    vec4 b = 0.5 * (blurSample(uTexB, uv, vec2(1.0, 0.0), amt) + blurSample(uTexB, uv, vec2(0.0, 1.0), amt));
    o = mix(a, b, p);
    return;
  }

  if (uKind == 8) {
    // iris
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 delta = (uv - 0.5) * vec2(aspect, 1.0);
    float maxR = length(vec2(0.5 * aspect, 0.5));
    float soft = max(0.015, uSoft * 0.5);
    float r = p * (maxR + soft);
    float m = 1.0 - smoothstep(r - soft, r + soft, length(delta));
    o = mix(texture(uTexA, uv), texture(uTexB, uv), m);
    return;
  }

  // 9: whip (fast directional motion blur push along dir)
  float blurAmt = sin(p * 3.14159265) * 0.022;
  vec2 uvA = uv - dir * p;
  vec2 uvB = uv + dir * (1.0 - p);
  bool inB = uvB.x >= 0.0 && uvB.x <= 1.0 && uvB.y >= 0.0 && uvB.y <= 1.0;
  o = inB ? blurSample(uTexB, uvB, dir, blurAmt) : blurSample(uTexA, uvA, dir, blurAmt);
}
`;
