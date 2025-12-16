import { useState, useMemo, useEffect } from 'react';
import { Project, Task, Resource, EnrichedTask } from './types';
import { calculateTaskCost, formatDate, addDays, getDaysDiff, parseDate, isOverdue } from './utils';
import { db } from './firebase';
import { User } from 'firebase/auth';
import { 
  collection, query, where, onSnapshot, 
  addDoc, updateDoc, deleteDoc, doc, 
  serverTimestamp 
} from 'firebase/firestore';

export const useProjectStore = (user: User | null) => {
  // --- State ---
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);

  // --- Real-time Listeners ---
  useEffect(() => {
    if (!user) {
      setProjects([]);
      setTasks([]);
      setResources([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    // 1. Listen to Projects
    const qProjects = query(collection(db, 'projects'), where('userId', '==', user.uid));
    const unsubProjects = onSnapshot(qProjects, (snapshot) => {
      const projs: Project[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
      setProjects(projs);
    });

    // 2. Listen to Tasks
    const qTasks = query(collection(db, 'tasks'), where('userId', '==', user.uid));
    const unsubTasks = onSnapshot(qTasks, (snapshot) => {
      const tsks: Task[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
      setTasks(tsks);
    });

    // 3. Listen to Resources
    const qResources = query(collection(db, 'resources'), where('userId', '==', user.uid));
    const unsubResources = onSnapshot(qResources, (snapshot) => {
      const ress: Resource[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resource));
      setResources(ress);
      setLoading(false);
    });

    return () => {
      unsubProjects();
      unsubTasks();
      unsubResources();
    };
  }, [user]);

  // --- Getters ---
  const activeProjects = useMemo(() => projects.filter(p => !p.isArchived), [projects]);
  const archivedProjects = useMemo(() => projects.filter(p => p.isArchived), [projects]);

  const provenances = useMemo(() => {
    const provs = new Set(resources.map(r => r.provenance));
    return Array.from(provs).sort();
  }, [resources]);

  const enrichedTasks = useMemo((): EnrichedTask[] => {
    return tasks.map(task => {
      const project = projects.find(p => p.id === task.projectId);
      const cost = calculateTaskCost(task, resources);
      
      let status: 'active' | 'completed' | 'overdue' = 'active';
      if (task.progress >= 100) status = 'completed';
      else if (isOverdue(task)) status = 'overdue';

      return {
        ...task,
        projectColor: project?.color || '#ccc',
        projectName: project?.name || 'Sconosciuto',
        cost,
        status,
        subMilestones: task.subMilestones || []
      };
    });
  }, [tasks, projects, resources]);

  // --- Actions (Async Wrappers for Firestore) ---

  const addProject = async (p: Omit<Project, 'id'>) => {
    if(!user) return;
    await addDoc(collection(db, 'projects'), { ...p, userId: user.uid, createdAt: serverTimestamp() });
  };

  const updateProject = async (id: string, updates: Partial<Project>) => {
    await updateDoc(doc(db, 'projects', id), updates);
  };

  const deleteProject = async (id: string) => {
    // Delete project
    await deleteDoc(doc(db, 'projects', id));
    // Ideally, perform a batch delete for tasks, but for simplicity here we let them be or delete individually
    // A cloud function would be better for cascade deletion
    const tasksToDelete = tasks.filter(t => t.projectId === id);
    tasksToDelete.forEach(t => deleteDoc(doc(db, 'tasks', t.id)));
  };

  const toggleArchiveProject = async (id: string) => {
    const project = projects.find(p => p.id === id);
    if (project) {
      await updateDoc(doc(db, 'projects', id), { isArchived: !project.isArchived });
    }
  };

  const addResource = async (r: Omit<Resource, 'id'>) => {
    if(!user) return;
    await addDoc(collection(db, 'resources'), { ...r, userId: user.uid });
  };

  const updateResource = async (id: string, updates: Partial<Resource>) => {
    await updateDoc(doc(db, 'resources', id), updates);
  };

  const deleteResource = async (id: string) => {
    await deleteDoc(doc(db, 'resources', id));
    // Remove assignments (In a real app, use Batch Writes)
    tasks.forEach(t => {
       if (t.assignments.some(a => a.resourceId === id)) {
         const newAssignments = t.assignments.filter(a => a.resourceId !== id);
         updateDoc(doc(db, 'tasks', t.id), { assignments: newAssignments });
       }
    });
  };

  // --- Task Logic with dependency resolution ---
  // Note: We keep the resolution logic client-side before sending update to DB
  
  const resolveDependencies = (currentTasks: Task[], changedTaskId?: string): Task[] => {
    let updatedTasks = [...currentTasks];
    let changesMade = true;
    let iterations = 0;

    while (changesMade && iterations < 10) {
      changesMade = false;
      iterations++;
      
      updatedTasks = updatedTasks.map(task => {
        let newStart = parseDate(task.startDate);
        let newEnd = parseDate(task.endDate);
        const duration = getDaysDiff(newStart, newEnd);
        let modified = false;

        task.dependencies.forEach(dep => {
          const pred = updatedTasks.find(t => t.id === dep.predecessorId);
          if (!pred) return;

          const predEnd = parseDate(pred.endDate);

          if (dep.strict) {
             const minStart = addDays(predEnd, 1);
             if (newStart < minStart) {
               newStart = minStart;
               newEnd = addDays(newStart, duration);
               modified = true;
               changesMade = true;
             }
          }
        });

        if (modified) {
          return {
            ...task,
            startDate: formatDate(newStart),
            endDate: formatDate(newEnd)
          };
        }
        return task;
      });
    }
    return updatedTasks;
  };

  const addTask = async (t: Omit<Task, 'id'>) => {
    if(!user) return;
    // 1. Add locally-ish to calculate dependencies? No, just add.
    // Resolution happens on update usually. For create, use provided dates.
    const newTaskData = { ...t, userId: user.uid };
    
    // Check dependencies against EXISTING tasks
    // (Simplification: We don't resolve dependencies on Insert for the *whole* graph immediately, 
    // only the new task relative to existing ones, but `resolveDependencies` works on arrays)
    
    // To do it right: Add to DB, then if dependencies exist, the effect will trigger? 
    // Better: Calculate valid start date before inserting.
    
    let validStart = parseDate(t.startDate);
    t.dependencies.forEach(dep => {
        const pred = tasks.find(pt => pt.id === dep.predecessorId);
        if(pred && dep.strict) {
             const predEnd = parseDate(pred.endDate);
             if (validStart <= predEnd) {
                 validStart = addDays(predEnd, 1);
             }
        }
    });
    const duration = getDaysDiff(parseDate(t.startDate), parseDate(t.endDate));
    newTaskData.startDate = formatDate(validStart);
    newTaskData.endDate = formatDate(addDays(validStart, duration));

    await addDoc(collection(db, 'tasks'), newTaskData);
  };

  const updateTask = async (id: string, updates: Partial<Task>) => {
    // 1. Apply update to the specific task
    await updateDoc(doc(db, 'tasks', id), updates);

    // 2. If dates/deps changed, fetch fresh state (or use current state + update) and resolve chain
    if (updates.startDate || updates.endDate || updates.dependencies) {
        // We need to resolve the whole chain based on this change.
        // We take the current 'tasks' from state, apply the update in memory, resolve, 
        // and then batch update the CHANGED tasks in Firestore.
        
        const tasksSnapshot = tasks.map(t => t.id === id ? { ...t, ...updates } : t);
        const resolvedTasks = resolveDependencies(tasksSnapshot, id);

        resolvedTasks.forEach(async (rt) => {
            const original = tasks.find(t => t.id === rt.id);
            // Only update DB if dates changed
            if (original && (original.startDate !== rt.startDate || original.endDate !== rt.endDate)) {
                await updateDoc(doc(db, 'tasks', rt.id), { 
                    startDate: rt.startDate, 
                    endDate: rt.endDate 
                });
            }
        });
    }
  };

  const deleteTask = async (id: string) => {
    await deleteDoc(doc(db, 'tasks', id));
    // Clean up dependencies in other tasks
    tasks.forEach(t => {
        if (t.dependencies.some(d => d.predecessorId === id)) {
            const newDeps = t.dependencies.filter(d => d.predecessorId !== id);
            updateDoc(doc(db, 'tasks', t.id), { dependencies: newDeps });
        }
    });
  };

  return {
    projects, activeProjects, archivedProjects,
    tasks, enrichedTasks,
    resources, provenances,
    addProject, updateProject, deleteProject, toggleArchiveProject,
    addTask, updateTask, deleteTask,
    addResource, updateResource, deleteResource,
    loading
  };
};