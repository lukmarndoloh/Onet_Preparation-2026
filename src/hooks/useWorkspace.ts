import { useEffect, useState } from 'react';
import { INITIAL_PROJECTS, INITIAL_TASKS } from '../data/initialData';
import {
  ProjectItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceState,
  WorkspaceView,
} from '../types';

const STORAGE_KEY = 'workboard_react_workspace_v1';

const DEFAULT_STATE: WorkspaceState = {
  projects: INITIAL_PROJECTS,
  tasks: INITIAL_TASKS,
  activeProjectId: INITIAL_PROJECTS[0].id,
  activeView: 'overview',
  theme: 'light',
};

function loadInitialState(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      return DEFAULT_STATE;
    }
    const validProjectId = parsed.projects.some((p) => p.id === parsed.activeProjectId)
      ? parsed.activeProjectId!
      : parsed.projects[0].id;
    return {
      projects: parsed.projects,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : INITIAL_TASKS,
      activeProjectId: validProjectId,
      activeView: parsed.activeView ?? 'overview',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useWorkspace() {
  const [state, setState] = useState<WorkspaceState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const activeProject =
    state.projects.find((p) => p.id === state.activeProjectId) ?? state.projects[0];

  const projectTasks = state.tasks.filter((t) => t.projectId === activeProject.id);

  const setActiveProject = (projectId: string) => {
    setState((prev) => ({ ...prev, activeProjectId: projectId }));
  };

  const setActiveView = (view: WorkspaceView) => {
    setState((prev) => ({ ...prev, activeView: view }));
  };

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  };

  const addProject = (name: string, description: string) => {
    const id = `proj-${Date.now().toString(36)}`;
    const today = new Date().toISOString().slice(0, 10);
    const newProject: ProjectItem = {
      id,
      name: name.trim(),
      description: description.trim() || 'โปรเจกต์ใหม่ในพื้นที่ทำงาน React',
      notes: `# ${name.trim()}\n\nบันทึกขอบเขตงาน เป้าหมาย และรายละเอียดทางเทคนิคของโปรเจกต์นี้`,
      createdAt: today,
    };
    setState((prev) => ({
      ...prev,
      projects: [...prev.projects, newProject],
      activeProjectId: id,
      activeView: 'board',
    }));
    return newProject;
  };

  const updateProjectNotes = (projectId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, notes } : p)),
    }));
  };

  const addTask = (input: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: string;
    assignee: string;
    dueDate: string;
    subtasks?: string[];
  }) => {
    const existingNumbers = state.tasks
      .map((t) => parseInt(t.id.replace('WB-', ''), 10))
      .filter((n) => !Number.isNaN(n));
    const nextNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 101;
    const today = new Date().toISOString().slice(0, 10);
    const newTask: TaskItem = {
      id: `WB-${nextNum}`,
      projectId: activeProject.id,
      title: input.title.trim(),
      description: input.description.trim(),
      status: input.status,
      priority: input.priority,
      category: input.category.trim() || 'ทั่วไป',
      assignee: input.assignee.trim() || 'ไม่ระบุผู้รับผิดชอบ',
      dueDate: input.dueDate || today,
      subtasks: (input.subtasks ?? [])
        .filter((s) => s.trim().length > 0)
        .map((s, idx) => ({
          id: `st-${Date.now()}-${idx}`,
          title: s.trim(),
          completed: false,
        })),
      createdAt: today,
    };
    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));
    return newTask;
  };

  const updateTask = (taskId: string, updates: Partial<TaskItem>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t)),
    }));
  };

  const moveTaskStatus = (taskId: string, status: TaskStatus) => {
    updateTask(taskId, { status });
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((s) =>
                s.id === subtaskId ? { ...s, completed: !s.completed } : s
              ),
            }
          : t
      ),
    }));
  };

  const addSubtask = (taskId: string, title: string) => {
    if (!title.trim()) return;
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [
                ...t.subtasks,
                { id: `st-${Date.now()}`, title: title.trim(), completed: false },
              ],
            }
          : t
      ),
    }));
  };

  const deleteTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const resetDemoData = () => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
    }));
  };

  return {
    state,
    activeProject,
    projectTasks,
    setActiveProject,
    setActiveView,
    toggleTheme,
    addProject,
    updateProjectNotes,
    addTask,
    updateTask,
    moveTaskStatus,
    toggleSubtask,
    addSubtask,
    deleteTask,
    resetDemoData,
  };
}
