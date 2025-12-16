import React, { useState, useEffect, useRef, useMemo } from 'react';
import { EnrichedTask, Task, Project } from '../types';
import { formatDate, parseDate, getDaysDiff, addDays } from '../utils';
import { ChevronRight, ChevronLeft, ZoomIn, ZoomOut, FolderOpen, Plus, Trash2, Filter } from 'lucide-react';

interface GanttProps {
  projects: Project[];
  tasks: EnrichedTask[];
  onUpdateTask: (id: string, updates: Partial<Task>) => void;
  onEditTask: (task: EnrichedTask) => void;
  onEditProject: (project: Project) => void;
  onAddTask: (projectId: string) => void;
  onDeleteTask: (taskId: string) => void;
  selectedProjectId: string | 'ALL';
  onSelectProject: (id: string | 'ALL') => void;
  allProjects: Project[];
}

const DAY_WIDTH = 40;

export const GanttChart: React.FC<GanttProps> = ({ 
  projects, tasks, onUpdateTask, onEditTask, onEditProject, onAddTask, onDeleteTask, selectedProjectId, onSelectProject, allProjects
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [viewStartDate, setViewStartDate] = useState(addDays(new Date(), -5));
  const [daysToShow, setDaysToShow] = useState(45);
  const [draggingTask, setDraggingTask] = useState<{ id: string, startX: number, initialStart: Date, mode: 'move' | 'resize' } | null>(null);
  
  // Track previous minimum date to detect backward expansion
  const prevMinDateRef = useRef<number>(0);

  // Auto-scroll logic: If tasks extend backwards in time, update viewStartDate
  useEffect(() => {
    if (tasks.length === 0) return;
    
    // Find the earliest start date among currently filtered tasks
    const currentMin = Math.min(...tasks.map(t => parseDate(t.startDate).getTime()));
    
    // Check if the project boundary has expanded to the left (time moved backwards)
    // We compare with the previous known minimum to distinguish between "scrolling right" (view change) and "adding past task" (data change)
    if (prevMinDateRef.current > 0 && currentMin < prevMinDateRef.current) {
         // Only snap if the new task is actually off-screen or very close to the edge
         if (currentMin < viewStartDate.getTime()) {
             setViewStartDate(addDays(new Date(currentMin), -3)); // Add a 3-day buffer
         }
    }
    
    // Initialize ref if empty (first load)
    if (prevMinDateRef.current === 0 && currentMin < viewStartDate.getTime()) {
        setViewStartDate(addDays(new Date(currentMin), -3));
    }

    prevMinDateRef.current = currentMin;
  }, [tasks]);

  // Prepare Rows (Grouping by Project)
  type GanttRow = 
    | { type: 'project'; data: Project; start: Date | null; end: Date | null } 
    | { type: 'task'; data: EnrichedTask };

  const rows = useMemo(() => {
    const result: GanttRow[] = [];
    
    // Sort projects to ensure stable order
    const sortedProjects = [...projects].sort((a, b) => a.name.localeCompare(b.name));

    sortedProjects.forEach(project => {
      const projectTasks = tasks.filter(t => t.projectId === project.id);
      
      // Calculate project span
      let start: Date | null = null;
      let end: Date | null = null;
      
      if (projectTasks.length > 0) {
        const starts = projectTasks.map(t => parseDate(t.startDate).getTime());
        const ends = projectTasks.map(t => parseDate(t.endDate).getTime());
        start = new Date(Math.min(...starts));
        end = new Date(Math.max(...ends));
      }

      result.push({ type: 'project', data: project, start, end });
      
      // Sort tasks by date
      const sortedProjectTasks = projectTasks.sort((a, b) => parseDate(a.startDate).getTime() - parseDate(b.startDate).getTime());
      sortedProjectTasks.forEach(task => {
        result.push({ type: 'task', data: task });
      });
    });

    return result;
  }, [projects, tasks]);

  // Center on today on mount if no tasks force earlier view
  useEffect(() => {
    const today = new Date();
    // Only center if we haven't already adjusted for tasks
    if(scrollContainerRef.current && prevMinDateRef.current === 0) {
        const diff = getDaysDiff(viewStartDate, today);
        scrollContainerRef.current.scrollLeft = (diff * DAY_WIDTH) - (scrollContainerRef.current.clientWidth / 2);
    }
  }, []);

  // Generate Calendar Header Data
  const calendarData = useMemo(() => {
    const days = [];
    let currentMonth = -1;
    const months = [];

    for (let i = 0; i < daysToShow; i++) {
      const d = addDays(viewStartDate, i);
      days.push(d);
      
      const m = d.getMonth();
      if (m !== currentMonth) {
        months.push({ 
            name: d.toLocaleString('default', { month: 'long', year: 'numeric' }), 
            startIndex: i, 
            width: 1 
        });
        currentMonth = m;
      } else {
        months[months.length - 1].width += 1;
      }
    }
    return { days, months };
  }, [viewStartDate, daysToShow]);

  // Handle Dragging
  const handleMouseDown = (e: React.MouseEvent, task: EnrichedTask, mode: 'move' | 'resize') => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingTask({
      id: task.id,
      startX: e.clientX,
      initialStart: parseDate(task.startDate),
      mode
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingTask) return;

    const dx = e.clientX - draggingTask.startX;
    const dayShift = Math.round(dx / DAY_WIDTH);
    
    if (dayShift === 0) return;

    const originalTask = tasks.find(t => t.id === draggingTask.id);
    if (!originalTask) return;

    const originalStart = parseDate(originalTask.startDate);
    const originalEnd = parseDate(originalTask.endDate);
    const duration = getDaysDiff(originalStart, originalEnd);

    if (draggingTask.mode === 'move') {
      const newStart = addDays(draggingTask.initialStart, dayShift);
      const newEnd = addDays(newStart, duration);
      onUpdateTask(draggingTask.id, {
        startDate: formatDate(newStart),
        endDate: formatDate(newEnd)
      });
    } else if (draggingTask.mode === 'resize') {
       const newEnd = addDays(originalEnd, dayShift > 0 ? 1 : -1); 
       if (newEnd >= originalStart) {
          onUpdateTask(draggingTask.id, {
            endDate: formatDate(newEnd)
          });
          setDraggingTask({
            ...draggingTask,
            startX: e.clientX
          });
       }
    }
  };

  const handleMouseUp = () => {
    setDraggingTask(null);
  };

  const getXForDate = (date: Date) => {
    const diff = getDaysDiff(viewStartDate, date);
    return diff * DAY_WIDTH;
  };

  const todayX = getXForDate(new Date());

  return (
    <div className="flex flex-col h-full select-none" onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
      {/* Controls - Hidden in Print Mode via class */}
      <div className="flex justify-between items-center p-2 bg-white border-b print:hidden">
        <div className="flex items-center gap-4">
            <div className="space-x-2 flex items-center">
                <button onClick={() => setViewStartDate(addDays(viewStartDate, -7))} className="p-1 hover:bg-gray-100 rounded" title="Indietro"><ChevronLeft size={16}/></button>
                <button onClick={() => setViewStartDate(new Date())} className="px-2 py-1 text-sm bg-blue-50 text-blue-600 rounded">Oggi</button>
                <button onClick={() => setViewStartDate(addDays(viewStartDate, 7))} className="p-1 hover:bg-gray-100 rounded" title="Avanti"><ChevronRight size={16}/></button>
            </div>
            
            {/* Project Selector in Gantt Header */}
            <div className="flex items-center gap-2 border-l pl-4">
                <Filter size={16} className="text-gray-400"/>
                <select 
                    className="border rounded p-1 text-sm max-w-[200px]"
                    value={selectedProjectId}
                    onChange={(e) => onSelectProject(e.target.value)}
                >
                    <option value="ALL">Tutti i Progetti</option>
                    {allProjects.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
            </div>
        </div>

        <div className="space-x-2">
            <button onClick={() => setDaysToShow(prev => Math.max(14, prev - 7))} className="p-1 hover:bg-gray-100 rounded" title="Zoom In"><ZoomIn size={16}/></button>
            <button onClick={() => setDaysToShow(prev => prev + 7)} className="p-1 hover:bg-gray-100 rounded" title="Zoom Out"><ZoomOut size={16}/></button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar (Names) */}
        <div className="w-80 flex-shrink-0 bg-white border-r overflow-y-hidden mt-[60px] z-10 shadow-lg print:border-r-0">
          {rows.map((row, i) => {
             if (row.type === 'project') {
               return (
                 <div 
                   key={`p-${row.data.id}`} 
                   className="h-[40px] px-2 flex items-center justify-between border-b bg-slate-100 hover:bg-slate-200 cursor-pointer group"
                   onDoubleClick={() => onEditProject(row.data)}
                 >
                   <div className="flex items-center flex-1 overflow-hidden">
                      <FolderOpen size={14} className="mr-2 text-slate-500 flex-shrink-0" />
                      <div className="font-bold text-sm truncate text-slate-700">{row.data.name}</div>
                   </div>
                   <button 
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-300 rounded text-blue-600 transition-opacity print:hidden"
                      title="Aggiungi Fase"
                      onClick={(e) => { e.stopPropagation(); onAddTask(row.data.id); }}
                   >
                      <Plus size={14} />
                   </button>
                 </div>
               );
             } else {
               const task = row.data;
               return (
                <div 
                  key={task.id} 
                  className="h-[40px] px-2 flex items-center justify-between border-b hover:bg-gray-50 cursor-pointer truncate pl-6 group"
                  onDoubleClick={() => onEditTask(task)}
                  style={{ borderLeft: `4px solid ${task.projectColor}`}}
                >
                  <div className="flex-1 min-w-0 flex items-center">
                    <div className="text-sm font-medium truncate">{task.name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                     <div className="text-xs text-gray-400">{task.progress}%</div>
                     <button 
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 rounded text-red-400 hover:text-red-600 transition-opacity print:hidden"
                        title="Elimina Fase"
                        onClick={(e) => { e.stopPropagation(); onDeleteTask(task.id); }}
                     >
                        <Trash2 size={14} />
                     </button>
                  </div>
                </div>
               );
             }
          })}
        </div>

        {/* Chart Area */}
        <div className="flex-1 overflow-x-auto overflow-y-auto gantt-scroll relative" ref={scrollContainerRef}>
          <div style={{ width: `${daysToShow * DAY_WIDTH}px`, position: 'relative' }}>
            
            {/* Improved Calendar Header */}
            <div className="sticky top-0 left-0 z-10 bg-white border-b h-[60px] flex flex-col">
              {/* Row 1: Months */}
              <div className="h-[30px] flex border-b bg-gray-50">
                {calendarData.months.map((month, i) => (
                    <div 
                        key={i} 
                        className="flex items-center justify-center text-xs font-bold text-gray-600 border-r border-gray-200 uppercase tracking-wider"
                        style={{ width: month.width * DAY_WIDTH }}
                    >
                        {month.name}
                    </div>
                ))}
              </div>
              {/* Row 2: Days */}
              <div className="h-[30px] flex">
                  {calendarData.days.map((day, i) => (
                    <div key={i} className="flex-shrink-0 border-r flex justify-center items-center text-xs text-gray-500 bg-white" style={{ width: DAY_WIDTH }}>
                      <span>{day.getDate()}</span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Grid Lines & Today Marker */}
            <div className="absolute top-[60px] bottom-0 left-0 right-0 pointer-events-none">
               {/* Stronger Today Highlight */}
               {todayX >= 0 && todayX < daysToShow * DAY_WIDTH && (
                   <div 
                    className="absolute top-0 bottom-0 bg-blue-500 opacity-20 z-0 border-l-2 border-r-2 border-blue-600" 
                    style={{ left: todayX, width: DAY_WIDTH }} 
                   />
               )}
               {calendarData.days.map((_, i) => (
                 <div key={i} className="absolute top-0 bottom-0 border-r border-gray-100" style={{ left: (i + 1) * DAY_WIDTH }} />
               ))}
            </div>

            {/* Bars */}
            <div className="relative pt-0">
              {rows.map((row) => {
                if (row.type === 'project') {
                   // Project Summary Bar
                   if (!row.start || !row.end) return <div key={`p-bar-${row.data.id}`} className="h-[40px] border-b border-slate-100" />;
                   
                   const startX = getXForDate(row.start);
                   const endX = getXForDate(addDays(row.end, 1));
                   const width = Math.max(10, endX - startX);
                   
                   return (
                     <div key={`p-bar-${row.data.id}`} className="h-[40px] relative border-b border-slate-100 bg-slate-50">
                        <div 
                           className="absolute top-3 h-4 opacity-50 rounded"
                           style={{ 
                             left: startX, 
                             width: width, 
                             backgroundColor: row.data.color,
                             border: `1px solid ${row.data.color}`
                           }}
                           onDoubleClick={() => onEditProject(row.data)}
                        >
                           {/* End caps */}
                           <div className="absolute top-1/2 left-0 w-0 h-0 border-l-[6px] border-l-transparent border-t-[6px] border-t-black border-r-[6px] border-r-transparent transform -translate-x-1/2 rotate-180" style={{borderTopColor: row.data.color}} />
                           <div className="absolute top-1/2 right-0 w-0 h-0 border-l-[6px] border-l-transparent border-t-[6px] border-t-black border-r-[6px] border-r-transparent transform translate-x-1/2 rotate-180" style={{borderTopColor: row.data.color}} />
                        </div>
                     </div>
                   );
                } else {
                  const task = row.data;
                  const startX = getXForDate(parseDate(task.startDate));
                  const endX = getXForDate(addDays(parseDate(task.endDate), 1));
                  const width = Math.max(DAY_WIDTH / 2, endX - startX);
                  
                  // Milestone shape
                  if (task.isMilestone) {
                      return (
                          <div key={task.id} className="h-[40px] relative border-b border-gray-50 group" style={{ width: '100%' }}>
                              <div 
                                  className="absolute top-1/2 transform -translate-y-1/2 rotate-45 w-4 h-4 cursor-pointer hover:scale-110 transition-transform z-10"
                                  style={{ left: startX - 8, backgroundColor: task.projectColor }}
                                  onDoubleClick={() => onEditTask(task)}
                                  onMouseDown={(e) => handleMouseDown(e, task, 'move')}
                              />
                          </div>
                      )
                  }

                  return (
                    <div key={task.id} className="h-[40px] relative border-b border-gray-50 group" style={{ width: '100%' }}>
                      <div
                        className="absolute top-2 bottom-2 rounded shadow-sm text-xs text-white flex items-center overflow-hidden cursor-move hover:brightness-110 relative"
                        style={{ 
                          left: startX, 
                          width: width, 
                          backgroundColor: task.projectColor + 'AA',
                          border: `1px solid ${task.projectColor}`
                        }}
                        onMouseDown={(e) => handleMouseDown(e, task, 'move')}
                        onDoubleClick={() => onEditTask(task)}
                      >
                          <div 
                              className="absolute top-0 bottom-0 left-0 bg-black bg-opacity-20" 
                              style={{ width: `${task.progress}%` }} 
                          />
                          <span className="ml-2 relative z-10 pointer-events-none sticky left-2 drop-shadow-md">{task.name}</span>

                          {/* Render Sub-Milestones */}
                          {task.subMilestones.map(sm => {
                              const smDate = parseDate(sm.date);
                              const smX = getDaysDiff(parseDate(task.startDate), smDate) * DAY_WIDTH;
                              // Only show if inside bounds reasonably
                              if (smX >= 0 && smX <= width) {
                                  return (
                                      <div 
                                        key={sm.id}
                                        className="absolute top-1/2 transform -translate-y-1/2 rotate-45 w-3 h-3 bg-yellow-400 border border-white shadow-sm z-20 hover:scale-125 transition-transform"
                                        style={{ left: smX }}
                                        title={`${sm.name} (${sm.date})`}
                                      />
                                  )
                              }
                              return null;
                          })}
                      </div>
                      <div 
                          className="absolute top-2 bottom-2 w-2 cursor-e-resize z-20 hover:bg-black hover:bg-opacity-20 rounded-r"
                          style={{ left: startX + width - 4 }}
                          onMouseDown={(e) => handleMouseDown(e, task, 'resize')}
                      />
                    </div>
                  );
                }
              })}
            </div>

            {/* Dependency SVG Overlay */}
            <svg className="absolute top-[60px] left-0 w-full h-full pointer-events-none overflow-visible opacity-50">
                {rows.flatMap((row, rowIndex) => {
                    if (row.type !== 'task') return [];
                    const task = row.data as EnrichedTask;
                    
                    return task.dependencies.map(dep => {
                        const predRowIndex = rows.findIndex(r => r.type === 'task' && r.data.id === dep.predecessorId);
                        if (predRowIndex === -1) return null;
                        const predRow = rows[predRowIndex];
                        if (predRow.type !== 'task') return null;

                        const y1 = (predRowIndex * 40) + 20;
                        const y2 = (rowIndex * 40) + 20;
                        const x1 = getXForDate(parseDate(predRow.data.endDate)) + DAY_WIDTH;
                        const x2 = getXForDate(parseDate(task.startDate));

                        return (
                            <path 
                                key={`${task.id}-${dep.predecessorId}`}
                                d={`M ${x1} ${y1} C ${x1 + 20} ${y1}, ${x2 - 20} ${y2}, ${x2} ${y2}`}
                                fill="none"
                                stroke="#666"
                                strokeWidth="1"
                                markerEnd="url(#arrowhead)"
                            />
                        );
                    });
                })}
                <defs>
                    <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                    <polygon points="0 0, 10 3.5, 0 7" fill="#666" />
                    </marker>
                </defs>
            </svg>
            
          </div>
        </div>
      </div>
    </div>
  );
};