import { useProject } from '../../state/store';
import { byId } from '../../templates/registry';
import { styleWithDefaults } from '../../templates/select';
import { ResetIcon } from '../icons/ResetIcon';
import { toast } from '../../state/toastStore';

/** Reset look to the active template's default, preserving labels, logo, and text animation. */
export function ResetLookButton() {
  return (
    <button
      className="ib"
      title="Reset look to template default"
      aria-label="Reset look"
      onClick={() => {
        useProject.getState().mutate(s => {
          const nextStyle = styleWithDefaults(byId(s.templateId)?.style);
          nextStyle.labels = s.style.labels;
          nextStyle.logo = s.style.logo;
          nextStyle.anim = s.style.anim;
          return { ...s, style: nextStyle };
        });
        useProject.getState().commit();
        toast('Look reset to the template default');
      }}
    >
      <ResetIcon />
    </button>
  );
}
