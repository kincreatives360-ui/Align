import { describe, it, expect } from 'vitest';
import { SHADER_CATALOG, SHADER_RECIPES } from './shaderPipeline';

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
});
