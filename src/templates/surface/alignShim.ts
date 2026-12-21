import { byId } from '../registry';
import { durationRef } from '../../engine/timing';

export const ALIGN_TEMPLATES: unknown[] = [];

export function getAlignTemplate(id: string) {
  return byId(id);
}

export function alignTemplateDuration(id: string, params: Record<string, unknown> = {}): number {
  const t = byId(id);
  return t ? durationRef(t, params) : 10;
}
