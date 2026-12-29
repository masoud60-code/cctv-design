import { createShopTemplate } from '../constants';
import { Project } from '../types';

const STORAGE_KEY = 'didnaghsheh_projects_v1';
const ACTIVE_ID_KEY = 'didnaghsheh_active_project_v1';
const THEME_KEY = 'didnaghsheh_theme_v1';

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createShopTemplate();
      return [sample];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createShopTemplate()];
    }
    return parsed as Project[];
  } catch {
    return [createShopTemplate()];
  }
}

export function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Handle quota exceeded gracefully (e.g. very large uploaded photo)
  }
}

export function loadActiveProjectId(projects: Project[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_ID_KEY);
    if (saved && projects.some((p) => p.meta.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return projects[0].meta.id;
}

export function saveActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_ID_KEY, id);
  } catch {
    // ignore
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const val = localStorage.getItem(THEME_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function exportProjectJson(project: Project): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = project.meta.name.replace(/[^\u0600-\u06FFa-zA-Z0-9-_]+/g, '_');
  a.href = url;
  a.download = `${safeName || 'cctv-plan'}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function parseProjectJsonFile(file: File): Promise<Project | null> {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (parsed && parsed.meta && parsed.data && Array.isArray(parsed.data.walls)) {
      return parsed as Project;
    }
    return null;
  } catch {
    return null;
  }
}
