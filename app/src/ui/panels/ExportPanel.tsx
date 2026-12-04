import { ExportKindRow } from './ExportKindRow';
import { ExportVideoSettings } from './ExportVideoSettings';
import { ExportImageSettings } from './ExportImageSettings';
import { ExportGifSettings } from './ExportGifSettings';
import { ExportSequenceSettings } from './ExportSequenceSettings';
import { ExportSummary } from './ExportSummary';
import { ExportRunButton } from './ExportRunButton';

/** Everything about making a file. */
export function ExportPanel() {
  return (
    <>
      <div className="xh">Export</div>
      <ExportKindRow />

      <ExportVideoSettings />
      <ExportGifSettings />
      <ExportImageSettings />
      <ExportSequenceSettings />

      <ExportSummary />
      <ExportRunButton />
    </>
  );
}
