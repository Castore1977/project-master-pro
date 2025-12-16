import React, { useState, useEffect } from 'react';
import { ViewMode, Project, EnrichedTask } from './types';
import { useProjectStore } from './store';
import { GanttChart } from './components/GanttChart';
import { ResourceView, CostView, DashboardView } from './components/ManagementViews';
import { TaskModal } from './components/TaskModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { Auth } from './components/Auth';
import { auth } from './firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { Layout, Calendar, Users, DollarSign, ListTodo, Plus, Archive, ArchiveRestore, Trash2, Printer, Settings, X, ArrowLeft, LogOut } from 'lucide-react';
import { generateId, getRandomColor } from './utils';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  // Listen to Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const store = useProjectStore(user); // Pass user to store
  
  const [view, setView] = useState<ViewMode>(ViewMode.GANTT);
  const [selectedProjectId, setSelectedProjectId] = useState<string | 'ALL'>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [isPrintMode, setIsPrintMode] = useState(false);
  
  // Confirmation Modal State
  const [confirmState, setConfirmState] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void }>({
      isOpen: false, title: '', message: '', onConfirm: () => {}
  });

  const requestConfirm = (title: string, message: string, action: () => void) => {
      setConfirmState({
          isOpen: true,
          title,
          message,
          onConfirm: () => {
              action();
              setConfirmState(prev => ({ ...prev, isOpen: false }));
          }
      });
  };

  // Modal State
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EnrichedTask | undefined>(undefined);
  const [defaultProjectId, setDefaultProjectId] = useState<string | undefined>(undefined);
  
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  
  // Project Form State
  const [projectForm, setProjectForm] = useState({
      name: '',
      budget: 0,
      description: '',
      color: '#3b82f6'
  });

  // Filter Tasks based on selection and archive
  const visibleTasks = store.enrichedTasks.filter(t => {
      const project = store.projects.find(p => p.id === t.projectId);
      if (!showArchived && project?.isArchived) return false;
      if (showArchived && !project?.isArchived) return false;
      if (selectedProjectId !== 'ALL' && t.projectId !== selectedProjectId) return false;
      return true;
  });

  const visibleProjects = showArchived ? store.archivedProjects : store.activeProjects;
  const filteredProjects = visibleProjects.filter(p => selectedProjectId === 'ALL' || p.id === selectedProjectId);

  // Project Handling
  const handleOpenNewProject = () => {
    setEditingProject(null);
    setProjectForm({ name: '', budget: 0, description: '', color: getRandomColor() });
    setIsProjectModalOpen(true);
  };

  const handleEditProject = (project: Project) => {
    setEditingProject(project);
    setProjectForm({ 
        name: project.name, 
        budget: project.budgetManual, 
        description: project.description || '',
        color: project.color 
    });
    setIsProjectModalOpen(true);
  };

  const handleSaveProject = () => {
    if(!projectForm.name) return;
    
    if (editingProject) {
        store.updateProject(editingProject.id, {
            name: projectForm.name,
            budgetManual: projectForm.budget,
            description: projectForm.description,
            color: projectForm.color
        });
    } else {
        store.addProject({
            name: projectForm.name,
            budgetManual: projectForm.budget,
            description: projectForm.description,
            color: projectForm.color,
            isArchived: false
        });
    }
    
    setIsProjectModalOpen(false);
  };

  const handleDeleteProject = () => {
    if (editingProject) {
        requestConfirm(
            'Elimina Progetto', 
            'Vuoi davvero eliminare questo progetto e tutte le sue fasi? Questa azione non è reversibile.',
            () => {
                store.deleteProject(editingProject.id);
                setIsProjectModalOpen(false);
                setEditingProject(null);
            }
        );
    }
  };

  // Task Handling
  const handleEditTask = (task: EnrichedTask) => {
    setEditingTask(task);
    setDefaultProjectId(undefined);
    setIsTaskModalOpen(true);
  };

  const handleAddTaskToProject = (projectId: string) => {
    setEditingTask(undefined);
    setDefaultProjectId(projectId);
    setIsTaskModalOpen(true);
  };

  const handleSaveTask = (taskData: any) => {
    if (editingTask) {
        store.updateTask(editingTask.id, taskData);
    } else {
        store.addTask(taskData);
    }
    setIsTaskModalOpen(false);
    setEditingTask(undefined);
  };

  const handleDeleteTask = (id: string) => {
      requestConfirm(
        'Elimina Fase', 
        'Sei sicuro di voler eliminare questa fase?', 
        () => {
            store.deleteTask(id);
            setIsTaskModalOpen(false);
            setEditingTask(undefined);
        }
      );
  };

  const handleDeleteResource = (id: string) => {
      requestConfirm(
          'Elimina Risorsa',
          'Eliminare questa risorsa rimuoverà anche le sue assegnazioni. Procedere?',
          () => store.deleteResource(id)
      );
  }

  const togglePrintMode = () => {
      setIsPrintMode(!isPrintMode);
  };

  const handleLogout = () => {
      signOut(auth);
  };

  // --- RENDER LOGIC ---

  if (authLoading) {
      return <div className="h-screen w-full flex items-center justify-center bg-gray-100 text-gray-500">Caricamento App...</div>;
  }

  if (!user) {
      return <Auth />;
  }

  if (store.loading) {
      return <div className="h-screen w-full flex items-center justify-center bg-gray-100 text-gray-500">Sincronizzazione dati...</div>
  }

  // --- PRINT MODE LAYOUT ---
  if (isPrintMode) {
      return (
          <div className="bg-white min-h-screen w-full flex flex-col">
              {/* Controls - Visible on Screen, Hidden on Print */}
              <div className="print:hidden bg-yellow-50 border-b border-yellow-200 p-4 flex justify-between items-center sticky top-0 z-50 shadow-sm">
                  <div className="flex items-center gap-3">
                      <Printer className="text-yellow-700" size={24} />
                      <div>
                          <h2 className="font-bold text-yellow-900 text-lg">Anteprima di Stampa</h2>
                          <p className="text-sm text-yellow-700">Questa vista mostra solo il grafico Gantt.</p>
                          <p className="text-sm font-bold text-yellow-800 mt-1">
                             Usa la funzione di stampa del browser: Premi <kbd className="font-mono bg-yellow-200 px-1 rounded">Ctrl + P</kbd> (o Cmd + P)
                          </p>
                      </div>
                  </div>
                  <div className="flex gap-3">
                      <button 
                        onClick={togglePrintMode} 
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 font-medium rounded hover:bg-gray-50 shadow-sm"
                      >
                          <ArrowLeft size={18} /> Torna all'App
                      </button>
                  </div>
              </div>

              {/* Printable Content - Pure Gantt */}
              <div className="flex-1 overflow-visible">
                  <GanttChart 
                        projects={filteredProjects}
                        tasks={visibleTasks} 
                        onUpdateTask={store.updateTask}
                        onEditTask={handleEditTask}
                        onEditProject={handleEditProject}
                        onAddTask={handleAddTaskToProject}
                        onDeleteTask={handleDeleteTask}
                        selectedProjectId={selectedProjectId}
                        onSelectProject={setSelectedProjectId}
                        allProjects={store.activeProjects}
                    />
              </div>

               {/* Modal kept in context if needed, though interaction is limited in print mode */}
               <TaskModal 
                    isOpen={isTaskModalOpen}
                    onClose={() => setIsTaskModalOpen(false)}
                    task={editingTask}
                    defaultProjectId={defaultProjectId}
                    projects={store.activeProjects} 
                    allTasks={store.tasks} 
                    resources={store.resources}
                    onSave={handleSaveTask}
                    onDelete={editingTask ? handleDeleteTask : undefined}
                />
                 <ConfirmationModal 
                    isOpen={confirmState.isOpen}
                    title={confirmState.title}
                    message={confirmState.message}
                    onConfirm={confirmState.onConfirm}
                    onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
                />
          </div>
      );
  }

  // --- STANDARD APP LAYOUT ---
  return (
    <div className="flex h-screen w-full bg-gray-100 text-gray-800 font-sans">
      
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 print:hidden">
        <div className="p-4 border-b border-slate-700">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Layout className="text-blue-400"/> ProjectMaster
          </h1>
          <p className="text-xs text-slate-500 mt-1 truncate">Utente: {user.email}</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          
          {/* Main Nav */}
          <nav className="space-y-2">
            <button 
                onClick={() => setView(ViewMode.GANTT)}
                className={`w-full flex items-center gap-3 p-2 rounded transition-colors ${view === ViewMode.GANTT ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}
            >
                <Calendar size={18} /> Diagramma di Gantt
            </button>
            <button 
                onClick={() => setView(ViewMode.DASHBOARD)}
                className={`w-full flex items-center gap-3 p-2 rounded transition-colors ${view === ViewMode.DASHBOARD ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}
            >
                <ListTodo size={18} /> Dashboard
            </button>
            <button 
                onClick={() => setView(ViewMode.RESOURCES)}
                className={`w-full flex items-center gap-3 p-2 rounded transition-colors ${view === ViewMode.RESOURCES ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}
            >
                <Users size={18} /> Risorse
            </button>
            <button 
                onClick={() => setView(ViewMode.TASKS)}
                className={`w-full flex items-center gap-3 p-2 rounded transition-colors ${view === ViewMode.TASKS ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}
            >
                <DollarSign size={18} /> Controllo Costi
            </button>
          </nav>

          {/* Projects List */}
          <div>
            <div className="flex justify-between items-center mb-2 px-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">PROGETTI</span>
                <button onClick={handleOpenNewProject} className="hover:text-white" title="Nuovo Progetto"><Plus size={14}/></button>
            </div>
            <div className="space-y-1">
                <button 
                    onClick={() => setSelectedProjectId('ALL')}
                    className={`w-full text-left text-sm p-2 rounded ${selectedProjectId === 'ALL' ? 'bg-slate-800 text-white' : 'hover:bg-slate-800'}`}
                >
                    Tutti i Progetti
                </button>
                {visibleProjects.map(p => (
                    <div key={p.id} className="group flex items-center justify-between rounded hover:bg-slate-800 pr-2">
                        <button 
                            onClick={() => setSelectedProjectId(p.id)}
                            className={`flex-1 text-left text-sm p-2 truncate ${selectedProjectId === p.id ? 'text-white font-medium' : ''}`}
                        >
                            <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: p.color }}></span>
                            {p.name}
                        </button>
                        <div className="hidden group-hover:flex gap-1">
                             <button onClick={() => store.toggleArchiveProject(p.id)} title={p.isArchived ? "Ripristina" : "Archivia"}>
                                {p.isArchived ? <ArchiveRestore size={14}/> : <Archive size={14}/>}
                             </button>
                             <button 
                                onClick={(e) => { 
                                  e.stopPropagation();
                                  requestConfirm('Elimina Progetto', 'Vuoi davvero eliminare questo progetto?', () => store.deleteProject(p.id));
                                }} 
                                className="text-red-400 hover:text-red-200" 
                                title="Elimina"
                             >
                                <Trash2 size={14}/>
                             </button>
                        </div>
                    </div>
                ))}
            </div>
            <button 
                onClick={() => setShowArchived(!showArchived)}
                className="text-xs text-slate-500 mt-4 hover:text-slate-300 w-full text-center"
            >
                {showArchived ? 'Mostra Progetti Attivi' : 'Mostra Progetti Archiviati'}
            </button>
          </div>
        </div>

        {/* Footer Logout */}
        <div className="p-4 border-t border-slate-700 bg-slate-950">
            <button 
                onClick={handleLogout}
                className="flex items-center gap-2 text-slate-400 hover:text-white text-sm w-full"
            >
                <LogOut size={16} /> Disconnetti
            </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm print:hidden">
            <h2 className="text-xl font-semibold text-gray-800">
                {view === ViewMode.GANTT && 'Diagramma di Gantt'}
                {view === ViewMode.DASHBOARD && 'Dashboard & To-Do'}
                {view === ViewMode.RESOURCES && 'Gestione Risorse'}
                {view === ViewMode.TASKS && 'Analisi Costi'}
            </h2>
            <div className="flex items-center gap-3">
                {view === ViewMode.GANTT && (
                    <>
                        <button onClick={togglePrintMode} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded text-sm shadow-sm transition-colors">
                            <Printer size={16}/> Anteprima Stampa
                        </button>
                        <button 
                            onClick={() => { setEditingTask(undefined); setDefaultProjectId(undefined); setIsTaskModalOpen(true); }}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm shadow"
                        >
                            <Plus size={16}/> Nuova Fase
                        </button>
                    </>
                )}
            </div>
        </header>

        {/* View Content */}
        <div className="flex-1 overflow-hidden relative">
            {view === ViewMode.GANTT && (
                <GanttChart 
                    projects={filteredProjects}
                    tasks={visibleTasks} 
                    onUpdateTask={store.updateTask}
                    onEditTask={handleEditTask}
                    onEditProject={handleEditProject}
                    onAddTask={handleAddTaskToProject}
                    onDeleteTask={handleDeleteTask}
                    selectedProjectId={selectedProjectId}
                    onSelectProject={setSelectedProjectId}
                    allProjects={store.activeProjects}
                />
            )}
            {view === ViewMode.DASHBOARD && <DashboardView tasks={visibleTasks} projects={store.activeProjects} />}
            {view === ViewMode.RESOURCES && (
                <ResourceView 
                    resources={store.resources} 
                    onAdd={store.addResource} 
                    onDelete={handleDeleteResource}
                    provenances={store.provenances}
                />
            )}
            {view === ViewMode.TASKS && <CostView projects={visibleProjects} tasks={visibleTasks} />}
        </div>
      </main>

      {/* Project Modal */}
      {isProjectModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-6 rounded shadow-xl w-96">
                  <h3 className="text-lg font-bold mb-4">{editingProject ? 'Modifica Progetto' : 'Crea Nuovo Progetto'}</h3>
                  
                  <div className="space-y-4">
                      <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Nome Progetto</label>
                          <input 
                            className="w-full border p-2 rounded" 
                            value={projectForm.name}
                            onChange={(e) => setProjectForm({...projectForm, name: e.target.value})}
                          />
                      </div>
                      
                      <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Budget Iniziale (€)</label>
                          <input 
                            type="number"
                            className="w-full border p-2 rounded" 
                            value={projectForm.budget}
                            onChange={(e) => setProjectForm({...projectForm, budget: Number(e.target.value)})}
                          />
                      </div>

                      <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Descrizione / Note</label>
                          <textarea 
                            className="w-full border p-2 rounded h-24 text-sm" 
                            placeholder="Descrivi obiettivi, vincoli..."
                            value={projectForm.description}
                            onChange={(e) => setProjectForm({...projectForm, description: e.target.value})}
                          />
                      </div>

                      <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Colore Progetto</label>
                          <div className="flex items-center gap-2">
                              <input 
                                type="color"
                                className="h-10 w-20 border rounded cursor-pointer" 
                                value={projectForm.color}
                                onChange={(e) => setProjectForm({...projectForm, color: e.target.value})}
                              />
                              <span className="text-sm text-gray-500">{projectForm.color}</span>
                          </div>
                      </div>
                  </div>
                  
                  <div className="flex justify-between mt-6">
                    {editingProject ? (
                        <button 
                            onClick={handleDeleteProject}
                            className="px-3 py-2 text-red-600 hover:bg-red-50 rounded border border-red-200"
                            title="Elimina Progetto"
                        >
                            <Trash2 size={16} />
                        </button>
                    ) : <div/>}

                    <div className="flex gap-2">
                        <button onClick={() => setIsProjectModalOpen(false)} className="px-4 py-2 text-gray-600">Annulla</button>
                        <button onClick={handleSaveProject} className="px-4 py-2 bg-blue-600 text-white rounded">
                            {editingProject ? 'Salva' : 'Crea'}
                        </button>
                    </div>
                  </div>
              </div>
          </div>
      )}

      {/* Task Modal */}
      <TaskModal 
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        task={editingTask}
        defaultProjectId={defaultProjectId}
        projects={store.activeProjects} 
        allTasks={store.tasks} 
        resources={store.resources}
        onSave={handleSaveTask}
        onDelete={editingTask ? handleDeleteTask : undefined}
      />

      {/* Global Confirmation Modal */}
      <ConfirmationModal 
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
      />

    </div>
  );
};

export default App;