import React, { useState, useEffect } from 'react';
import { Task, Project, Resource, Dependency, Assignment, SubMilestone } from '../types';
import { X, Plus, Trash, Flag } from 'lucide-react';
import { generateId } from '../utils';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task?: Task;
  defaultProjectId?: string;
  projects: Project[];
  allTasks: Task[];
  resources: Resource[];
  onSave: (task: Partial<Task>) => void;
  onDelete?: (id: string) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({ 
  isOpen, onClose, task, defaultProjectId, projects, allTasks, resources, onSave, onDelete 
}) => {
  const [formData, setFormData] = useState<Partial<Task>>({
    name: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    progress: 0,
    projectId: projects[0]?.id || '',
    isMilestone: false,
    dependencies: [],
    assignments: [],
    subMilestones: []
  });

  useEffect(() => {
    if (task) {
      setFormData({ ...task, subMilestones: task.subMilestones || [] });
    } else {
      // Reset for new task
       setFormData({
        name: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        progress: 0,
        projectId: defaultProjectId || projects[0]?.id || '',
        isMilestone: false,
        dependencies: [],
        assignments: [],
        subMilestones: []
      });
    }
  }, [task, isOpen, defaultProjectId, projects]);

  if (!isOpen) return null;

  const handleAddDependency = () => {
    const newDeps = [...(formData.dependencies || [])];
    newDeps.push({ predecessorId: '', type: 'FS', strict: true });
    setFormData({ ...formData, dependencies: newDeps });
  };

  const handleUpdateDependency = (index: number, field: keyof Dependency, value: any) => {
    const newDeps = [...(formData.dependencies || [])];
    newDeps[index] = { ...newDeps[index], [field]: value };
    setFormData({ ...formData, dependencies: newDeps });
  };

  const handleAddAssignment = () => {
    const newAss = [...(formData.assignments || [])];
    newAss.push({ resourceId: resources[0]?.id || '', allocationPercent: 100 });
    setFormData({ ...formData, assignments: newAss });
  };

  const handleUpdateAssignment = (index: number, field: keyof Assignment, value: any) => {
    const newAss = [...(formData.assignments || [])];
    newAss[index] = { ...newAss[index], [field]: value };
    setFormData({ ...formData, assignments: newAss });
  };

  const handleAddSubMilestone = () => {
      const newSubs = [...(formData.subMilestones || [])];
      newSubs.push({ id: generateId(), name: 'Nuova Milestone', date: formData.startDate || '' });
      setFormData({ ...formData, subMilestones: newSubs });
  };

  const handleUpdateSubMilestone = (index: number, field: keyof SubMilestone, value: any) => {
      const newSubs = [...(formData.subMilestones || [])];
      newSubs[index] = { ...newSubs[index], [field]: value };
      setFormData({ ...formData, subMilestones: newSubs });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[50]">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b flex justify-between items-center bg-gray-50 rounded-t-lg">
          <h2 className="text-xl font-bold">{task ? 'Modifica Fase' : 'Nuova Fase'}</h2>
          <button onClick={onClose}><X /></button>
        </div>
        
        <div className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium mb-1">Nome Fase</label>
              <input 
                className="w-full border rounded p-2"
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Progetto</label>
              <select 
                className="w-full border rounded p-2"
                value={formData.projectId}
                onChange={e => setFormData({...formData, projectId: e.target.value})}
              >
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            <div className="flex items-center pt-6">
                 <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={formData.isMilestone} onChange={e => setFormData({...formData, isMilestone: e.target.checked})} />
                    <span className="font-medium">È una Milestone?</span>
                 </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Data Inizio</label>
              <input 
                type="date"
                className="w-full border rounded p-2"
                value={formData.startDate}
                onChange={e => setFormData({...formData, startDate: e.target.value})}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Data Fine</label>
              <input 
                type="date"
                className="w-full border rounded p-2"
                value={formData.endDate}
                disabled={formData.isMilestone}
                onChange={e => setFormData({...formData, endDate: e.target.value})}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">% Completamento</label>
              <input 
                type="range"
                className="w-full"
                min="0" max="100"
                value={formData.progress}
                onChange={e => setFormData({...formData, progress: Number(e.target.value)})}
              />
              <div className="text-right text-sm">{formData.progress}%</div>
            </div>
          </div>
          
          {/* Sub Milestones */}
          {!formData.isMilestone && (
            <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-2">
                    <h3 className="font-bold text-gray-700 flex items-center gap-2"><Flag size={16}/> Milestone Integrate</h3>
                    <button type="button" onClick={handleAddSubMilestone} className="text-xs bg-gray-100 p-1 rounded hover:bg-gray-200 flex items-center"><Plus size={14}/> Aggiungi</button>
                </div>
                {formData.subMilestones?.map((sm, idx) => (
                    <div key={idx} className="flex gap-2 mb-2 items-center bg-gray-50 p-2 rounded">
                        <input 
                            className="border rounded p-1 text-sm flex-1"
                            value={sm.name}
                            onChange={e => handleUpdateSubMilestone(idx, 'name', e.target.value)}
                            placeholder="Nome Milestone"
                        />
                        <input 
                            type="date"
                            className="border rounded p-1 text-sm w-36"
                            value={sm.date}
                            onChange={e => handleUpdateSubMilestone(idx, 'date', e.target.value)}
                        />
                        <button onClick={() => setFormData({...formData, subMilestones: formData.subMilestones?.filter((_, i) => i !== idx)})} className="text-red-500"><X size={16} /></button>
                    </div>
                ))}
                {(!formData.subMilestones || formData.subMilestones.length === 0) && <p className="text-xs text-gray-400 italic">Nessuna milestone interna definita.</p>}
            </div>
          )}

          {/* Predecessors */}
          <div className="border-t pt-4">
            <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-gray-700">Predecessori</h3>
                <button type="button" onClick={handleAddDependency} className="text-xs bg-gray-100 p-1 rounded hover:bg-gray-200 flex items-center"><Plus size={14}/> Aggiungi</button>
            </div>
            {formData.dependencies?.map((dep, idx) => (
                <div key={idx} className="flex gap-2 mb-2 items-center">
                    <select 
                        className="border rounded p-1 text-sm flex-1"
                        value={dep.predecessorId}
                        onChange={e => handleUpdateDependency(idx, 'predecessorId', e.target.value)}
                    >
                        <option value="">Seleziona Fase...</option>
                        {allTasks.filter(t => t.id !== task?.id).map(t => (
                            <option key={t.id} value={t.id}>{t.name} (Progetto: {projects.find(p => p.id === t.projectId)?.name})</option>
                        ))}
                    </select>
                    <select 
                        className="border rounded p-1 text-sm w-20"
                        value={dep.type}
                        onChange={e => handleUpdateDependency(idx, 'type', e.target.value)}
                    >
                        <option value="FS">Fine-Inizio</option>
                        <option value="FF">Fine-Fine</option>
                    </select>
                     <label className="flex items-center text-xs gap-1">
                        <input type="checkbox" checked={dep.strict} onChange={e => handleUpdateDependency(idx, 'strict', e.target.checked)} />
                        Vincolante
                     </label>
                    <button onClick={() => setFormData({...formData, dependencies: formData.dependencies?.filter((_, i) => i !== idx)})} className="text-red-500"><X size={16} /></button>
                </div>
            ))}
          </div>

          {/* Resources */}
          <div className="border-t pt-4">
             <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-gray-700">Risorse</h3>
                <button type="button" onClick={handleAddAssignment} className="text-xs bg-gray-100 p-1 rounded hover:bg-gray-200 flex items-center"><Plus size={14}/> Aggiungi</button>
            </div>
            {formData.assignments?.map((ass, idx) => (
                <div key={idx} className="flex gap-2 mb-2 items-center">
                    <select 
                        className="border rounded p-1 text-sm flex-1"
                        value={ass.resourceId}
                        onChange={e => handleUpdateAssignment(idx, 'resourceId', e.target.value)}
                    >
                         {resources.map(r => (
                            <option key={r.id} value={r.id}>{r.name} ({r.role})</option>
                        ))}
                    </select>
                    <div className="flex items-center gap-1">
                        <input 
                            type="number" 
                            className="border rounded p-1 text-sm w-16" 
                            value={ass.allocationPercent} 
                            onChange={e => handleUpdateAssignment(idx, 'allocationPercent', Number(e.target.value))}
                        />
                        <span className="text-sm">%</span>
                    </div>
                    <button onClick={() => setFormData({...formData, assignments: formData.assignments?.filter((_, i) => i !== idx)})} className="text-red-500"><X size={16} /></button>
                </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50 flex justify-between rounded-b-lg">
          {task && onDelete ? (
             <button 
                type="button" 
                onClick={() => onDelete(task.id)} 
                className="text-red-600 border border-red-200 bg-white px-4 py-2 rounded hover:bg-red-50 flex items-center gap-2"
             >
                <Trash size={16}/> Elimina
             </button>
          ) : <div></div>}
          <div className="space-x-2">
            <button onClick={onClose} className="px-4 py-2 rounded border bg-white hover:bg-gray-100">Annulla</button>
            <button onClick={() => onSave(formData)} className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700">Salva Fase</button>
          </div>
        </div>
      </div>
    </div>
  );
};