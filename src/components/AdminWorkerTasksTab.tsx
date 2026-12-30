import React, { useEffect, useState } from 'react';
import { User } from '../types';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ClipboardList, Trash2 } from 'lucide-react';

type Task = { id:string; workerUserId:string; workerName:string; workerEmail:string; title:string; instructions:string; dueAt?:string; status:string; comments?:Array<{id:string;text:string;author:string;createdAt:string}> };

export const AdminWorkerTasksTab: React.FC<{ users: User[] }> = ({ users }) => {
  const { addToast } = useApp();
  const workers = users.filter(user => user.role === 'worker');
  const [tasks,setTasks] = useState<Task[]>([]);
  const [workerUserId,setWorkerUserId] = useState('');
  const [title,setTitle] = useState('');
  const [instructions,setInstructions] = useState('');
  const [dueAt,setDueAt] = useState('');
  const [busy,setBusy] = useState(false);
  const refresh = async () => { try { setTasks(await api.getWorkerTasks() as Task[]); } catch(err:any) { addToast(err?.message || 'Unable to load worker tasks.','error'); } };
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { if (!workerUserId && workers[0]) setWorkerUserId(workers[0].id); }, [workers,workerUserId]);
  const create = async (e:React.FormEvent) => {
    e.preventDefault(); if (!workerUserId) { addToast('Enable a registered account as a worker first.','error'); return; }
    setBusy(true);
    try { const task = await api.adminCreateWorkerTask({workerUserId,title,instructions,dueAt}); setTasks(prev => [task,...prev]); setTitle(''); setInstructions(''); setDueAt(''); addToast('Task assigned to worker.','success'); }
    catch(err:any) { addToast(err?.message || 'Could not assign task.','error'); } finally { setBusy(false); }
  };
  const remove = async (id:string) => { setBusy(true); try { await api.adminDeleteWorkerTask(id); setTasks(prev => prev.filter(t => t.id !== id)); addToast('Task removed.','success'); } catch(err:any) { addToast(err?.message || 'Could not remove task.','error'); } finally { setBusy(false); } };
  return <section className="space-y-4">
    <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-black text-slate-900">Worker Task Management</h2><button type="button" onClick={() => void refresh()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">Refresh tasks</button></div><p className="mt-1 text-xs text-slate-500">Only registered accounts enabled with the Worker role can receive tasks.</p>
      {workers.length === 0 ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">No worker accounts enabled. Open Users &amp; KYC and change a registered user's role to Worker.</p> : <form onSubmit={create} className="mt-4 grid gap-3">
        <label className="text-xs font-bold text-slate-700">Worker<select value={workerUserId} onChange={e=>setWorkerUserId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3">{workers.map(w=><option key={w.id} value={w.id}>{w.name} — {w.email}</option>)}</select></label>
        <label className="text-xs font-bold text-slate-700">Task title<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={140} required className="mt-1 w-full rounded-xl border border-slate-300 p-3"/></label>
        <label className="text-xs font-bold text-slate-700">Instructions<textarea value={instructions} onChange={e=>setInstructions(e.target.value)} maxLength={4000} rows={4} required className="mt-1 w-full rounded-xl border border-slate-300 p-3"/></label>
        <label className="text-xs font-bold text-slate-700">Deadline (optional)<input type="date" value={dueAt} onChange={e=>setDueAt(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-3"/></label>
        <button disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Assigning…':'Assign task'}</button>
      </form>}
    </div>
    <div className="space-y-3"><h3 className="text-sm font-extrabold text-slate-900">Assigned tasks ({tasks.length})</h3>{tasks.length===0?<div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500"><ClipboardList className="mx-auto mb-2"/>No tasks yet.</div>:tasks.map(task=><article key={task.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-start justify-between gap-3"><div><h4 className="font-bold text-slate-900">{task.title}</h4><p className="text-xs text-slate-500">Assigned to {task.workerName} ({task.workerEmail}) · {task.status.replace('_',' ')}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{task.instructions}</p>{(task.comments||[]).map(c=><p key={c.id} className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600"><strong>{c.author}</strong>: {c.text}</p>)}</div><button type="button" disabled={busy} onClick={()=>void remove(task.id)} aria-label="Delete task" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4"/></button></div></article>)}</div>
  </section>;
};
