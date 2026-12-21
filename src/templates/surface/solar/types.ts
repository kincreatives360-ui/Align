export interface UniLayerSpec {
  id: string;
  slot: number;
  kind: 'text' | 'image' | 'pill' | 'shape' | 'logo';
  pos?: { x: number; y: number } | null;
  front?: boolean | null;
  scale?: number;
  zs?: number;
  baked?: number;
  o?: Record<string, unknown>;
}

export interface UniProjOut {
  id: string;
  x: number;
  y: number;
  k: number;
  s: number;
  op: number;
  over: number;
  z: number;
  wx?: number;
  wy?: number;
  ex?: [number, number, number];
  ey?: [number, number, number];
  cam?: { cd: number; th: number; asp: number };
}
