export const FS_LAYER = `#version 300 es
precision highp float;
uniform sampler2D uLayer;
uniform vec2 uRes;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));
  o = texture(uLayer, vec2(uv.x, 1.0 - uv.y));
}
`;
