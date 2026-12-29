import { useCallback, useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Trash2 } from 'lucide-react';
import { BackgroundModal } from './components/BackgroundModal';
import { FloorPlanCanvas } from './components/FloorPlanCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { ProjectsModal } from './components/ProjectsModal';
import { ReportModal } from './components/ReportModal';
import { ToolRail } from './components/ToolRail';
import { TopBar } from './components/TopBar';
import { createId } from './constants';
import { BackgroundImage, FloorPlanData, Project, ProjectMeta, SelectedItem, ToolType } from './types';
import {
  loadActiveProjectId,
  loadProjects,
  loadTheme,
  saveActiveProjectId,
  saveProjects,
  saveTheme,
} from './utils/storage';

const MAX_HISTORY = 40;

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [activeId, setActiveId] = useState<string>(() => loadActiveProjectId(loadProjects()));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selected, setSelected] = useState<SelectedItem>(null);
  const [view, setView] = useState({ x: 30, y: 20, zoom: 1 });

  const [historyPast, setHistoryPast] = useState<FloorPlanData[]>([]);
  const [historyFuture, setHistoryFuture] = useState<FloorPlanData[]>([]);

  const [showProjects, setShowProjects] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showBackground, setShowBackground] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);

  const activeProject = projects.find((p) => p.meta.id === activeId) || projects[0];

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Persist projects to localStorage
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveProjectId(activeProject.meta.id);
  }, [activeProject.meta.id]);

  // Fit active floorplan neatly inside viewport
  const fitToView = useCallback((projectToFit: Project = activeProject) => {
    const rect = canvasContainerRef.current?.getBoundingClientRect();
    const vw = rect?.width || window.innerWidth - 360;
    const vh = rect?.height || window.innerHeight - 60;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const expand = (x: number, y: number) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    };

    for (const w of projectToFit.data.walls) {
      expand(w.x1, w.y1);
      expand(w.x2, w.y2);
    }
    for (const c of projectToFit.data.cameras) expand(c.x, c.y);
    for (const d of projectToFit.data.devices) expand(d.x, d.y);
    if (projectToFit.data.background) {
      const bg = projectToFit.data.background;
      expand(bg.x, bg.y);
      expand(bg.x + bg.naturalWidth * bg.scale, bg.y + bg.naturalHeight * bg.scale);
    }

    if (!isFinite(minX)) {
      setView({ x: Math.round(vw * 0.1), y: Math.round(vh * 0.1), zoom: 1 });
      return;
    }

    const pad = 70;
    const sceneW = Math.max(200, maxX - minX + pad * 2);
    const sceneH = Math.max(200, maxY - minY + pad * 2);
    const zoom = Math.min(1.4, Math.max(0.35, Math.min(vw / sceneW, vh / sceneH)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setView({
      zoom,
      x: vw / 2 - cx * zoom,
      y: vh / 2 - cy * zoom,
    });
  }, [activeProject]);

  // Fit on initial mount
  useEffect(() => {
    const id = requestAnimationFrame(() => fitToView(activeProject));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateActiveData = useCallback(
    (updater: (prev: FloorPlanData) => FloorPlanData) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.meta.id === activeProject.meta.id
            ? { ...p, meta: { ...p.meta, updatedAt: Date.now() }, data: updater(p.data) }
            : p,
        ),
      );
    },
    [activeProject.meta.id],
  );

  const pushHistory = useCallback(() => {
    setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), activeProject.data]);
    setHistoryFuture([]);
  }, [activeProject.data]);

  const commitData = useCallback(
    (updater: (prev: FloorPlanData) => FloorPlanData) => {
      pushHistory();
      updateActiveData(updater);
    },
    [pushHistory, updateActiveData],
  );

  const updateMeta = useCallback(
    (patch: Partial<ProjectMeta>) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.meta.id === activeProject.meta.id
            ? { ...p, meta: { ...p.meta, ...patch, updatedAt: Date.now() } }
            : p,
        ),
      );
    },
    [activeProject.meta.id],
  );

  const undo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [activeProject.data, ...f.slice(0, MAX_HISTORY - 1)]);
    updateActiveData(() => previous);
    setSelected(null);
  }, [historyPast, activeProject.data, updateActiveData]);

  const redo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), activeProject.data]);
    updateActiveData(() => next);
    setSelected(null);
  }, [historyFuture, activeProject.data, updateActiveData]);

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    commitData((prev) => {
      switch (selected.kind) {
        case 'wall':
          return { ...prev, walls: prev.walls.filter((w) => w.id !== selected.id) };
        case 'opening':
          return { ...prev, openings: prev.openings.filter((o) => o.id !== selected.id) };
        case 'pillar':
          return { ...prev, pillars: prev.pillars.filter((p) => p.id !== selected.id) };
        case 'camera':
          return { ...prev, cameras: prev.cameras.filter((c) => c.id !== selected.id) };
        case 'device':
          return { ...prev, devices: prev.devices.filter((d) => d.id !== selected.id) };
        case 'cable':
          return { ...prev, cables: prev.cables.filter((c) => c.id !== selected.id) };
        case 'note':
          return { ...prev, notes: prev.notes.filter((n) => n.id !== selected.id) };
        default:
          return prev;
      }
    });
    setSelected(null);
  }, [selected, commitData]);

  // Global keyboard shortcuts (Undo, Redo, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, deleteSelected, selected]);

  // Project management handlers
  const handleSelectProject = (id: string) => {
    const found = projects.find((p) => p.meta.id === id);
    if (!found) return;
    setActiveId(id);
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelected(null);
    requestAnimationFrame(() => fitToView(found));
  };

  const handleCreateProject = (proj: Project) => {
    setProjects((prev) => [proj, ...prev]);
    setActiveId(proj.meta.id);
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelected(null);
    requestAnimationFrame(() => fitToView(proj));
  };

  const handleDuplicateProject = (id: string) => {
    const orig = projects.find((p) => p.meta.id === id);
    if (!orig) return;
    const copy: Project = {
      meta: { ...orig.meta, id: createId('proj'), name: `${orig.meta.name} (کپی)`, updatedAt: Date.now() },
      data: JSON.parse(JSON.stringify(orig.data)) as FloorPlanData,
    };
    setProjects((prev) => [copy, ...prev]);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    const nextList = projects.filter((p) => p.meta.id !== id);
    setProjects(nextList);
    if (activeId === id) {
      setActiveId(nextList[0].meta.id);
      setHistoryPast([]);
      setHistoryFuture([]);
      setSelected(null);
      requestAnimationFrame(() => fitToView(nextList[0]));
    }
  };

  const zoomCenter = (factor: number) => {
    const rect = canvasContainerRef.current?.getBoundingClientRect();
    const cx = (rect?.width || 800) / 2;
    const cy = (rect?.height || 600) / 2;
    const nextZoom = Math.min(3.5, Math.max(0.25, view.zoom * factor));
    const ratio = nextZoom / view.zoom;
    setView({
      zoom: nextZoom,
      x: cx - (cx - view.x) * ratio,
      y: cy - (cy - view.y) * ratio,
    });
  };

  const handleBackgroundChange = (bg: BackgroundImage | null) => {
    commitData((prev) => ({ ...prev, background: bg }));
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950">
      <TopBar
        meta={activeProject.meta}
        zoom={view.zoom}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        hasBackground={Boolean(activeProject.data.background)}
        isDark={theme === 'dark'}
        onOpenProjects={() => setShowProjects(true)}
        onOpenBackground={() => setShowBackground(true)}
        onOpenReport={() => setShowReport(true)}
        onUndo={undo}
        onRedo={redo}
        onZoomIn={() => zoomCenter(1.18)}
        onZoomOut={() => zoomCenter(0.84)}
        onFitView={() => fitToView(activeProject)}
        onToggleMeta={(key) => updateMeta({ [key]: !activeProject.meta[key] })}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onToggleMobileInspector={() => setMobileInspectorOpen((o) => !o)}
      />

      <main className={`flex-1 min-h-0 flex flex-col md:flex-row ${showReport ? 'no-print' : ''}`}>
        {/* Right-side tool rail (RTL start) on desktop, bottom bar on mobile */}
        <ToolRail activeTool={activeTool} onSelectTool={setActiveTool} />

        {/* Central drafting board */}
        <div ref={canvasContainerRef} className="flex-1 min-w-0 min-h-0 flex relative order-first md:order-none">
          <FloorPlanCanvas
            meta={activeProject.meta}
            data={activeProject.data}
            activeTool={activeTool}
            selected={selected}
            view={view}
            onViewChange={setView}
            onSelect={(item) => setSelected(item)}
            onCommitData={commitData}
            onLiveData={updateActiveData}
            onPushHistory={pushHistory}
            onSetTool={setActiveTool}
            isDark={theme === 'dark'}
          />
          {selected && (
            <div className="no-print xl:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-slate-900 dark:bg-slate-800 text-white px-2.5 py-1.5 rounded-lg shadow-lg text-xs">
              <button
                onClick={() => setMobileInspectorOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 hover:bg-slate-700 rounded cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                ویرایش
              </button>
              <span className="h-4 w-px bg-slate-700" aria-hidden="true" />
              <button
                onClick={deleteSelected}
                className="flex items-center gap-1 px-2.5 py-1 text-rose-300 hover:bg-slate-700 rounded cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف
              </button>
            </div>
          )}
        </div>

        {/* Left-side inspector panel (desktop) / slide-up sheet (mobile) */}
        <InspectorPanel
          meta={activeProject.meta}
          data={activeProject.data}
          selected={selected}
          onSelect={setSelected}
          onUpdateMeta={updateMeta}
          onCommitData={commitData}
          onDeleteSelected={deleteSelected}
          mobileOpen={mobileInspectorOpen}
          onCloseMobile={() => setMobileInspectorOpen(false)}
        />
      </main>

      {showProjects && (
        <ProjectsModal
          projects={projects}
          activeId={activeProject.meta.id}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onClose={() => setShowProjects(false)}
        />
      )}

      {showReport && (
        <ReportModal
          project={activeProject}
          onUpdateMeta={updateMeta}
          onClose={() => setShowReport(false)}
        />
      )}

      {showBackground && (
        <BackgroundModal
          background={activeProject.data.background}
          onChange={handleBackgroundChange}
          onClose={() => setShowBackground(false)}
        />
      )}
    </div>
  );
}
