export enum ViewMode {
  GANTT = 'GANTT',
  DASHBOARD = 'DASHBOARD',
  RESOURCES = 'RESOURCES',
  TASKS = 'TASKS'
}

export interface Project {
  id: string;
  name: string;
  color: string;
  isArchived: boolean;
  budgetManual: number; // User input budget
  description?: string;
}

export interface Resource {
  id: string;
  name: string;
  role: string;
  provenance: string; // Location/Department
  hourlyRate: number;
}

export interface Dependency {
  predecessorId: string; // Task ID
  type: 'FS' | 'FF'; // Finish-to-Start or Finish-to-Finish
  strict: boolean; // If true, forces start date update
}

export interface Assignment {
  resourceId: string;
  allocationPercent: number; // 0-100
}

export interface SubMilestone {
  id: string;
  name: string;
  date: string; // ISO Date string
}

export interface Task {
  id: string;
  projectId: string;
  name: string;
  startDate: string; // ISO Date string
  endDate: string; // ISO Date string
  progress: number; // 0-100
  isMilestone: boolean;
  dependencies: Dependency[];
  assignments: Assignment[];
  subMilestones: SubMilestone[]; // Milestones integrated within the task
}

// Calculated fields for display
export interface EnrichedTask extends Task {
  projectColor: string;
  projectName: string;
  cost: number;
  status: 'active' | 'completed' | 'overdue';
}