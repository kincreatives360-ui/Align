import { describe, it, expect } from 'vitest';
import { SHADER_CATALOG, SHADER_RECIPES, splitGpuShaderLayers } from './shaderPipeline';
import { GPU_FX_ID } from './shaders/fx.glsl';
import type { ShotLayer } from '../state/types';

describe('shader pipeline catalog & recipes', () => {
  it('registers all 58 shaders and 40 multi-shader recipes', () => {
    expect(SHADER_CATALOG).toHaveLength(58);
    expect(SHADER_RECIPES).toHaveLength(40);
    const shaderIds = new Set(SHADER_CATALOG.map(s => s.id));
    for (const recipe of SHADER_RECIPES) {
      expect(recipe.stack.length).toBeGreaterThan(0);
      for (const step of recipe.stack) {
        expect(shaderIds.has(step.shaderId)).toBe(true);
      }
    }
  });

  it('maps 57 of 58 shaders to native WebGL2 GPU effect passes', () => {
    const gpuSupported = SHADER_CATALOG.filter(s => GPU_FX_ID[s.id] !== undefined);
    expect(gpuSupported).toHaveLength(57);
    expect(GPU_FX_ID['glyph-dither']).toBeUndefined();
  });

  it('routes pure shader/recipe layers 100% to GPU passes with no 2D fallback', () => {
    const layers = [
      {
        id: 'fx-1',
        kind: 'shader',
        visible: true,
        start: 0,
        end: 1,
        opacity: 0.9,
        shader: { id: 'cyberpunk', isRecipe: true, intensity: 0.8, speed: 1, params: {} },
      },
    ] as unknown as ShotLayer[];

    const { gpuPasses, remainingLayers } = splitGpuShaderLayers(layers, 1.0, 6.0);
    expect(gpuPasses).toHaveLength(3); // chromatic + bloom + crt
    expect(remainingLayers).toHaveLength(0);
  });
});
