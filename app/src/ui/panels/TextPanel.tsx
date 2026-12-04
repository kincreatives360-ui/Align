import { TitleSection } from './TitleSection';
import { LabelsSection } from './LabelsSection';
import { LogoSection } from './LogoSection';
import { AnimSection } from './AnimSection';
import { BrandSection } from './BrandSection';

/** Everything drawn on top of the frame: title, corner labels, logo. */
export function TextPanel() {
  return (
    <>
      <TitleSection />
      <LabelsSection />
      <LogoSection />
      <AnimSection />
      <BrandSection />
    </>
  );
}
