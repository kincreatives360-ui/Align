import { Brand } from './Brand';
import { ProjectNameField } from './ProjectNameField';
import { SaveStatusText } from './SaveStatusText';
import { UndoRedoButtons } from './UndoRedoButtons';
import { AspectSelect } from './AspectSelect';
import { ThemeToggle } from './ThemeToggle';
import { ExportButton } from './ExportButton';
import { HelpButton } from './HelpButton';
import { FolderIcon } from '../icons/FolderIcon';
import { useModal } from '../../state/modalStore';

export function Header() {
  return (
    <header className="top">
      <Brand />
      <button
        type="button"
        className="ib ghost"
        id="projectTop"
        aria-label="Project and files"
        title="Projects, save, open, recovery"
        onClick={() => useModal.getState().open('project')}
      >
        <FolderIcon size={15} />
        <span>Files</span>
      </button>
      <div className="mid">
        <ProjectNameField />
        <SaveStatusText />
      </div>
      <UndoRedoButtons />
      <AspectSelect />
      <ThemeToggle />
      <ExportButton />
      <HelpButton />
    </header>
  );
}
