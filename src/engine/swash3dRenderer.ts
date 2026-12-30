import * as THREE from 'three';
import type { ParamValue } from '../state/types';

const TAU = Math.PI * 2;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function getNum(params: Record<string, ParamValue> | undefined, key: string, fallback: number): number {
  const v = params?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function getStr(params: Record<string, ParamValue> | undefined, key: string, fallback: string): string {
  const v = params?.[key];
  return typeof v === 'string' && v.length > 0 ? v : fallback;
}

function swashHash(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function swashNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = swashHash(ix, iy);
  const b = swashHash(ix + 1, iy);
  const c = swashHash(ix, iy + 1);
  const d = swashHash(ix + 1, iy + 1);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}

function swashStepAngle(time: number, period: number, hold: number, slots: number): number {
  const p = Math.max(0.2, period);
  const u = time / p;
  const idx = Math.floor(u);
  const f = u - idx;
  const moveSpan = Math.max(0.05, 1 - clamp01(hold));
  const m = clamp01(f / moveSpan);
  const eased = m < 0.5 ? 2 * m * m : 1 - Math.pow(-2 * m + 2, 2) / 2;
  return ((idx + eased) / slots) * TAU;
}

function parseHexToVec3(hex: string): THREE.Vector3 {
  const c = new THREE.Color();
  try {
    c.set(hex);
  } catch {
    c.set('#000000');
  }
  return new THREE.Vector3(c.r, c.g, c.b);
}

// Singleton WebGL offscreen renderer (returns null in headless/jsdom without WebGL)
let glRenderer: THREE.WebGLRenderer | null = null;
let glFailed = false;
let glWidth = 0;
let glHeight = 0;

function getWebGLRenderer(w: number, h: number): THREE.WebGLRenderer | null {
  if (glFailed) return null;
  if (typeof document === 'undefined') return null;
  const rw = Math.max(64, Math.min(1440, Math.round(w)));
  const rh = Math.max(64, Math.min(1440, Math.round(h)));
  if (!glRenderer) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = rw;
      canvas.height = rh;
      glRenderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
      });
      glRenderer.setPixelRatio(1);
      glRenderer.setClearColor(0x000000, 0);
      glWidth = rw;
      glHeight = rh;
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        texCache.clear();
        swashMatPool.length = 0;
        deformMatPool.length = 0;
        gridGeoPool.clear();
        glRenderer = null;
        glWidth = 0;
        glHeight = 0;
      });
    } catch {
      glFailed = true;
      return null;
    }
  }
  if (rw !== glWidth || rh !== glHeight) {
    glRenderer.setSize(rw, rh, false);
    glWidth = rw;
    glHeight = rh;
  }
  return glRenderer;
}

// LRU texture cache to avoid recreating 2D canvas textures every frame
const MAX_TEX_CACHE = 48;
const texCache = new Map<string, THREE.CanvasTexture>();

function getCachedTexture(key: string, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, repeatX = true, repeatY = true): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) {
    texCache.delete(key);
    texCache.set(key, existing);
    return existing;
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  if (texCache.size >= MAX_TEX_CACHE) {
    const oldest = texCache.keys().next().value;
    if (oldest) {
      texCache.get(oldest)?.dispose();
      texCache.delete(oldest);
    }
  }
  texCache.set(key, tex);
  return tex;
}

// Custom Swash ShaderMaterial supporting UV offset, back-side dimming/hiding, directional shading, and depth tint
const SWASH_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying float vViewZ;
  void main() {
    vUv = uv;
    vViewNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewZ = mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SWASH_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uUvOffset;
  uniform vec2 uUvScale;
  uniform float uBackAlpha;
  uniform float uBackDim;
  uniform float uDepthTint;
  uniform vec3 uDepthTintCol;
  uniform float uZNear;
  uniform float uZFar;
  uniform float uShade;
  uniform vec3 uLightDir;
  uniform float uShadeBias;
  uniform float uShadeGain;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying float vViewZ;
  void main() {
    vec2 uv = vUv * uUvScale + uUvOffset;
    vec4 tex = texture2D(uMap, uv);
    if (tex.a < 0.02) discard;

    bool isFront = gl_FrontFacing;
    if (!isFront && uBackAlpha <= 0.001) discard;

    vec3 col = tex.rgb;
    float alpha = tex.a;

    if (!isFront) {
      alpha *= uBackAlpha;
      if (uBackDim > 0.01) {
        col = mix(col, uDepthTintCol, uBackDim);
      }
    }

    if (uShade > 0.001) {
      float ndl = abs(dot(normalize(vViewNormal), normalize(uLightDir)));
      float shadeMask = uShade * clamp(uShadeBias - uShadeGain * ndl, 0.0, 1.0);
      col = mix(col, uDepthTintCol, shadeMask);
    }

    if (uDepthTint > 0.001) {
      float zNorm = clamp((vViewZ - uZFar) / max(0.001, uZNear - uZFar), 0.0, 1.0);
      float tintMask = uDepthTint * (1.0 - zNorm);
      col = mix(col, uDepthTintCol, tintMask);
    }

    gl_FragColor = vec4(col, alpha);
  }
`;

interface SwashMatOpts {
  map: THREE.Texture;
  uvOffset?: [number, number];
  uvScale?: [number, number];
  side?: THREE.Side;
  backAlpha?: number;
  backDim?: number;
  depthTint?: number;
  depthTintCol?: THREE.Vector3;
  zNear?: number;
  zFar?: number;
  shade?: number;
  lightDir?: THREE.Vector3;
  shadeBias?: number;
  shadeGain?: number;
  transparent?: boolean;
  depthWrite?: boolean;
}

// Reusable per-frame pools to avoid allocating/destroying GPU buffers & materials at 60fps
const swashMatPool: THREE.ShaderMaterial[] = [];
let swashMatCursor = 0;
const deformMatPool: THREE.MeshBasicMaterial[] = [];
let deformMatCursor = 0;
const gridGeoPool = new Map<string, { list: THREE.BufferGeometry[]; cursor: number }>();

const shared3DScene = new THREE.Scene();
const shared3DRoot = new THREE.Group();
shared3DRoot.rotation.order = 'ZXY';
shared3DScene.add(shared3DRoot);
const shared3DCamera = new THREE.PerspectiveCamera(45, 1, 0.05, 100);

const sharedDeformScene = new THREE.Scene();
const sharedDeformCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
sharedDeformCamera.position.set(0, 0, 10);

function beginFramePools(): void {
  swashMatCursor = 0;
  deformMatCursor = 0;
  gridGeoPool.forEach((bucket) => {
    bucket.cursor = 0;
  });
}

function makeSwashMaterial(opts: SwashMatOpts): THREE.ShaderMaterial {
  const transparent = opts.transparent ?? true;
  const depthWrite = opts.depthWrite ?? !transparent;
  const side = opts.side ?? THREE.DoubleSide;
  const uvOffX = opts.uvOffset?.[0] ?? 0;
  const uvOffY = opts.uvOffset?.[1] ?? 0;
  const uvScX = opts.uvScale?.[0] ?? 1;
  const uvScY = opts.uvScale?.[1] ?? 1;
  const dc = opts.depthTintCol;
  const ld = opts.lightDir;

  let mat = swashMatPool[swashMatCursor++];
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      vertexShader: SWASH_VERT,
      fragmentShader: SWASH_FRAG,
      side,
      transparent,
      depthWrite,
      uniforms: {
        uMap: { value: opts.map },
        uUvOffset: { value: new THREE.Vector2(uvOffX, uvOffY) },
        uUvScale: { value: new THREE.Vector2(uvScX, uvScY) },
        uBackAlpha: { value: opts.backAlpha ?? 1.0 },
        uBackDim: { value: opts.backDim ?? 0.0 },
        uDepthTint: { value: opts.depthTint ?? 0.0 },
        uDepthTintCol: { value: new THREE.Vector3(dc ? dc.x : 0, dc ? dc.y : 0, dc ? dc.z : 0) },
        uZNear: { value: opts.zNear ?? -2.5 },
        uZFar: { value: opts.zFar ?? -6.0 },
        uShade: { value: opts.shade ?? 0.0 },
        uLightDir: { value: new THREE.Vector3(ld ? ld.x : 0.35046, ld ? ld.y : 0.45059, ld ? ld.z : 0.82107) },
        uShadeBias: { value: opts.shadeBias ?? 0.62 },
        uShadeGain: { value: opts.shadeGain ?? 0.72 },
      },
    });
    (mat as unknown as { __pooled?: boolean }).__pooled = true;
    swashMatPool.push(mat);
    return mat;
  }

  mat.side = side;
  mat.transparent = transparent;
  mat.depthWrite = depthWrite;
  mat.uniforms.uMap.value = opts.map;
  (mat.uniforms.uUvOffset.value as THREE.Vector2).set(uvOffX, uvOffY);
  (mat.uniforms.uUvScale.value as THREE.Vector2).set(uvScX, uvScY);
  mat.uniforms.uBackAlpha.value = opts.backAlpha ?? 1.0;
  mat.uniforms.uBackDim.value = opts.backDim ?? 0.0;
  mat.uniforms.uDepthTint.value = opts.depthTint ?? 0.0;
  (mat.uniforms.uDepthTintCol.value as THREE.Vector3).set(dc ? dc.x : 0, dc ? dc.y : 0, dc ? dc.z : 0);
  mat.uniforms.uZNear.value = opts.zNear ?? -2.5;
  mat.uniforms.uZFar.value = opts.zFar ?? -6.0;
  mat.uniforms.uShade.value = opts.shade ?? 0.0;
  (mat.uniforms.uLightDir.value as THREE.Vector3).set(ld ? ld.x : 0.35046, ld ? ld.y : 0.45059, ld ? ld.z : 0.82107);
  mat.uniforms.uShadeBias.value = opts.shadeBias ?? 0.62;
  mat.uniforms.uShadeGain.value = opts.shadeGain ?? 0.72;
  return mat;
}

function acquireDeformMaterial(tex: THREE.Texture): THREE.MeshBasicMaterial {
  let mat = deformMatPool[deformMatCursor++];
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    (mat as unknown as { __pooled?: boolean }).__pooled = true;
    deformMatPool.push(mat);
    return mat;
  }
  mat.map = tex;
  return mat;
}

function drawTextStripTexture(
  key: string,
  text: string,
  fontFamily: string,
  weight: number,
  fgColor: string,
  bgColor: string | null,
  repeats: number,
  texW: number,
  texH: number,
  opts?: {
    borderCol?: string;
    borderPx?: number;
    stretchX?: boolean;
    rows?: number;
    altBg?: string;
    altFg?: string;
    grid?: boolean;
    gradientCols?: string[];
    padFrac?: number;
    padXFrac?: number;
    rowGap?: number;
    rowOffset?: number;
    verticalText?: boolean;
    spiralSlant?: number;
    rowFilter?: 'all' | 'even' | 'odd';
  },
): THREE.CanvasTexture {
  return getCachedTexture(
    key,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const rows = opts?.rows ?? 1;
      const rowH = h / rows;
      const gapFrac = clamp01(opts?.rowGap ?? 0);
      const rowFilter = opts?.rowFilter ?? 'all';
      const rowAllowed = (r: number) =>
        rowFilter === 'all' || (rowFilter === 'even' ? r % 2 === 0 : r % 2 === 1);

      if (opts?.verticalText) {
        // Meridian layout: vertical columns rotated 90°
        const cols = Math.max(2, rows);
        const colW = w / cols;
        if (bgColor) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, w, h);
        }
        const fSize = colW * 0.58;
        ctx.font = `${Math.round(weight)} ${fSize.toFixed(1)}px ${fontFamily}`;
        ctx.fillStyle = fgColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const segH = h / Math.max(1, repeats);
        for (let c = 0; c < cols; c++) {
          const cx = (c + 0.5) * colW;
          for (let r = 0; r < repeats; r++) {
            const cy = (r + 0.5) * segH;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.PI / 2);
            const m = ctx.measureText(text).width || 1;
            const sx = Math.min(1, (segH * 0.86) / m);
            ctx.scale(sx, 1);
            ctx.fillText(text, 0, 0);
            ctx.restore();
          }
        }
        return;
      }

      if (opts?.gradientCols && opts.gradientCols.length >= 2) {
        const g = ctx.createLinearGradient(0, 0, w, 0);
        opts.gradientCols.forEach((col, i) => {
          g.addColorStop(i / (opts.gradientCols!.length - 1), col);
        });
        ctx.fillStyle = g;
        for (let r = 0; r < rows; r++) {
          if (!rowAllowed(r)) continue;
          const ry = r * rowH + rowH * gapFrac * 0.5;
          const rh = rowH * (1 - gapFrac);
          ctx.fillRect(0, ry, w, rh + 0.5);
        }
      } else if (bgColor) {
        for (let r = 0; r < rows; r++) {
          if (!rowAllowed(r)) continue;
          ctx.fillStyle = opts?.altBg && r % 2 === 1 ? opts.altBg : bgColor;
          const ry = r * rowH + rowH * gapFrac * 0.5;
          const rh = rowH * (1 - gapFrac);
          ctx.fillRect(0, ry, w, rh + 0.5);
        }
      }

      if (opts?.grid && rowFilter !== 'odd') {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = Math.max(1.5, h * 0.008);
        const gx = Math.max(6, repeats * 4);
        for (let i = 0; i <= gx; i++) {
          const x = (i / gx) * w;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let r = 0; r <= rows; r++) {
          const y = r * rowH;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      }

      if (opts?.borderCol && opts.borderPx && opts.borderPx > 0 && rowFilter !== 'odd') {
        ctx.strokeStyle = opts.borderCol;
        ctx.lineWidth = opts.borderPx;
        const half = opts.borderPx / 2;
        ctx.strokeRect(half, half, w - opts.borderPx, h - opts.borderPx);
      }

      const pad = opts?.padFrac ?? 0.14;
      const padX = opts?.padXFrac ?? 0.07;
      const usableH = rowH * (1 - gapFrac);
      const fSize = Math.max(8, usableH * (1 - pad * 2));
      ctx.font = `${Math.round(weight)} ${fSize.toFixed(1)}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const segW = w / Math.max(1, repeats);
      const rowOff = opts?.rowOffset ?? 0;
      const slant = opts?.spiralSlant ?? 0;
      const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
      for (let r = 0; r < rows; r++) {
        if (!rowAllowed(r)) continue;
        const label = lines.length > 1 ? lines[r % lines.length] : (lines[0] || text);
        if (!label) continue;
        ctx.fillStyle = opts?.altFg && r % 2 === 1 ? opts.altFg : fgColor;
        const cy = (r + 0.5) * rowH;
        const shiftPx = ((r * rowOff) % 1) * w;
        for (let c = -1; c <= repeats; c++) {
          const cx = (c + 0.5) * segW + shiftPx;
          if (cx < -segW || cx > w + segW) continue;
          const m = ctx.measureText(label).width || 1;
          const fillRatio = Math.max(0.25, 1 - padX * 2);
          const targetW = segW * (opts?.stretchX ? Math.max(0.5, fillRatio) : Math.min(0.88, fillRatio));
          const sx = opts?.stretchX ? targetW / m : Math.min(1, targetW / m);
          ctx.save();
          ctx.translate(cx, cy);
          if (slant !== 0) ctx.rotate(slant);
          ctx.scale(sx, 1);
          ctx.fillText(label, 0, 0);
          ctx.restore();
        }
      }
    },
    texW,
    texH,
  );
}

// Build or reuse a pooled parametric UV grid BufferGeometry (updates positions in-place)
function buildParametricGrid(
  segU: number,
  segV: number,
  evalPos: (u: number, v: number) => [number, number, number],
): THREE.BufferGeometry {
  const key = `${segU}x${segV}`;
  let bucket = gridGeoPool.get(key);
  if (!bucket) {
    bucket = { list: [], cursor: 0 };
    gridGeoPool.set(key, bucket);
  }
  const cols = segU + 1;
  const rows = segV + 1;

  let geo = bucket.list[bucket.cursor++];
  if (geo) {
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    const positions = posAttr.array as Float32Array;
    let pIdx = 0;
    for (let j = 0; j < rows; j++) {
      const v = j / segV;
      for (let i = 0; i < cols; i++) {
        const u = i / segU;
        const [x, y, z] = evalPos(u, v);
        positions[pIdx++] = x;
        positions[pIdx++] = y;
        positions[pIdx++] = z;
      }
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  let pIdx = 0;
  let uIdx = 0;
  for (let j = 0; j < rows; j++) {
    const v = j / segV;
    for (let i = 0; i < cols; i++) {
      const u = i / segU;
      const [x, y, z] = evalPos(u, v);
      positions[pIdx++] = x;
      positions[pIdx++] = y;
      positions[pIdx++] = z;
      uvs[uIdx++] = u;
      uvs[uIdx++] = v;
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  (geo as unknown as { __pooled?: boolean }).__pooled = true;
  bucket.list.push(geo);
  return geo;
}

/**
 * Render Swash Group 12 (`3D`) presets using a true Three.js WebGL offscreen renderer
 * matching the 22 reference GIFs. Returns true if rendered, false if WebGL is unavailable.
 */
export function renderSwash3DWebGL(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  _fontSize: number,
  fontFamily: string,
  weight: number,
  color: string,
  w: number,
  h: number,
  t: number,
  params: Record<string, ParamValue> | undefined,
): boolean {
  const renderer = getWebGLRenderer(w, h);
  if (!renderer) return false;

  const speed = getNum(params, 'speed', 0.22);
  const phase = getNum(params, 'phase', 0);
  const tiltX = (getNum(params, 'tiltX', 18) * Math.PI) / 180;
  const tiltY = (getNum(params, 'tiltY', 0) * Math.PI) / 180;
  const tiltZ = (getNum(params, 'tiltZ', 0) * Math.PI) / 180;
  const perspective = clamp01(getNum(params, 'perspective', 0.6));
  const depthTint = clamp01(getNum(params, 'depthTint', 0.45));
  const depthTintHex = getStr(params, 'depthTintColor', '#000000');
  const depthTintCol = parseHexToVec3(depthTintHex);
  const backside = getStr(params, 'backside', 'show');
  const backAlpha = backside === 'hide' ? 0 : backside === 'dim' ? 0.28 : 1.0;
  const backDim = backside === 'show' ? 0.62 : 0.55;
  const rawRepeats = Math.round(getNum(params, 'repeats', 0));
  const rot = (phase + t * speed) * TAU;

  const rawLines = (text.trim() || 'KINETIC').split('\n').map((s) => s.trim().toUpperCase()).filter(Boolean);
  const cleanText = rawLines[0] || 'KINETIC';
  const multiText = rawLines.length >= 2 ? rawLines.join('\n') : `${cleanText}\nTYPE\nMOTION`;

  beginFramePools();
  const fov = 5 + 55 * perspective;
  const aspect = w / Math.max(1, h);
  const camera = shared3DCamera;
  camera.fov = fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const camDist = 2.4 / Math.tan((fov * Math.PI) / 360);
  camera.position.set(0, 0, camDist);
  camera.lookAt(0, 0, 0);

  const scene = shared3DScene;
  const root = shared3DRoot;
  root.clear();
  // Exact Swash ZXY Euler order: Rz * Rx * Ry
  root.rotation.order = 'ZXY';
  root.rotation.set(tiltX, tiltY, tiltZ);

  const disposables: Array<{ dispose: () => void }> = [];
  const zNear = -camDist + 1.4;
  const zFar = -camDist - 1.6;

  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    disposables.push(geo);
    if (Array.isArray(mat)) mat.forEach((m) => disposables.push(m));
    else disposables.push(mat);
    return mesh;
  };

  if (presetId === '3d-ring-tilt' || presetId === '3d-m-bius') {
    const isMobius = presetId === '3d-m-bius';
    const rep = Math.max(1, Math.min(12, rawRepeats || (isMobius ? 4 : 2)));
    const barOn = params?.barEnabled !== undefined ? Boolean(params.barEnabled) : isMobius;
    const faceCol = getStr(params, 'barFace', isMobius ? '#f2efe6' : '#111111');
    const edgeCol = getStr(params, 'barInner', isMobius ? '#ff4300' : '#f2f0ea');
    const barTwist = Math.round(getNum(params, 'barTwist', isMobius ? 1 : 0));
    const barRoll = getNum(params, 'barRoll', isMobius ? 0.15 : 0);

    if (barOn) {
      // Extruded twisted-bar ring (solid faces + thick edges; odd barTwist = Möbius)
      const faceTex = drawTextStripTexture(
        `mobius:${presetId}:${cleanText}:${fontFamily}:${weight}:${faceCol}:${rep}`,
        cleanText, fontFamily, weight, isMobius ? '#0a0a0a' : color, faceCol, rep, 1024, 256, { padFrac: 0.12 },
      );
      const edgeTex = drawTextStripTexture(
        `mobius-edge:${edgeCol}`,
        '', fontFamily, weight, '#0a0a0a', edgeCol, 1, 64, 64,
      );
      const R = 1.04;
      const halfW = 0.27;
      const halfT = 0.11;
      const segU = 128;
      const rollAng = barRoll * t * TAU;

      const evalPoint = (u: number, sW: number, sT: number): [number, number, number] => {
        const phi = u * TAU + rot;
        const alpha = (barTwist * 0.5) * (u * TAU) + rollAng;
        const nx = Math.sin(phi);
        const nz = Math.cos(phi);
        const ca = Math.cos(alpha);
        const sa = Math.sin(alpha);
        const rOff = sT * ca - sW * sa;
        const yOff = sT * sa + sW * ca;
        return [(R + rOff) * nx, yOff, (R + rOff) * nz];
      };

      const faces: Array<{ sW0: number; sW1: number; sT0: number; sT1: number; isEdge: boolean }> = [
        { sW0: -halfW, sW1: halfW, sT0: halfT, sT1: halfT, isEdge: false },
        { sW0: halfW, sW1: -halfW, sT0: -halfT, sT1: -halfT, isEdge: false },
        { sW0: halfW, sW1: halfW, sT0: -halfT, sT1: halfT, isEdge: true },
        { sW0: -halfW, sW1: -halfW, sT0: halfT, sT1: -halfT, isEdge: true },
      ];
      for (const f of faces) {
        const geo = buildParametricGrid(segU, 2, (u, v) =>
          evalPoint(u, f.sW0 + (f.sW1 - f.sW0) * v, f.sT0 + (f.sT1 - f.sT0) * v),
        );
        const mat = makeSwashMaterial({
          map: f.isEdge ? edgeTex : faceTex,
          side: THREE.DoubleSide,
          backAlpha,
          shade: 0.38,
          depthTint: depthTint * 0.6,
          depthTintCol,
          zNear,
          zFar,
          transparent: false,
          depthWrite: true,
        });
        addMesh(geo, mat);
      }
    } else {
      const tex = drawTextStripTexture(
        `ring:${cleanText}:${fontFamily}:${weight}:${color}:${rep}`,
        cleanText, fontFamily, weight, color, null, rep, 1024, 256,
      );
      const geo = new THREE.CylinderGeometry(1.18, 1.18, 0.44, 72, 1, true);
      const mat = makeSwashMaterial({
        map: tex,
        uvOffset: [phase + t * speed, 0],
        backAlpha,
        backDim,
        depthTint,
        depthTintCol,
        zNear,
        zFar,
        transparent: true,
        depthWrite: false,
      });
      addMesh(geo, mat);
    }
  } else if (presetId === '3d-sphere-axis') {
    const layout = getStr(params, 'sphereLayout', 'spiral');
    const latMax = (Math.max(20, Math.min(85, getNum(params, 'sphereLatMaxDeg', 70))) * Math.PI) / 180;
    const rep = Math.max(1, Math.min(8, rawRepeats || 4));
    const bandsParam = Math.round(getNum(params, 'sphereBands', 0));
    const bands = layout === 'rings'
      ? Math.max(2, Math.min(16, bandsParam || 5))
      : layout === 'meridians'
        ? Math.max(3, Math.min(18, bandsParam || 6))
        : 4;
    const tex = drawTextStripTexture(
      `sphere:${layout}:${cleanText}:${fontFamily}:${weight}:${color}:${rep}:${bands}`,
      cleanText, fontFamily, weight, color, null, Math.max(2, rep), 1024, 512,
      {
        rows: bands,
        padFrac: 0.16,
        verticalText: layout === 'meridians',
        spiralSlant: layout === 'spiral' ? -0.18 : 0,
      },
    );
    const geo = new THREE.SphereGeometry(1.12, 64, 40, 0, TAU, Math.PI / 2 - latMax, latMax * 2);
    const mat = makeSwashMaterial({
      map: tex,
      uvOffset: [phase + t * speed, layout === 'meridians' ? t * getNum(params, 'sphereDrift', 0) : 0],
      backAlpha,
      backDim,
      depthTint,
      depthTintCol,
      zNear,
      zFar,
      transparent: true,
      depthWrite: false,
    });
    addMesh(geo, mat);
  } else if (presetId === '3d-cylinder') {
    const rows = Math.max(3, Math.min(12, rawRepeats || 6));
    const barOn = Boolean(params?.barEnabled);
    const barFace = getStr(params, 'barFace', '#111111');
    const tex = drawTextStripTexture(
      `cyl:${cleanText}:${fontFamily}:${weight}:${color}:${barOn ? barFace : 'none'}:${rows}`,
      cleanText, fontFamily, weight, color, barOn ? barFace : null, 2, 1024, 1024, { rows, padFrac: 0.1 },
    );
    const geo = new THREE.CylinderGeometry(1.08, 1.08, 2.35, 64, 1, true);
    geo.rotateZ(Math.PI / 2);
    const mat = makeSwashMaterial({
      map: tex,
      uvOffset: [0, -(phase + t * speed)],
      backAlpha,
      backDim: barOn ? 0.35 : backDim,
      depthTint,
      depthTintCol,
      zNear,
      zFar,
      transparent: !barOn,
      depthWrite: barOn,
    });
    addMesh(geo, mat);
  } else if (presetId === '3d-twin-rings') {
    const crossRad = (getNum(params, 'crossAngle', 35) * Math.PI) / 180;
    const gap = getNum(params, 'ringGap', 0) * 0.7;
    const rep = Math.max(1, Math.min(8, rawRepeats || 3));
    const barOn = Boolean(params?.barEnabled);
    const barFace = getStr(params, 'barFace', '#111111');
    const tex = drawTextStripTexture(
      `twin:${cleanText}:${fontFamily}:${weight}:${color}:${barOn ? barFace : 'none'}:${rep}`,
      cleanText, fontFamily, weight, color, barOn ? barFace : null, rep, 1024, 256,
    );
    for (const sign of [-1, 1]) {
      const geo = new THREE.CylinderGeometry(1.12, 1.12, 0.38, 64, 1, true);
      const mat = makeSwashMaterial({
        map: tex,
        uvOffset: [(phase + t * speed) * sign, 0],
        backAlpha,
        backDim: barOn ? 0.35 : backDim,
        depthTint,
        depthTintCol,
        zNear,
        zFar,
        transparent: !barOn,
        depthWrite: barOn,
      });
      const mesh = addMesh(geo, mat);
      mesh.rotation.z = sign * crossRad;
      mesh.position.set(-sign * gap, 0, -sign * 0.18);
    }
  } else if (presetId === '3d-helix') {
    const rep = Math.max(2, Math.min(8, rawRepeats || 4));
    const barOn = Boolean(params?.barEnabled);
    const barFace = getStr(params, 'barFace', '#111111');
    const barTwist = getNum(params, 'barTwist', 0);
    const tex = drawTextStripTexture(
      `helix:${cleanText}:${fontFamily}:${weight}:${color}:${barOn ? barFace : 'none'}:${rep}`,
      cleanText, fontFamily, weight, color, barOn ? barFace : null, rep * 2, 1024, 192,
    );
    const turns = 3.2;
    const heightSpan = 2.0;
    const bandH = 0.28;
    const R = 0.62;
    const geo = buildParametricGrid(120, 4, (u, v) => {
      const a = u * turns * TAU + rot;
      const sv = (v - 0.5) * bandH;
      const tw = barOn ? barTwist * Math.PI * u * turns : 0;
      const rOff = sv * Math.sin(tw);
      const yOff = sv * Math.cos(tw);
      const y = (u - 0.5) * heightSpan + yOff;
      return [(R + rOff) * Math.sin(a), y, (R + rOff) * Math.cos(a)];
    });
    const mat = makeSwashMaterial({
      map: tex,
      backAlpha,
      backDim: barOn ? 0.35 : backDim,
      depthTint,
      depthTintCol,
      zNear,
      zFar,
      transparent: !barOn,
      depthWrite: barOn,
    });
    addMesh(geo, mat);
  } else if (presetId === '3d-text-tunnel') {
    // True 3D 4-wall receding square corridor matching l3d.text-tunnel.gif
    const rings = Math.max(4, Math.min(20, rawRepeats || 8));
    const copies = Math.max(1, Math.min(6, Math.round(getNum(params, 'tunnelCopies', 1))));
    const spacing = Math.max(0.4, getNum(params, 'tunnelSpacing', 1));
    const alongSpeed = getNum(params, 'tunnelAlongSpeed', 0.12);
    const rowOffset = getNum(params, 'tunnelRowOffset', 0.08);
    const tex = drawTextStripTexture(
      `tunnel:${cleanText}:${fontFamily}:${weight}:${color}:${copies}:${rings}:${rowOffset.toFixed(2)}`,
      cleanText, fontFamily, weight, color, null, copies * 2, 1024, 1024,
      { rows: Math.min(10, rings), padFrac: 0.08, rowOffset },
    );
    const tunnelSize = 2.15;
    const tunnelDepth = 5.4 * Math.min(1.6, 0.7 + spacing * 0.3);
    const walls: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
      { pos: [0, tunnelSize / 2, -tunnelDepth / 2 + 1.2], rot: [Math.PI / 2, 0, 0] },
      { pos: [0, -tunnelSize / 2, -tunnelDepth / 2 + 1.2], rot: [-Math.PI / 2, 0, Math.PI] },
      { pos: [-tunnelSize / 2, 0, -tunnelDepth / 2 + 1.2], rot: [0, Math.PI / 2, Math.PI / 2] },
      { pos: [tunnelSize / 2, 0, -tunnelDepth / 2 + 1.2], rot: [0, -Math.PI / 2, -Math.PI / 2] },
    ];
    for (const wall of walls) {
      const geo = new THREE.PlaneGeometry(tunnelSize, tunnelDepth, 1, 1);
      const mat = makeSwashMaterial({
        map: tex,
        uvOffset: [t * alongSpeed, -(phase + t * speed * 0.6)],
        side: THREE.DoubleSide,
        depthTint,
        depthTintCol,
        zNear: -camDist + 1.2,
        zFar: -camDist - tunnelDepth + 0.6,
        transparent: true,
        depthWrite: false,
      });
      const mesh = addMesh(geo, mat);
      mesh.position.set(...wall.pos);
      mesh.rotation.set(...wall.rot);
    }
  } else if (presetId === '3d-twisted-bar') {
    // True 3D vertical 4-sided twisted prism matching l3d.panter.gif
    const faceSpecs = [
      { bg: getStr(params, 'face1Fill', '#ffe600'), fg: getStr(params, 'face1Text', '#1a2bff') },
      { bg: getStr(params, 'face2Fill', '#6a2bd9'), fg: getStr(params, 'face2Text', '#20f0ff') },
      { bg: getStr(params, 'face3Fill', '#1ee83a'), fg: getStr(params, 'face3Text', '#ff2bd6') },
      { bg: getStr(params, 'face4Fill', '#e0302a'), fg: getStr(params, 'face4Text', '#20f0ff') },
    ];
    const barTwist = getNum(params, 'barTwist', 1.5);
    const barAspect = Math.max(0.02, Math.min(1, getNum(params, 'twistbarAspect', 1)));
    const barPad = Math.max(0, Math.min(2, getNum(params, 'barPad', 0.15)));
    const runSpeed = getNum(params, 'twistbarRun', 0.12);
    const rep = Math.max(2, Math.min(8, rawRepeats || 4));
    const halfH = 1.45;
    const hw = 0.22 + barPad * 0.12;
    const ht = hw * barAspect;
    const padFrac = Math.min(0.42, 0.08 + barPad * 0.16);

    const faceDefs: Array<{ x0: number; z0: number; x1: number; z1: number }> = [
      { x0: -hw, z0: ht, x1: hw, z1: ht },
      { x0: hw, z0: ht, x1: hw, z1: -ht },
      { x0: hw, z0: -ht, x1: -hw, z1: -ht },
      { x0: -hw, z0: -ht, x1: -hw, z1: ht },
    ];
    faceDefs.forEach((fd, idx) => {
      const spec = faceSpecs[idx];
      const tex = drawTextStripTexture(
        `tbar:${cleanText}:${fontFamily}:${weight}:${spec.bg}:${spec.fg}:${rep}:${padFrac.toFixed(2)}`,
        cleanText, fontFamily, weight, spec.fg, spec.bg, rep, 1024, 256, { padFrac },
      );
      const geo = buildParametricGrid(64, 2, (u, v) => {
        const y = (u - 0.5) * halfH * 2;
        const ang = barTwist * Math.PI * (u - 0.5) + rot;
        const lx = fd.x0 + (fd.x1 - fd.x0) * v;
        const lz = fd.z0 + (fd.z1 - fd.z0) * v;
        return [lx * Math.cos(ang) - lz * Math.sin(ang), y, lx * Math.sin(ang) + lz * Math.cos(ang)];
      });
      const mat = makeSwashMaterial({
        map: tex,
        uvOffset: [t * runSpeed, 0],
        side: THREE.DoubleSide,
        shade: 0.28,
        depthTint: depthTint * 0.5,
        depthTintCol,
        zNear,
        zFar,
        transparent: false,
        depthWrite: true,
      });
      addMesh(geo, mat);
    });
  } else if (presetId === '3d-bricks') {
    // True 3D stacked solid rectangular brick slabs matching l3d.brik.gif
    const widthMode = getStr(params, 'stackWidthMode', 'uniform');
    const depthRatio = getNum(params, 'stackDepth', 0.55);
    const gap = getNum(params, 'stackGap', 0);
    const padX = Math.max(0, Math.min(2, getNum(params, 'stackPadX', 0.3)));
    const padY = Math.max(0, Math.min(1, getNum(params, 'stackPadY', 0.1)));
    const motion = getStr(params, 'stackMotion', 'step90');
    const period = getNum(params, 'stackPeriod', 2.2);
    const hold = getNum(params, 'stackHold', 0.45);
    const stagger = getNum(params, 'stackStagger', 0.12);
    const alternate = params?.stackAlternate !== false;
    const sideText = params?.stackSideText !== false;
    const tiltJitter = (getNum(params, 'stackTiltJitter', 2.5) * Math.PI) / 180;
    const rotJitter = (getNum(params, 'stackRotJitter', 6) * Math.PI) / 180;
    const offsetJitter = getNum(params, 'stackOffsetJitter', 0.04);
    const seed = Math.round(getNum(params, 'stackSeed', 7));
    const frontCol = getStr(params, 'stackFrontCol', '#ff5a1f');
    const sideCol = getStr(params, 'stackSideCol', '#7c7a78');
    const capCol = getStr(params, 'stackCapCol', '#992800');

    const lines = rawLines.length >= 2 ? rawLines : [cleanText, 'TYPE', 'MOTION'];
    const slabH = 0.36 + padY * 0.45;
    const stepY = slabH * (1 + gap);
    const uniformW = 1.32 + padX * 0.55;
    const padFracY = Math.min(0.4, 0.08 + padY * 0.22);
    const padFracX = Math.min(0.35, 0.04 + padX * 0.14);
    const capTex = drawTextStripTexture(`brik-cap:${capCol}`, '', fontFamily, weight, '#ffffff', capCol, 1, 64, 64);

    for (let i = 0; i < lines.length; i++) {
      const word = lines[i];
      const slabW = widthMode === 'word'
        ? Math.max(0.75, Math.min(1.85, word.length * 0.2 + 0.25 + padX * 0.45))
        : uniformW;
      const slabD = slabW * depthRatio;
      const y0 = ((lines.length - 1) / 2 - i) * stepY;

      const jOffX = (swashHash(seed + i, 5745665) * 2 - 1) * offsetJitter * uniformW;
      const jOffZ = (swashHash(seed + i, 5745666) * 2 - 1) * offsetJitter * uniformW;
      const jTilt = (swashHash(seed + i, 5745667) * 2 - 1) * tiltJitter;
      const jRot = (swashHash(seed + i, 5745669) * 2 - 1) * rotJitter;

      const dir = alternate && i % 2 === 1 ? -1 : 1;
      const sTime = t - i * stagger;
      const animAng = motion === 'spin'
        ? (sTime / Math.max(0.2, period)) * TAU * dir
        : swashStepAngle(sTime, period, hold, motion === 'step180' ? 2 : 4) * dir;

      const frontTex = drawTextStripTexture(
        `brik-f:${word}:${fontFamily}:${weight}:${frontCol}:${padFracX.toFixed(2)}:${padFracY.toFixed(2)}`,
        word, fontFamily, weight, '#f9eee9', frontCol, 1, 512, 160, { stretchX: true, padFrac: padFracY, padXFrac: padFracX },
      );
      const sideTex = drawTextStripTexture(
        `brik-s:${sideText ? word : ''}:${fontFamily}:${weight}:${sideCol}:${padFracX.toFixed(2)}:${padFracY.toFixed(2)}`,
        sideText ? word : '', fontFamily, weight, '#f9eee9', sideCol, 1, 384, 160, { stretchX: true, padFrac: padFracY, padXFrac: padFracX },
      );
      const fMat = makeSwashMaterial({ map: frontTex, side: THREE.FrontSide, shade: 0.25, depthTintCol, transparent: false, depthWrite: true });
      const sMat = makeSwashMaterial({ map: sideTex, side: THREE.FrontSide, shade: 0.25, depthTintCol, transparent: false, depthWrite: true });
      const cMat = makeSwashMaterial({ map: capTex, side: THREE.FrontSide, shade: 0.22, depthTintCol, transparent: false, depthWrite: true });

      const geo = new THREE.BoxGeometry(slabW, slabH, slabD);
      const mesh = addMesh(geo, [sMat, sMat, cMat, cMat, fMat, fMat]);
      mesh.position.set(jOffX, y0, jOffZ);
      mesh.rotation.set(jTilt, animAng + jRot, 0);
    }
  } else if (presetId === '3d-torus') {
    // True 3D solid orange-red torus donut matching l3d.useless.gif
    const copies = Math.max(1, Math.min(12, rawRepeats || 4));
    const rows = Math.max(1, Math.min(5, Math.round(getNum(params, 'torusRows', 3))));
    const tube = Math.max(0.15, Math.min(0.8, getNum(params, 'torusTube', 0.4))) * 0.92;
    const around = getNum(params, 'torusAround', 0.15);
    const offset = getNum(params, 'torusOffset', 0) / 360;
    const fillOn = params?.torusFill !== false;
    const fillCol = getStr(params, 'torusFillColor', '#e6501b');
    const tex = drawTextStripTexture(
      `torus:${cleanText}:${fontFamily}:${weight}:${fillOn ? fillCol : 'none'}:${copies}:${rows}`,
      cleanText, fontFamily, weight, fillOn ? '#ffffff' : color, fillOn ? fillCol : null, copies, 1024, 512, { rows, padFrac: 0.12 },
    );
    const geo = new THREE.TorusGeometry(0.88, tube, 40, 84);
    const mat = makeSwashMaterial({
      map: tex,
      uvOffset: [phase + t * speed, t * around + offset],
      side: fillOn ? THREE.FrontSide : THREE.DoubleSide,
      backAlpha,
      shade: fillOn ? 0.55 : 0.1,
      depthTint: depthTint * 0.5,
      depthTintCol,
      zNear,
      zFar,
      transparent: !fillOn,
      depthWrite: fillOn,
    });
    addMesh(geo, mat);
  } else if (presetId === '3d-hole') {
    // True 3D exponential curved dark funnel matching l3d.hole.gif
    const rim = getNum(params, 'funnelRim', 0.93);
    const throat = getNum(params, 'funnelThroat', 0.22);
    const bend = Math.max(0.5, getNum(params, 'funnelBend', 5));
    const spin = getNum(params, 'tunnelAlongSpeed', 0);
    const copies = Math.max(1, Math.min(12, Math.round(getNum(params, 'tunnelCopies', 5))));
    const rings = Math.max(4, Math.min(20, rawRepeats || 10));
    const fillOn = params?.funnelFill !== false;
    const fillCol = getStr(params, 'funnelFillColor', '#090909');
    const tex = drawTextStripTexture(
      `hole:${cleanText}:${fontFamily}:${weight}:${color}:${fillOn ? fillCol : 'none'}:${copies}:${rings}`,
      cleanText, fontFamily, weight, color, fillOn ? fillCol : null, copies, 1024, 1024, { rows: Math.min(10, rings), padFrac: 0.1 },
    );
    const geo = buildParametricGrid(72, 48, (u, v) => {
      const q = v * rings;
      const rho = throat + (rim - throat) * Math.exp(-q / Math.max(0.5, bend * 0.45));
      const r = rho * 1.25;
      const th = u * TAU;
      const z = (0.4 - v * 1.8) * 1.35;
      return [r * Math.sin(th), r * Math.cos(th), z];
    });
    const mat = makeSwashMaterial({
      map: tex,
      uvOffset: [t * spin, -(phase + t * speed * 0.55)],
      side: THREE.DoubleSide,
      backAlpha,
      depthTint,
      depthTintCol,
      zNear: -camDist + 0.8,
      zFar: -camDist - 2.4,
      transparent: !fillOn,
      depthWrite: fillOn,
    });
    addMesh(geo, mat);
  } else if (presetId === '3d-poster' || presetId === '3d-belt' || presetId === '3d-tiles' || presetId === '3d-room') {
    // True 3D Cube / N-gon Prism modes matching l3d.cube-poster/belt/tiles/room.gif
    const content = getStr(params, 'cubeContent', presetId === '3d-belt' ? 'belt' : presetId === '3d-tiles' ? 'tiles' : 'line');
    const body = getStr(params, 'cubeBody', presetId === '3d-belt' ? 'solid' : 'checker');
    const frameW = getNum(params, 'cubeFrame', 0.035);
    const shadeAmt = clamp01(getNum(params, 'cubeShade', 0.15));
    const sides = Math.max(3, Math.min(8, Math.round(getNum(params, 'cubeSides', 4))));
    const heightMul = Math.max(0.25, Math.min(4, getNum(params, 'cubeHeight', presetId === '3d-belt' ? 0.55 : 1)));
    const depthMul = sides === 4 ? Math.max(0.1, Math.min(4, getNum(params, 'cubeDepth', 1))) : 1;
    const skew = getNum(params, 'cubeSkew', 0);
    const insideView = params?.cubeInsideView !== undefined ? Boolean(params.cubeInsideView) : presetId === '3d-room';
    const motion = getStr(params, 'cubeMotion', presetId === '3d-poster' ? 'step' : 'spin');
    const period = getNum(params, 'cubePeriod', 1.6);
    const hold = getNum(params, 'cubeHold', 0.45);
    const flow = getNum(params, 'cubeFlow', 0.15);
    const tileRows = Math.max(1, Math.min(8, Math.round(getNum(params, 'cubeRows', 4))));
    const alternate = params?.cubeAlternate !== false;
    const rep = Math.max(1, Math.min(6, rawRepeats || 2));

    const animYaw = motion === 'none'
      ? 0
      : motion === 'spin'
        ? rot
        : swashStepAngle(t, period, hold, motion === 'tumble' ? 6 : sides);

    const cubeGroup = new THREE.Group();
    cubeGroup.rotation.y = animYaw;
    if (motion === 'tumble') cubeGroup.rotation.x = animYaw * 0.5;
    root.add(cubeGroup);

    const isRoom = insideView || presetId === '3d-room';
    const isTiles = content === 'tiles';
    const isBelt = content === 'belt';
    const baseSize = isRoom ? 2.45 : isTiles ? 1.15 : 1.32;
    const boxW = baseSize;
    const boxH = baseSize * Math.min(1.6, isTiles ? Math.max(0.85, heightMul * 1.35) : heightMul);
    const boxD = baseSize * Math.min(1.6, depthMul);

    const multiFacePal = [
      { bg: '#fdfdfd', fg: '#0a0a0a' },
      { bg: '#0a0a0a', fg: '#fdfdfd' },
      { bg: '#fde400', fg: '#0a0a0a' },
      { bg: '#fb4900', fg: '#0a0a0a' },
      { bg: '#3b82f6', fg: '#ffffff' },
      { bg: '#22c55e', fg: '#0a0a0a' },
    ];
    const pal = body === 'faces'
      ? multiFacePal
      : isRoom
        ? [{ bg: '#fb4900', fg: '#090909' }, { bg: '#fb4900', fg: '#090909' }]
        : presetId === '3d-tiles'
          ? [{ bg: '#fde400', fg: '#0a0a0a' }, { bg: '#0a0a0a', fg: '#fde400' }]
          : presetId === '3d-belt'
            ? [{ bg: '#f1f0eb', fg: '#0a0a0a' }, { bg: '#f1f0eb', fg: '#0a0a0a' }]
            : [{ bg: '#fdfdfd', fg: '#0a0a0a' }, { bg: '#0a0a0a', fg: '#fdfdfd' }];

    const borderPx = frameW > 0 ? Math.max(4, Math.round(frameW * 380)) : 0;
    const words = cleanText.split(/\s+/).filter(Boolean);
    const faceLabels = content === 'word'
      ? (words.length > 1 ? words : [cleanText, 'TYPE', 'MOTION'])
      : content === 'whole'
        ? [cleanText]
        : (rawLines.length >= 3 ? rawLines : [cleanText, 'TYPE', 'MOTION']);

    const applySkew = (geo: THREE.BufferGeometry) => {
      if (Math.abs(skew) > 0.001) {
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          pos.setX(i, pos.getX(i) + pos.getY(i) * skew);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      }
      return geo;
    };

    const makeFaceMat = (idx: number, isCap: boolean, rowFilter: 'all' | 'even' | 'odd' = 'all'): THREE.ShaderMaterial => {
      const p = body === 'none'
        ? { bg: null as string | null, fg: color }
        : body === 'solid'
          ? pal[0]
          : pal[idx % pal.length];
      if (isCap && (isBelt || isTiles)) {
        const capTex = drawTextStripTexture(`cube-cap:${p.bg}`, '', fontFamily, weight, p.fg, p.bg, 1, 128, 128);
        return makeSwashMaterial({
          map: capTex,
          side: isRoom ? THREE.BackSide : THREE.FrontSide,
          shade: shadeAmt,
          lightDir: new THREE.Vector3(0.34763, 0.49662, 0.79459),
          shadeBias: 0.6,
          shadeGain: 0.7,
          depthTintCol,
          transparent: body === 'none',
          depthWrite: body !== 'none',
        });
      }
      const label = isTiles || isBelt ? multiText : faceLabels[idx % faceLabels.length];
      const tex = drawTextStripTexture(
        `cube:${presetId}:${content}:${body}:${idx}:${rowFilter}:${label}:${fontFamily}:${weight}:${p.bg}:${p.fg}:${borderPx}:${rep}:${isTiles ? tileRows : 1}`,
        label, fontFamily, weight, p.fg, p.bg, isBelt || isTiles ? rep : 1, 512, 512,
        {
          borderCol: borderPx > 0 ? p.fg : undefined,
          borderPx,
          stretchX: !isBelt && !isTiles,
          rows: isTiles ? tileRows : 1,
          padFrac: isRoom ? 0.1 : 0.08,
          rowFilter,
        },
      );
      const dir = rowFilter === 'odd' ? -1 : 1;
      return makeSwashMaterial({
        map: tex,
        uvOffset: isBelt || isTiles ? [t * flow * dir, 0] : [0, 0],
        side: isRoom ? THREE.BackSide : THREE.FrontSide,
        shade: shadeAmt,
        lightDir: new THREE.Vector3(0.34763, 0.49662, 0.79459),
        shadeBias: 0.6,
        shadeGain: 0.7,
        depthTint: isRoom ? depthTint * 0.45 : 0,
        depthTintCol,
        zNear: -camDist + 1.4,
        zFar: -camDist - 2.6,
        transparent: body === 'none' || rowFilter !== 'all',
        depthWrite: body !== 'none' && rowFilter === 'all',
      });
    };

    const splitAltTiles = isTiles && alternate && Math.abs(flow) > 0.001 && tileRows > 1;

    if (sides === 4) {
      const geo = applySkew(new THREE.BoxGeometry(boxW, boxH, boxD));
      const passes: Array<'all' | 'even' | 'odd'> = splitAltTiles ? ['even', 'odd'] : ['all'];
      for (const rf of passes) {
        const g = rf === 'odd' ? applySkew(new THREE.BoxGeometry(boxW * 1.002, boxH * 1.002, boxD * 1.002)) : geo;
        const mats = [
          makeFaceMat(0, false, rf),
          makeFaceMat(1, false, rf),
          makeFaceMat(2, true, rf === 'odd' ? 'even' : 'all'),
          makeFaceMat(3, true, rf === 'odd' ? 'even' : 'all'),
          makeFaceMat(1, false, rf),
          makeFaceMat(0, false, rf),
        ];
        addMesh(g, mats, cubeGroup);
      }
    } else {
      // Exact regular N-gon prism (sides 3, 5, 6, 7, 8)
      const radius = baseSize * 0.65;
      const apothem = radius * Math.cos(Math.PI / sides);
      const faceW = 2 * radius * Math.sin(Math.PI / sides);
      const passes: Array<'all' | 'even' | 'odd'> = splitAltTiles ? ['even', 'odd'] : ['all'];
      for (let f = 0; f < sides; f++) {
        const ang = (f / sides) * TAU;
        for (const rf of passes) {
          const rOff = rf === 'odd' ? 1.003 : 1;
          const pGeo = applySkew(new THREE.PlaneGeometry(faceW * rOff, boxH));
          const mesh = addMesh(pGeo, makeFaceMat(f, false, rf), cubeGroup);
          mesh.position.set(Math.sin(ang) * apothem * rOff, 0, Math.cos(ang) * apothem * rOff);
          mesh.rotation.y = ang;
        }
      }
      // Top & bottom N-gon caps
      for (const sign of [1, -1]) {
        const capGeo = applySkew(new THREE.CircleGeometry(radius, sides));
        capGeo.rotateX(sign > 0 ? -Math.PI / 2 : Math.PI / 2);
        const capMesh = addMesh(capGeo, makeFaceMat(sign > 0 ? 2 : 3, true), cubeGroup);
        capMesh.position.y = (sign * boxH) / 2;
      }
    }
  } else {
    // True 3D Sheet family: Banner, A Twist, Next Wave, Cloth, Ribbon, Terrace, Tangle
    const form = getStr(params, 'sheetForm', 'sheet');
    const rows = Math.max(1, Math.min(12, Math.round(getNum(params, 'sheetRows', 6))));
    const rep = Math.max(1, Math.min(6, rawRepeats || 2));
    const flow = getNum(params, 'sheetFlow', 0.12);
    const alternate = params?.sheetAlternate !== false;
    const rowGap = clamp01(getNum(params, 'sheetRowGap', 0));
    const rowOffset = getNum(params, 'sheetRowOffset', 0.08);
    const turns = getNum(params, 'sheetTurns', 1.2);
    const rDepth = getNum(params, 'sheetDepth', 1.25);
    const bend = getNum(params, 'sheetBend', 0);
    const twist = getNum(params, 'sheetTwist', 0.25);
    const curl = getNum(params, 'sheetCurl', 0);
    const slope = getNum(params, 'sheetSlope', 0);
    const noiseAmt = getNum(params, 'sheetNoise', 0);
    const wriggle = getNum(params, 'sheetWriggle', 0);
    const amp = getNum(params, 'sheetAmp', 0.22);
    const waveShape = getStr(params, 'sheetWaveShape', 'sine');
    const freqX = getNum(params, 'sheetFreqX', 1.2);
    const freqY = getNum(params, 'sheetFreqY', 0.6);
    const pattern = getStr(params, 'sheetPattern', 'travel');
    const body = getStr(params, 'sheetBody', 'stripes');
    const gradientOn = Boolean(params?.sheetGradient);
    const gridOn = Boolean(params?.sheetGrid);
    const shadeAmt = clamp01(getNum(params, 'sheetShade', 0.35));

    const evalWave = (wVal: number): number => {
      if (waveShape === 'zigzag') return 1 - 4 * Math.abs(((wVal + 0.25) % 1 + 1) % 1 - 0.5);
      if (waveShape === 'steps') return Math.max(-1, Math.min(1, 6 * Math.sin(TAU * wVal)));
      return Math.sin(TAU * wVal);
    };

    const isRibbon = presetId === '3d-ribbon';
    const isTangle = presetId === '3d-tangle';
    const isTerrace = presetId === '3d-terrace';
    const isCloth = presetId === '3d-cloth';
    const isNextWave = presetId === '3d-next-wave';
    const ribbonGradCols = ['#facc15', '#df8c19', '#c95717', '#b91c4c', '#471b8d', '#3b28cc'];

    const stripCount = isTangle ? 4 : isTerrace ? 5 : 1;
    const sheetW = isRibbon ? 2.4 : isTangle ? 1.85 : isNextWave ? 1.55 : 1.22;
    const sheetH = isRibbon ? 0.56 : isTangle ? 0.22 : isTerrace ? 0.3 : 1.78;
    const splitAltRows = stripCount === 1 && !isRibbon && rows > 1 && alternate && Math.abs(flow) > 0.001;

    for (let sIdx = 0; sIdx < stripCount; sIdx++) {
      const stripBg = isTerrace
        ? (sIdx % 3 === 0 ? '#f3f2ed' : sIdx % 3 === 1 ? '#0a0a0a' : '#f54701')
        : isCloth
          ? '#070707'
          : isNextWave
            ? null
            : body === 'none'
              ? null
              : body === 'solid'
                ? '#f4f3ee'
                : '#f4f3ee';
      const stripFg = isTerrace
        ? (sIdx % 3 === 0 ? '#0a0a0a' : '#f3f2ed')
        : isCloth || isNextWave
          ? '#ffffff'
          : '#0a0a0a';

      const yOffset = stripCount > 1 ? ((stripCount - 1) / 2 - sIdx) * (0.34 * (1 + rowGap * 0.6)) : 0;
      const stripPhase = sIdx * (0.37 + rowOffset);

      const buildSheetGeo = (zBias: number) => buildParametricGrid(72, stripCount > 1 || isRibbon ? 8 : 44, (u, v) => {
        const su = u - 0.5;
        const sv = v - 0.5;
        const rowWaveOff = v * rows * rowOffset;
        const phaseT = t * speed + stripPhase + rowWaveOff;

        let uAng = bend * Math.PI * su + curl * TAU * u * u;
        if (form === 'ribbon') uAng += rDepth * Math.sin(TAU * (turns * u + stripPhase + t * wriggle * 0.25));
        else if (form === 'halfpipe') uAng += -Math.PI * su;
        else if (form === 'column') uAng += TAU * su;
        else if (form === 'helix') uAng += 2 * TAU * su;

        let vAng = 0;
        if (form === 'arch') vAng = Math.PI * sv;
        else if (form === 'floorwall') {
          if (v < 0.38) vAng = -Math.PI / 2;
          else if (v < 0.62) vAng = -Math.PI / 2 * (1 - (v - 0.38) / 0.24);
        }

        let sz = 0;
        if (amp > 0) {
          if (pattern === 'cross') sz = 0.5 * (evalWave(u * freqX + phaseT) + evalWave(v * freqY + phaseT));
          else if (pattern === 'breathe') sz = evalWave(u * freqX + v * freqY) * (0.5 + 0.5 * Math.sin(phaseT * TAU));
          else if (pattern === 'static') sz = evalWave(u * freqX + v * freqY + rowWaveOff);
          else sz = evalWave(u * freqX + phaseT);
          sz *= amp * 0.65;
        }
        if (noiseAmt > 0) {
          sz += swashNoise2D(u * 4 + phaseT, v * 4 + stripPhase) * noiseAmt * 0.65;
        }

        const spinTwist = pattern === 'corkscrew' ? Math.PI * speed * t * 1.4 : 0;
        const sa = twist * Math.PI * sv + spinTwist;

        const x0 = su * sheetW * Math.cos(uAng * 0.22) + sv * slope * sheetW * 0.35;
        const zWave = sz + Math.sin(uAng) * (isRibbon || isTangle ? 0.42 : 0.28) + zBias;
        const y0 = yOffset + sv * sheetH * Math.cos(vAng) + (isTangle ? Math.sin(u * TAU * 1.5 + stripPhase * 3 + t * speed) * 0.28 : 0);
        const zFloor = sv * sheetH * Math.sin(vAng) * 0.72;

        const xTw = x0 * Math.cos(sa) - zWave * Math.sin(sa);
        const zTw = x0 * Math.sin(sa) + zWave * Math.cos(sa) + zFloor;
        return [xTw, y0, zTw];
      });

      const passes: Array<'all' | 'even' | 'odd'> = splitAltRows ? ['even', 'odd'] : ['all'];
      for (const rf of passes) {
        const tex = drawTextStripTexture(
          `sheet:${presetId}:${sIdx}:${rf}:${multiText}:${fontFamily}:${weight}:${stripBg}:${stripFg}:${rows}:${rep}:${gradientOn}:${gridOn}:${rowGap.toFixed(2)}`,
          isRibbon || isTangle ? cleanText : multiText,
          fontFamily, weight, stripFg, stripBg, isRibbon || isTangle ? rep * 2 : rep, 1024, isRibbon || isTangle ? 256 : 1024,
          {
            rows: stripCount > 1 || isRibbon ? 1 : rows,
            altBg: !isTerrace && !isCloth && !isNextWave && body === 'stripes' && !gradientOn ? '#0a0a0a' : undefined,
            altFg: !isTerrace && !isCloth && !isNextWave && body === 'stripes' && !gradientOn ? '#f4f3ee' : undefined,
            grid: gridOn && !isNextWave,
            gradientCols: gradientOn ? ribbonGradCols : undefined,
            padFrac: 0.1,
            rowGap: stripCount > 1 || isRibbon ? 0 : rowGap,
            rowFilter: rf,
          },
        );
        const dir = rf === 'odd' ? -1 : (alternate && sIdx % 2 === 1 ? -1 : 1);
        const geo = buildSheetGeo(rf === 'odd' ? 0.002 : 0);
        const mat = makeSwashMaterial({
          map: tex,
          uvOffset: [t * flow * dir, 0],
          side: THREE.DoubleSide,
          shade: isNextWave ? 0.12 : shadeAmt,
          depthTint: isNextWave ? 0.28 : depthTint * 0.35,
          depthTintCol,
          zNear,
          zFar,
          transparent: stripBg === null || rowGap > 0.01 || rf !== 'all',
          depthWrite: stripBg !== null && rowGap <= 0.01 && rf === 'all',
        });
        addMesh(geo, mat);
      }
    }
  }

  renderer.render(scene, camera);

  // Composite Three.js WebGL output onto the 2D canvas centered at (0, 0)
  ctx.save();
  ctx.drawImage(renderer.domElement, -w / 2, -h / 2, w, h);
  ctx.restore();

  // Dispose only non-pooled per-frame geometries/materials (pooled grids, materials & textures remain cached)
  for (const d of disposables) {
    if (!(d as { __pooled?: boolean }).__pooled) d.dispose();
  }
  return true;
}

/**
 * Render Swash Group 14 (`Deform` — 8 exact ktWarpOne presets) via orthographic
 * subdivided-glyph WebGL mesh deformation so every glyph stroke warps identically
 * to Swash's `kinetic-deform` shader (`flag`, `arc`/`arch`, `taper`, `barrel`, `melt`, `shear`).
 */
export function renderSwashDeformWebGL(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  text: string,
  fontSize: number,
  fontFamily: string,
  weight: number,
  color: string,
  w: number,
  h: number,
  t: number,
  params: Record<string, ParamValue> | undefined,
): boolean {
  const renderer = getWebGLRenderer(w, h);
  if (!renderer) return false;

  const startSec = getNum(params, 'deformStart', 0);
  const windowSec = getNum(params, 'deformWindow', 0);
  const outOfWindow = t < startSec || (windowSec > 0 && t > startSec + windowSec);
  const tLoc = t - startSec;

  const defWaveUnit = presetId === 'deform-arc' || presetId === 'deform-wedge' || presetId === 'deform-arch' || presetId === 'deform-shear' ? 'text' : 'glyph';
  const defWaveMode = presetId === 'deform-wedge' || presetId === 'deform-shear' ? 'both' : 'one';
  const defWaveDepth = presetId === 'deform-drip-row' ? 0.8 : presetId === 'deform-wedge' || presetId === 'deform-shear' ? 1 : 0.5;
  const waveUnit = getStr(params, 'waveUnit', defWaveUnit);
  const waveMode = getStr(params, 'waveMode', defWaveMode);
  const waveDepth = getNum(params, 'waveDepth', defWaveDepth);
  const wavePeriod = Math.max(1e-4, getNum(params, 'wavePeriod', presetId === 'deform-drip-row' ? 3 : 4));
  const waveSpeed = getNum(params, 'waveSpeed', 0.45);
  const wavePhase = getNum(params, 'wavePhase', 0);

  const lines = (text || 'Heading').split('\n');
  const lineH = fontSize * 1.12;

  // Measure every glyph position in Swash Y-up text-block space
  ctx.save();
  ctx.font = `${Math.round(weight)} ${fontSize.toFixed(1)}px ${fontFamily}`;
  interface DeformGlyph {
    ch: string;
    cx: number;
    cy: number; // Y-up
    adv: number;
    glyphIdx: number;
    wordIdx: number;
    lineIdx: number;
  }
  const glyphs: DeformGlyph[] = [];
  let maxLineW = 0;
  let gIdx = 0;
  let wIdx = 0;

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const widths: number[] = [];
    let lw = 0;
    for (let ci = 0; ci < line.length; ci++) {
      const adv = Math.max(fontSize * 0.22, ctx.measureText(line[ci]).width);
      widths.push(adv);
      lw += adv;
    }
    maxLineW = Math.max(maxLineW, lw);
    const cy = ((lines.length - 1) / 2 - li) * lineH;
    let xCur = -lw / 2;
    for (let ci = 0; ci < line.length; ci++) {
      const ch = line[ci];
      const adv = widths[ci];
      if (ch === ' ') {
        wIdx++;
      } else {
        glyphs.push({ ch, cx: xCur + adv / 2, cy, adv, glyphIdx: gIdx++, wordIdx: wIdx, lineIdx: li });
      }
      xCur += adv;
    }
    wIdx++;
  }
  ctx.restore();

  if (glyphs.length === 0) return true;

  const halfW = Math.max(fontSize * 0.5, maxLineW / 2);
  const halfH = Math.max(fontSize * 0.45, (lines.length * lineH) / 2);
  const span = Math.max(1, fontSize * 0.92);

  // Per-unit wave factor BE(params, u)
  const evalWaveFactor = (g: DeformGlyph): number => {
    if (outOfWindow) return 0;
    if (waveDepth <= 0.0001) return 1;
    const u = waveUnit === 'text' ? 0 : waveUnit === 'line' ? g.lineIdx : waveUnit === 'word' ? g.wordIdx : g.glyphIdx;
    const phiW = TAU * (waveSpeed * tLoc + wavePhase);
    const s = Math.sin((TAU * u) / wavePeriod + phiW);
    return waveMode === 'both' ? waveDepth * s : 1 + waveDepth * s;
  };

  // Exact Swash ktWarpOne(px, py) in Y-up coordinates
  const warpPoint = (px: number, py: number, g: DeformGlyph, m: number): [number, number] => {
    if (outOfWindow) return [px, py];
    const nx = halfW > 0 ? px / halfW : 0;
    const ny = halfH > 0 ? py / halfH : 0;

    if (presetId === 'deform-flag') {
      const amp = getNum(params, 'amplitude', 0.2);
      const wl = Math.max(0.1, getNum(params, 'wavelength', 1.2));
      const spd = getNum(params, 'speed', 0.6);
      const ph = getNum(params, 'phase', 0);
      const dy = (2 * halfH * amp) * Math.sin((Math.PI * nx) / wl + TAU * (spd * tLoc + ph));
      return [px, py + dy];
    }

    if (presetId === 'deform-arc' || presetId === 'deform-arch') {
      const arcMode = getStr(params, 'arcMode', presetId === 'deform-arch' ? 'arch' : 'bend');
      const bendDeg = getNum(params, 'bend', 90);
      const theta = ((bendDeg * Math.PI) / 180) * m;
      if (Math.abs(theta) < 0.01 || halfW <= 0) return [px, py];
      const R = (2 * halfW) / theta;
      const phi = (theta * 0.5) * nx;
      if (arcMode === 'arch') {
        return [px, py + R * (Math.cos(phi) - 1)];
      }
      return [(R + py) * Math.sin(phi), -R + (R + py) * Math.cos(phi)];
    }

    if (presetId === 'deform-wedge') {
      const axis = getStr(params, 'taperAxis', 'h');
      const S = getNum(params, 'strength', 0.7) * m;
      const anchor = getStr(params, 'anchor', 'center');
      if (axis === 'v') {
        const a = anchor === 'start' ? -halfW : anchor === 'end' ? halfW : 0;
        const f = Math.max(0.05, 1 + S * ny);
        return [a + (px - a) * f, py];
      }
      const a = anchor === 'start' ? -halfH : anchor === 'end' ? halfH : 0;
      const f = Math.max(0.05, 1 + S * nx);
      return [px, a + (py - a) * f];
    }

    if (presetId === 'deform-barrel' || presetId === 'deform-vertical-barrel') {
      const axis = getStr(params, 'barrelAxis', presetId === 'deform-vertical-barrel' ? 'v' : 'both');
      const S = getNum(params, 'strength', 0.55) * m;
      if (Math.abs(S) < 1e-4) return [px, py];
      const q = Math.min(2, nx * nx + ny * ny);
      const fb = Math.max(0.05, 1 + S * (1 - 0.5 * q));
      return [axis === 'v' ? px : px * fb, axis === 'h' ? py : py * fb];
    }

    if (presetId === 'deform-drip-row') {
      const S = getNum(params, 'strength', 0.6) * m;
      const pointiness = Math.max(0.01, getNum(params, 'pointiness', 3.5));
      const meltMode = getStr(params, 'meltMode', 'glyph');
      const refX = meltMode === 'block' ? 0 : g.cx;
      const refY = meltMode === 'block' ? -halfH : g.cy - span * 0.45;
      const hNorm = (py - refY) / span;
      const k = clamp01(1 - hNorm);
      const mu = Math.pow(k, pointiness);
      const outY = py - S * span * mu;
      const outX = refX + (px - refX) * Math.max(0.05, 1 - S * mu);
      return [outX, outY];
    }

    if (presetId === 'deform-shear') {
      const tanX = Math.tan((getNum(params, 'angleX', 30) * Math.PI) / 180) * m;
      const tanY = Math.tan((getNum(params, 'angleY', 0) * Math.PI) / 180) * m;
      return [px + tanX * py, py + tanY * px];
    }

    return [px, py];
  };

  beginFramePools();
  const camera = sharedDeformCamera;
  camera.left = -w / 2;
  camera.right = w / 2;
  camera.top = h / 2;
  camera.bottom = -h / 2;
  camera.updateProjectionMatrix();
  const scene = sharedDeformScene;
  scene.clear();

  const padBox = fontSize * 0.22;
  for (const g of glyphs) {
    const quadW = Math.max(fontSize * 0.65, g.adv + padBox * 2);
    const quadH = fontSize * 1.45;
    const tex = getCachedTexture(
      `deform-glyph:${g.ch}:${fontFamily}:${Math.round(weight)}:${color}`,
      (gCtx, tw, th) => {
        gCtx.clearRect(0, 0, tw, th);
        const fPx = th * 0.68;
        gCtx.font = `${Math.round(weight)} ${fPx.toFixed(1)}px ${fontFamily}`;
        gCtx.fillStyle = color;
        gCtx.textAlign = 'center';
        gCtx.textBaseline = 'middle';
        gCtx.fillText(g.ch, tw / 2, th / 2);
      },
      192,
      192,
      false,
      false,
    );

    const m = evalWaveFactor(g);
    const geo = buildParametricGrid(10, 14, (u, v) => {
      const lx = (u - 0.5) * quadW;
      const ly = (v - 0.5) * quadH;
      const [wx, wy] = warpPoint(g.cx + lx, g.cy + ly, g, m);
      return [wx, wy, 0];
    });
    const mat = acquireDeformMaterial(tex);
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
  }

  renderer.render(scene, camera);
  ctx.save();
  ctx.drawImage(renderer.domElement, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}
