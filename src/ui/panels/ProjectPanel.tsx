import { useProject } from '../../state/store';
import { useModal } from '../../state/modalStore';
import { toast } from '../../state/toastStore';
import { SaveIcon } from '../icons/SaveIcon';
import { Section } from '../controls/Section';
import { Toggle } from '../controls/Toggle';
import { BASE_STYLE } from '../../state/defaults';
import { getAllProjects, putProject, deleteProject, getMedia } from '../../media/store';
import { blobToDataURL } from '../../media/library';
import { getUrl } from '../../media/objectUrls';
import { migrate } from '../../state/migrate';
import { restoreMedia } from '../../media/restore';
import { listRecovery, onRecoveryChange, readRecovery, saveRecovery, type RecoveryEntry } from '../../state/recovery';
import { exportAlignBundle } from '../../state/projectFiles';
import { useState, useEffect } from 'react';

const FILE_ID = 'fileProj';

/**
 * File-level actions: save to disk, open a saved project, start a new one.
 * The hidden `<input type="file">` lives in the app shell.
 */
export function ProjectPanel() {
  const name = useProject(s => s.state.name);
  const keepStyle = useProject(s => s.state.keepStyle);
  const [projects, setProjects] = useState<any[]>([]);
  const [showList, setShowList] = useState(false);
  const [projSearch, setProjSearch] = useState('');
  const [projSort, setProjSort] = useState<'recent' | 'name'>('recent');
  const [recoveries, setRecoveries] = useState<RecoveryEntry[]>(() => listRecovery());

  useEffect(() => {
    loadProjects();
    return onRecoveryChange(() => setRecoveries(listRecovery()));
  }, []);

  async function captureProjectThumb(): Promise<Blob | undefined> {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    if (!canvas) return undefined;
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 160;
    thumbCanvas.height = 120;
    const ctx = thumbCanvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(canvas, 0, 0, 160, 120);
    return new Promise<Blob | undefined>(resolve => {
      thumbCanvas.toBlob(b => resolve(b || undefined), 'image/jpeg', 0.8);
    });
  }

  async function loadProjects() {
    try {
      const list = await getAllProjects();
      const formatted = list
        .filter(p => p.id !== 'current' && !p.id.startsWith('recovery:'))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(p => ({
          ...p,
          thumbUrl: p.thumbnail ? URL.createObjectURL(p.thumbnail) : undefined,
        }));
      setProjects(formatted);
    } catch {
      /* ignore */
    }
  }

  const saveToBrowser = async () => {
    const state = useProject.getState().state;
    const id = `proj-${Date.now().toString(36)}`;
    const thumb = await captureProjectThumb();
    await putProject({
      id,
      name: state.name || 'Untitled project',
      data: JSON.stringify(state),
      thumbnail: thumb,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await loadProjects();
    toast('Saved to browser projects');
  };

  const save = async () => {
    const state = useProject.getState().state;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(state.name || 'project').replace(/[^\w-]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Project saved to file');
  };

  const saveAs = async () => {
    const newName = prompt('Save as:', name);
    if (!newName || newName === name) return;
    const state = useProject.getState().state;
    const newState = { ...state, name: newName };
    useProject.getState().replace(newState);
    await save();
    toast(`Saved as ${newName}`);
  };

  const open = () => document.getElementById(FILE_ID)?.click();

  const startNew = () =>
    useModal.getState().askConfirm({
      title: 'Start a new project?',
      body: 'Your current work is replaced. Save it first if you want to keep it.',
      confirmLabel: 'New project',
      onConfirm: () => {
        useProject.getState().reset();
        toast('New project');
      },
    });

  const openProjectFromList = async (projectData: string) => {
    try {
      const parsed = JSON.parse(projectData);
      const state = migrate(parsed);
      useProject.getState().replace(state);
      toast(`Opened ${state.name}`);
    } catch {
      toast('Could not open project');
    }
  };

  const renameProject = async (project: any) => {
    const newName = prompt('Rename project:', project.name);
    if (!newName || newName === project.name) return;
    project.name = newName;
    project.updatedAt = Date.now();
    project.data = JSON.stringify({ ...JSON.parse(project.data), name: newName });
    await putProject(project);
    await loadProjects();
    toast('Renamed');
  };

  const duplicateProject = async (project: any) => {
    const newProject = { ...project, id: `proj-${Date.now()}`, name: `${project.name} copy`, updatedAt: Date.now() };
    await putProject(newProject);
    await loadProjects();
    toast('Duplicated');
  };

  const deleteProjectItem = async (project: any) => {
    if (!confirm(`Delete "${project.name}"?`)) return;
    await deleteProject(project.id);
    await loadProjects();
    toast('Deleted');
  };

  const exportProjectWithMedia = async () => {
    const state = useProject.getState().state;
    const vids = state.media.images.filter(m => m.kind === 'video' && !m.libraryPath).length;
    if (vids > 0) {
      const ok = confirm(`Videos aren't included in project files (they would make the file huge). Your ${vids > 1 ? vids + ' videos' : 'video'} will be left out. Save without videos?`);
      if (!ok) return;
    }
    try {
      const inlined = await Promise.all(state.media.images.map(async m => {
        if (m.libraryPath) return m;
        if (m.kind === 'video') return { id: m.id, kind: 'video', name: m.name, duration: m.duration, width: m.width, height: m.height };
        const stored = await getMedia(m.id).catch(() => null);
        let blob = stored?.blob;
        if (!blob) {
          const url = getUrl(m.id);
          if (url) blob = await fetch(url).then(r => r.blob()).catch(() => undefined);
        }
        if (blob) {
          const src = await blobToDataURL(blob);
          return { ...m, src };
        }
        return m;
      }));

      const exportState = { ...state, media: { ...state.media, images: inlined } };
      const blob = new Blob([JSON.stringify(exportState, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(state.name || 'project').replace(/[^\w-]+/g, '-')}.aligncanvas.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Project file saved with media');
    } catch {
      toast('Could not save project file');
    }
  };

  const exportBundleZip = async () => {
    try {
      const state = useProject.getState().state;
      const blob = await exportAlignBundle(state);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(state.name || 'project').replace(/[^\w-]+/g, '-')}.align.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Saved .align.zip bundle with all media');
    } catch {
      toast('Could not create .align.zip bundle');
    }
  };

  return (
    <>
      <Section id="p-file" title="Project" flat>
        <div className="row">
          <label>Name</label>
          <div className="ctl">
            <input
              className="txt"
              aria-label="Project name"
              value={name}
              onChange={e => useProject.getState().set('name', e.target.value)}
              onBlur={() => useProject.getState().commit()}
            />
          </div>
        </div>

        <button type="button" className="btn-primary panel-full-center" onClick={saveToBrowser}>
          <SaveIcon /> Save project
        </button>
        <button type="button" className="ib panel-full" onClick={save}>
          Save project file
        </button>
        <button type="button" className="ib panel-full" onClick={saveAs}>
          Save as copy…
        </button>
        <button type="button" className="ib panel-full" onClick={exportBundleZip}>
          Export .align.zip bundle…
        </button>
        <button type="button" className="ib panel-full" onClick={exportProjectWithMedia}>
          Export JSON with images…
        </button>
        <button type="button" className="ib panel-full" onClick={open}>
          Open project file…
        </button>
        <button type="button" className="ib ghost panel-full" onClick={startNew}>
          New project
        </button>
      </Section>

      <Section id="p-saved" title="Saved Projects" flat>
        <button
          type="button"
          className="ib panel-full-start"
          onClick={() => setShowList(!showList)}
        >
          {showList ? 'Hide' : 'Show'} saved projects ({projects.length})
        </button>

        {showList && projects.length > 0 && (
          <>
            <div className="proj-toolbar">
              <input
                className="txt proj-search"
                type="search"
                placeholder="Search projects…"
                aria-label="Search saved projects"
                value={projSearch}
                onChange={e => setProjSearch(e.target.value)}
              />
              <button
                type="button"
                className="ib ghost sm"
                onClick={() => setProjSort(s => (s === 'recent' ? 'name' : 'recent'))}
                title="Toggle sort order"
              >
                {projSort === 'recent' ? 'Recent' : 'Name'}
              </button>
            </div>
            <div className="proj-list">
              {projects
                .filter(p => !projSearch.trim() || String(p.name).toLowerCase().includes(projSearch.trim().toLowerCase()))
                .sort((a, b) =>
                  projSort === 'name'
                    ? String(a.name).localeCompare(String(b.name))
                    : b.updatedAt - a.updatedAt,
                )
                .map(p => (
                  <div key={p.id} className="proj-card">
                    {p.thumbUrl && (
                      <img
                        src={p.thumbUrl}
                        alt={p.name}
                        className="proj-thumb"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                    <div className="proj-meta">
                      <div className="proj-name">{p.name}</div>
                      <div className="hint proj-sub">
                        {new Date(p.updatedAt).toLocaleString()} · {p.data ? Math.round(p.data.length / 1024) : 0} KB
                      </div>
                    </div>
                    <button type="button" className="ib ghost sm" onClick={() => openProjectFromList(p.data)}>Open</button>
                    <button type="button" className="ib ghost sm" onClick={() => renameProject(p)}>Rename</button>
                    <button type="button" className="ib ghost sm" onClick={() => duplicateProject(p)}>Duplicate</button>
                    <button type="button" className="ib ghost sm proj-del" onClick={() => deleteProjectItem(p)}>Delete</button>
                  </div>
                ))}
            </div>
          </>
        )}

        {showList && projects.length === 0 && (
          <p className="hint proj-empty">No saved projects yet</p>
        )}
      </Section>

      <Section id="p-recovery" title="Recovery Snapshots" subtitle="Auto-saved checkpoints" flat>
        <button
          type="button"
          className="ib panel-full"
          onClick={async () => {
            await saveRecovery(useProject.getState().state, true);
            toast('Recovery checkpoint saved');
          }}
        >
          + Save checkpoint
        </button>
        {recoveries.length === 0 ? (
          <p className="hint proj-empty">No recovery checkpoints yet</p>
        ) : (
          <div className="rec-list">
            {recoveries.map(entry => (
              <div key={entry.id} className="rec-item">
                <div className="rec-meta">
                  <div className="rec-name">{entry.name}</div>
                  <div className="hint">
                    {new Date(entry.createdAt).toLocaleTimeString()} · {entry.shots} shot{entry.shots === 1 ? '' : 's'}
                  </div>
                </div>
                <button
                  type="button"
                  className="ib ghost sm"
                  onClick={async () => {
                    try {
                      const raw = await readRecovery(entry);
                      const next = migrate(raw);
                      const { kept } = await restoreMedia(next);
                      useProject.getState().replace({ ...next, media: { ...next.media, images: kept } });
                      toast(`Restored checkpoint "${entry.name}"`);
                    } catch {
                      toast('Could not restore checkpoint', 'error');
                    }
                  }}
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section id="p-options" title="Options" flat>
        <Toggle
          def={{
            type: 'toggle',
            path: 'keepStyle',
            label: 'Keep my look',
            def: false,
          }}
          value={keepStyle}
          onChange={next => useProject.getState().set('keepStyle', next)}
          onCommit={() => useProject.getState().commit()}
        />
        <p className="hint">
          When on, switching templates keeps your colours and effects instead of
          taking the template's own look.
        </p>
      </Section>

      <Section id="p-look" title="Appearance" flat>
        <button
          type="button"
          className="ib panel-full"
          onClick={() => {
            useProject.getState().mutate(s => ({ ...s, style: structuredClone(BASE_STYLE) }));
            useProject.getState().commit();
            toast('Look reset');
          }}
        >
          Reset the whole look
        </button>
      </Section>
    </>
  );
}
