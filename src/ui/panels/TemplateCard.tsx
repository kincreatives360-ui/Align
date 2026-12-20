import { useEffect, useRef, useState } from 'react';
import { useProject } from '../../state/store';
import { applyTemplate } from '../../templates/select';
import type { Template } from '../../templates/types';
import { thumbnailManager } from '../../render/thumbnailManager';

interface Props {
  template: Template;
}

/**
 * One template tile. The thumbnail is a canvas live-rendered from the real engine,
 * animated on hover, with a skeleton shimmer while drawing.
 */
export function TemplateCard({ template }: Props) {
  const active = useProject(s => s.state.templateId) === template.id;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return thumbnailManager.register(template.id, canvas, () => setLoaded(true));
  }, [template.id]);

  const apply = () => {
    useProject.getState().mutate(s => applyTemplate(s, template));
    useProject.getState().commit();
  };

  const onMouseEnter = () => {
    thumbnailManager.hover(template.id);
  };

  const onMouseLeave = () => {
    thumbnailManager.unhover(template.id);
  };

  return (
    <button
      type="button"
      className={`tpl${active ? ' on' : ''}`}
      title={template.desc || template.name}
      aria-pressed={active}
      onClick={apply}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <span className="th">
        <canvas ref={canvasRef} width={320} height={256} />
        {!loaded && <span className="sk" />}
        {template.pro ? (
          <span className="badge">Pro</span>
        ) : (
          template.isNew && <span className="badge">New</span>
        )}
      </span>
      <span className="nm">{template.name}</span>
    </button>
  );
}
