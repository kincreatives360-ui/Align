import { ExportVideoSettings } from './ExportVideoSettings';
import { ExportImageSettings } from './ExportImageSettings';
import { ExportSequenceSettings } from './ExportSequenceSettings';

/** Everything about making a file. */
export function ExportPanel() {
  return (
    <>
      <div className="xh">Export</div>
      <ExportVideoSettings />
      <ExportImageSettings />
      <ExportSequenceSettings />
    </>
  );
}
