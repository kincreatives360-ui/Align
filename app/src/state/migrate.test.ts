import { describe, expect, it } from 'vitest';
import { migrate } from './migrate';

describe('project migration', () => {
  it('replaces removed template IDs with the reference starter template', () => {
    const project = migrate({ v: 3, templateId: 'removed-template' });

    expect(project.templateId).toBe('flare-duo');
  });
});
