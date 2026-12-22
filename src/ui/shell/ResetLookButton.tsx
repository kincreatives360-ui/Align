import { useProject } from '../../state/store';
import { useUi } from '../../state/uiStore';
import { useClock } from '../../state/clockStore';
import { DEFAULT_ANIMATION, DEFAULT_COMPOSITION } from '../../state/defaults';
import { getActiveShotIndex } from '../../state/shots';
import { byId } from '../../templates/registry';
import { styleWithDefaults } from '../../templates/select';
import { ResetIcon } from '../icons/ResetIcon';
import { toast } from '../../state/toastStore';

/** Reset the active shot's look, template params, camera, keyframes, and selection to defaults. */
export function ResetLookButton() {
  return (
    <button
      type="button"
      className="ib"
      title="Reset canvas to template default"
      aria-label="Reset look"
      onClick={() => {
        useProject.getState().mutate(s => {
          const tpl = byId(s.templateId);
          const nextStyle = styleWithDefaults(tpl?.style);
          const nextAnim = { ...DEFAULT_ANIMATION };
          const nextComp = structuredClone(DEFAULT_COMPOSITION);
          const nextMedia = { ...s.media, pins: undefined };
          const activeIdx = getActiveShotIndex(s);
          return {
            ...s,
            keepStyle: false,
            frame: { ...s.frame, aspect: tpl?.frame ?? s.frame.aspect },
            params: {},
            style: nextStyle,
            animation: nextAnim,
            composition: nextComp,
            media: nextMedia,
            shots: s.shots.map((sh, i) =>
              i === activeIdx
                ? {
                    ...sh,
                    params: {},
                    style: nextStyle,
                    animation: nextAnim,
                    composition: nextComp,
                    media: nextMedia,
                    keyframes: undefined,
                    easingCurve: undefined,
                  }
                : sh,
            ),
          };
        });
        useUi.getState().setCanvasSelection(null);
        useClock.getState().seek(0);
        useProject.getState().commit();
        toast('Canvas reset to template default');
      }}
    >
      <ResetIcon />
    </button>
  );
}
