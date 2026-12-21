import { TitleSection } from './TitleSection';
import { LabelsSection } from './LabelsSection';
import { LogoSection } from './LogoSection';
import { AnimSection } from './AnimSection';
import { BrandSection } from './BrandSection';
import { OverlaysSection } from './OverlaysSection';

/** Everything drawn on top of the frame: title, corner labels, logo. */
export function TextPanel() {
  return (
    <>
      <TitleSection />
      <OverlaysSection />
      <LabelsSection />
      <LogoSection />
      <AnimSection />
      <BrandSection />
    </>
  );
}
