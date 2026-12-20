import { describe, expect, it } from 'vitest';
import { migrate } from './migrate';
import { SCHEMA_VERSION } from './types';

describe('project migration', () => {
  it('replaces removed template IDs with the reference starter template', () => {
    const project = migrate({ v: 3, templateId: 'removed-template' });

    expect(project.v).toBe(SCHEMA_VERSION);
    expect(project.templateId).toBe('flare-duo');
    expect(project.shots).toHaveLength(1);
    expect(project.shots[0].templateId).toBe('flare-duo');
  });

  it('wraps legacy v3 single-shot projects into shots[] and preserves v4 multishot projects', () => {
    const upgraded = migrate({
      v: 3,
      name: 'Legacy',
      templateId: 'flare-duo',
      params: { count: 7 },
    });

    expect(upgraded.shots).toHaveLength(1);
    expect(upgraded.activeShotId).toBe(upgraded.shots[0].id);
    expect(upgraded.shots[0].params).toEqual({ count: 7 });

    const multi = migrate({
      v: 4,
      activeShotId: 's2',
      shots: [
        { id: 's1', name: 'Intro', templateId: 'flare-duo' },
        { id: 's2', name: 'Outro', templateId: 'flare-duo', transitionIn: { kind: 'crossfade', duration: 0.8, easing: 'power2.inOut' } },
      ],
    });

    expect(multi.shots).toHaveLength(2);
    expect(multi.activeShotId).toBe('s2');
    expect(multi.shots[1].transitionIn.kind).toBe('crossfade');
    expect(multi.shots[1].transitionIn.duration).toBe(0.8);
  });
});
