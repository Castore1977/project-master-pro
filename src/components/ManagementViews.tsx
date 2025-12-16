import React, { useMemo, useState } from 'react';
import { Project, Resource, EnrichedTask } from '../types';
import { Trash2, AlertTriangle, CheckCircle, PieChart, Calendar, Clock, Filter } from 'lucide-react';
import { formatDate, parseDate, isOverdue } from '../utils';

// --- Resources View ---
export const ResourceView: React.FC<{ 
  resources: Resource[], 
  onAdd: (r: any) => void, 
  onDelete: (id: string) => void,
  provenances: string[]
}> = ({ resources, onAdd, onDelete, provenances }) => {
  const [newRes, setNewRes] = React.useState({ name: '', role: '', provenance: '', hourlyRate: 50 });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newRes.name) {
      onAdd(newRes);
      setNewRes({ name: '', role: '', provenance: '', hourlyRate: 50 });
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Gestione Risorse</h2>
      
      {/* Add Form */}
      <form onSubmit={handleSubmit} className="bg-white p-4 rounded shadow mb-8 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase">Nome</label>
          <input className="border p-2 rounded w-48" value={newRes.name} onChange={e => setNewRes({...newRes, name: e.target.value})} required />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase">Ruolo</label>
          <input className="border p-2 rounded w-40" value={newRes.role} onChange={e => setNewRes({...newRes, role: e.target.value})} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase">Provenienza</label>
          <input 
            list="prov-list" 
            className="border p-2 rounded w-40" 
            value={newRes.provenance} 
            onChange={e => setNewRes({...newRes, provenance: e.target.value})} 
            placeholder="Seleziona o scrivi..."
          />
          <datalist id="prov-list">
            {provenances.map(p => <option key={p} value={p} />)}
          </datalist>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase">Costo Orario (€/h)</label>
          <input type="number" className="border p-2 rounded w-24" value={newRes.hourlyRate} onChange={e => setNewRes({...newRes, hourlyRate: Number(e.target.value)})} />
        </div>
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Aggiungi Risorsa</button>
      </form>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {resources.map(r => (
          <div key={r.id} className="bg-white p-4 rounded shadow border-l-4 border-blue-500 flex justify-between items-start">
            <div>
              <h3 className="font-bold text-lg">{r.name}</h3>
              <p className="text-sm text-gray-600">{r.role}</p>
              <div className="mt-2 text-sm">
                <p>📍 {r.provenance || 'Sconosciuta'}</p>
                <p>💰 €{r.hourlyRate}/h</p>
              </div>
            </div>
            <button onClick={() => onDelete(r.id)} className="text-red-400 hover:text-red-600">
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Cost Control View ---
export const CostView: React.FC<{ projects: Project[], tasks: EnrichedTask[] }> = ({ projects, tasks }) => {
  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-800 flex items-center gap-2">
        <PieChart /> Centro di Controllo Costi
      </h2>
      
      <div className="grid gap-6">
        {projects.map(proj => {
          const projTasks = tasks.filter(t => t.projectId === proj.id);
          const totalResourceCost = projTasks.reduce((sum, t) => sum + t.cost, 0);
          const totalActualCost = totalResourceCost; 
          const variance = proj.budgetManual - totalActualCost;
          const isOver = variance < 0;

          return (
            <div key={proj.id} className="bg-white rounded-lg shadow overflow-hidden">
              <div className="p-4 flex justify-between items-center" style={{ backgroundColor: proj.color + '22' }}>
                <h3 className="text-xl font-bold" style={{ color: proj.color }}>{proj.name}</h3>
                <span className={`px-2 py-1 rounded text-xs font-bold ${proj.isArchived ? 'bg-gray-200' : 'bg-green-100 text-green-800'}`}>
                    {proj.isArchived ? 'ARCHIVIATO' : 'ATTIVO'}
                </span>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500 uppercase">Budget Stanziato</p>
                    <p className="text-xl font-mono">€{proj.budgetManual.toLocaleString()}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500 uppercase">Costi Effettivi (Ris.)</p>
                    <p className="text-xl font-mono">€{totalActualCost.toLocaleString()}</p>
                </div>
                <div className={`p-3 rounded ${isOver ? 'bg-red-50' : 'bg-green-50'}`}>
                    <p className="text-xs text-gray-500 uppercase">Saldo</p>
                    <p className={`text-xl font-mono ${isOver ? 'text-red-600' : 'text-green-600'}`}>
                        {isOver ? '-' : '+'}€{Math.abs(variance).toLocaleString()}
                    </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const TaskCard: React.FC<{ task: EnrichedTask, urgent?: boolean }> = ({ task, urgent = false }) => (
    <div className={`p-3 rounded border mb-2 flex justify-between items-center shadow-sm ${urgent ? 'bg-red-100 border-red-400' : 'bg-white hover:bg-gray-50'}`} style={{ borderLeft: `4px solid ${task.projectColor}` }}>
        <div>
            <span className={`font-medium block ${urgent ? 'text-red-900 font-bold' : 'text-gray-800'}`}>{task.name}</span>
            <span className={`text-xs flex items-center gap-1 ${urgent ? 'text-red-700' : 'text-gray-500'}`}>
                <span className="font-semibold">{task.projectName}</span> • Scadenza: {task.endDate}
            </span>
        </div>
        <div className="text-right">
             <span className={`text-xs font-bold px-2 py-1 rounded ${urgent ? 'bg-red-600 text-white' : 'bg-gray-100'}`}>
                {task.progress}%
             </span>
        </div>
    </div>
);

// --- Dashboard / ToDo View ---
export const DashboardView: React.FC<{ tasks: EnrichedTask[], projects: Project[] }> = ({ tasks, projects }) => {
  const [filterProject, setFilterProject] = useState<string>('ALL');

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
       if (t.status === 'completed') return false; // Hide completed in Todo
       if (filterProject !== 'ALL' && t.projectId !== filterProject) return false;
       return true;
    });
  }, [tasks, filterProject]);

  // Grouping Logic
  const groupedTasks = useMemo(() => {
    const today = new Date();
    today.setHours(0,0,0,0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const groups = {
        overdue: [] as EnrichedTask[],
        today: [] as EnrichedTask[],
        tomorrow: [] as EnrichedTask[],
        week: [] as EnrichedTask[],
        future: [] as EnrichedTask[]
    };

    filteredTasks.forEach(t => {
        const endDate = parseDate(t.endDate);
        endDate.setHours(0,0,0,0);

        if (isOverdue(t)) {
            groups.overdue.push(t);
        } else if (endDate.getTime() === today.getTime()) {
            groups.today.push(t);
        } else if (endDate.getTime() === tomorrow.getTime()) {
            groups.tomorrow.push(t);
        } else {
            const diffDays = (endDate.getTime() - today.getTime()) / (1000 * 3600 * 24);
            if (diffDays <= 7) {
                groups.week.push(t);
            } else {
                groups.future.push(t);
            }
        }
    });

    // Sort by date inside groups
    const sortByDate = (a: EnrichedTask, b: EnrichedTask) => parseDate(a.endDate).getTime() - parseDate(b.endDate).getTime();
    groups.overdue.sort(sortByDate);
    groups.today.sort(sortByDate);
    groups.tomorrow.sort(sortByDate);
    groups.week.sort(sortByDate);
    groups.future.sort(sortByDate);

    return groups;
  }, [filteredTasks]);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <CheckCircle className="text-blue-600"/> La mia To-Do List
        </h2>
        <div className="flex items-center gap-2">
            <Filter size={16} className="text-gray-500" />
            <select 
                className="border p-2 rounded bg-white text-sm"
                value={filterProject} 
                onChange={e => setFilterProject(e.target.value)}
            >
                <option value="ALL">Tutti i Progetti</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
        </div>
      </div>
      
      <div className="space-y-6">
        
        {/* SCADUTE */}
        {groupedTasks.overdue.length > 0 && (
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                <h3 className="font-bold text-red-700 mb-2 flex items-center gap-2 uppercase text-sm tracking-wider">
                    <AlertTriangle size={16}/> Scadute
                </h3>
                <div className="pl-0">
                    {groupedTasks.overdue.map(t => <TaskCard key={t.id} task={t} urgent />)}
                </div>
            </div>
        )}

        {/* OGGI */}
        <div>
            <h3 className="font-bold text-blue-800 mb-2 flex items-center gap-2 uppercase text-sm tracking-wider bg-blue-50 p-2 rounded w-full">
                <Clock size={16}/> In Scadenza Oggi
            </h3>
            <div className="pl-2">
                {groupedTasks.today.length === 0 && <p className="text-gray-400 text-sm italic py-2">Nessuna attività scade oggi.</p>}
                {groupedTasks.today.map(t => <TaskCard key={t.id} task={t} />)}
            </div>
        </div>

        {/* DOMANI */}
        <div>
             <h3 className="font-bold text-gray-600 mb-2 flex items-center gap-2 uppercase text-sm tracking-wider">
                <Calendar size={16}/> Domani
            </h3>
             <div className="pl-2 border-l-2 border-gray-100">
                {groupedTasks.tomorrow.length === 0 && <p className="text-gray-400 text-sm italic py-2">Nessuna attività per domani.</p>}
                {groupedTasks.tomorrow.map(t => <TaskCard key={t.id} task={t} />)}
            </div>
        </div>

        {/* QUESTA SETTIMANA */}
        {groupedTasks.week.length > 0 && (
            <div>
                 <h3 className="font-bold text-gray-500 mb-2 uppercase text-sm tracking-wider">
                    Prossimi 7 Giorni
                </h3>
                <div className="pl-2 border-l-2 border-gray-100">
                    {groupedTasks.week.map(t => <TaskCard key={t.id} task={t} />)}
                </div>
            </div>
        )}

        {/* FUTURO */}
        {groupedTasks.future.length > 0 && (
            <div>
                 <h3 className="font-bold text-gray-400 mb-2 uppercase text-sm tracking-wider">
                    Attività Future
                </h3>
                <div className="pl-2 border-l-2 border-gray-100">
                    {groupedTasks.future.map(t => <TaskCard key={t.id} task={t} />)}
                </div>
            </div>
        )}

      </div>
    </div>
  );
};