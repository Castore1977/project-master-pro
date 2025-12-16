import { Task, Resource, Assignment } from './types';

// Date Helpers
export const formatDate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export const parseDate = (dateStr: string): Date => {
  return new Date(dateStr);
};

export const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

export const getDaysDiff = (start: Date, end: Date): number => {
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / oneDay);
};

export const isOverdue = (task: Task): boolean => {
  if (task.progress >= 100) return false;
  const end = new Date(task.endDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return end < today;
};

export const calculateTaskCost = (task: Task, resources: Resource[]): number => {
  if (task.isMilestone) return 0;
  
  const start = new Date(task.startDate);
  const end = new Date(task.endDate);
  // Simple calculation: Working days (approx) * 8 hours
  const days = Math.max(1, getDaysDiff(start, end) + 1); // Inclusive
  const hours = days * 8;

  let totalCost = 0;

  task.assignments.forEach(assign => {
    const resource = resources.find(r => r.id === assign.resourceId);
    if (resource) {
      const allocation = assign.allocationPercent / 100;
      totalCost += (resource.hourlyRate * hours * allocation);
    }
  });

  return totalCost;
};

export const generateId = (): string => {
  return Math.random().toString(36).substr(2, 9);
};

export const getRandomColor = (): string => {
  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#6366f1'];
  return colors[Math.floor(Math.random() * colors.length)];
};
