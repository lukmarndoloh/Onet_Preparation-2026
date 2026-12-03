export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high';

export type WorkspaceView = 'overview' | 'board' | 'table' | 'notes';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  assignee: string;
  dueDate: string;
  subtasks: Subtask[];
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  notes: string;
  createdAt: string;
}

export interface WorkspaceState {
  projects: ProjectItem[];
  tasks: TaskItem[];
  activeProjectId: string;
  activeView: WorkspaceView;
  theme: 'light' | 'dark';
}
