import { Toolbar } from './Toolbar';
import { Viewport } from './Viewport';
import { Timeline } from './Timeline';
import { SurpriseButton } from './SurpriseButton';
import { Rail } from './Rail';
import { RightRail } from './RightRail';

/** The centre column: floating toolbar, floating rail buttons, canvas area, floating timeline. */
export function Stage() {
  return (
    <main className="stage">
      <div className="stage-canvas-area">
        <Toolbar />
        <Rail />
        <Viewport />
        <RightRail />
        <SurpriseButton />
      </div>
      <Timeline />
    </main>
  );
}
