import { ExportVideoSettings } from './ExportVideoSettings';
import { ExportImageSettings } from './ExportImageSettings';
import { ExportSequenceSettings } from './ExportSequenceSettings';
import { ExportBatchSection } from './ExportBatchSection';

/** Everything about making a file. */
export function ExportPanel() {
  return (
    <>
      <div className="xh">Export</div>
      <ExportVideoSettings />
      <ExportImageSettings />
      <ExportSequenceSettings />
      <ExportBatchSection />
    </>
  );
}
