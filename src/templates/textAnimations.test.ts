import { describe, expect, it } from 'vitest';
import { TEXT_ANIMATIONS } from './textAnimations';
import { TEMPLATES } from './registry';
import { defaults } from './params';
import { newProject } from '../state/defaults';
import { applyTemplate } from './select';
import { buildFrame } from '../engine/buildFrame';

describe('reference text animation catalogue', () => {
  it('contains all nineteen named variations with stable unique ids', () => {
    expect(TEXT_ANIMATIONS).toHaveLength(19);
    expect(new Set(TEXT_ANIMATIONS.map(effect => effect.id)).size).toBe(19);
    expect(TEXT_ANIMATIONS.map(effect => effect.name)).toEqual([
      'Cursor Scramble', 'Proofread', 'Telegram', 'Loupe', 'Overtype',
      'Autocomplete', 'Multi-cursor', 'Swipe', 'T9', 'Find All',
      'Collaborators', 'Live Captions', 'Voice Note', 'Speed Reader',
      'Screen Reader', 'Filament', 'Photocopy', 'Photon', 'Caustics',
    ]);
  });

  it('provides a separate cloth slide template with editable fabric controls', () => {
    const cloth = TEMPLATES.find(template => template.id === 'cloth-carousel');
    expect(cloth).toBeDefined();
    expect(cloth?.cat).toBe('carousel');
    expect(defaults(cloth!).cloth).toBe(0.7);
    expect(defaults(cloth!).weave).toBe(0.65);
    const state = applyTemplate(newProject(), cloth!);
    const flat = buildFrame(state, 0, 640, 360);
    state.params = { ...state.params, cloth: 1.2, weave: 1 };
    const detailed = buildFrame(state, 0, 640, 360);
    expect(detailed.cards[0].cloth).toBe(1.2);
    expect(detailed.cards[0].weave).toBe(1);
    expect(detailed.cards[0].cloth).not.toBe(flat.cards[0].cloth);
  });
});
