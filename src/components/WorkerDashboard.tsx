import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { LockKeyhole, ClipboardList, CheckCircle2 } from 'lucide-react';

type WorkerTask = {
  id: string; title: string; instructions: string; dueAt?: string;
  status: 'not_started' | 'in_progress' | 'completed';
  comments?: Array<{ id: string; text: string; createdAt: string; author: string }>;
};

export const WorkerDashboard: React.FC = () => {
  const { currentUser, addToast } = useApp();
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [setupMode, setSetupMode] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tasks, setTasks] = useState<WorkerTask[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});

  if (!currentUser || currentUser.role !== 'worker') {
    return <div className="mx-auto max-w-xl p-8 text-center text-sm text-slate-600">Worker access is not enabled for this account.</div>;
  }

  const loadTasks = async () => {
    const rows = await api.getWorkerTasks();
    setTasks(rows as WorkerTask[]);
  };

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{5,10}$/.test(pin)) { addToast('PIN must contain 5 to 10 digits.', 'error'); return; }
    if (setupMode && pin !== confirmPin) { addToast('PIN confirmation does not match.', 'error'); return; }
    setBusy(true);
    try {
      if (setupMode) await api.workerSetPin(pin, confirmPin);
      else await api.workerVerifyPin(pin);
      await loadTasks();
      setUnlocked(true);
      setPin('');
      setConfirmPin('');
      addToast(setupMode ? 'Your Worker PIN has been set.' : 'Worker dashboard unlocked.', 'success');
    } catch (err: any) {
      const message = err?.message || 'Unable to unlock Worker Dashboard.';
      if (String(message).toLowerCase().includes('create your worker pin first')) setSetupMode(true);
      addToast(message, 'error');
    } finally { setBusy(false); }
  };

  const updateTask = async (task: WorkerTask, status: WorkerTask['status']) => {
    setBusy(true);
    try {
      const updated = await api.workerUpdateTask(task.id, status, comments[task.id] || '');
      setTasks(prev => prev.map(item => item.id === task.id ? updated : item));
      setComments(prev => ({ ...prev, [task.id]: '' }));
      addToast('Task update sent.', 'success');
    } catch (err: any) {
      const message = err?.message || 'Could not update task.';
      if (message.toLowerCase().includes('verify your worker pin again')) { setUnlocked(false); setTasks([]); }
      addToast(message, 'error');
    }
    finally { setBusy(false); }
  };

  if (!unlocked) return (
    <main className="mx-auto max-w-md px-4 py-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><LockKeyhole /></div>
        <h1 className="text-center text-xl font-black text-slate-900">Worker Dashboard Security</h1>
        <p className="mt-2 text-center text-sm text-slate-500">Create your private 5–10 digit PIN or enter it to continue.</p>
        <div className="mt-4 flex justify-center gap-2 text-xs font-bold">
          <button type="button" onClick={() => setSetupMode(false)} className={setupMode ? 'rounded-lg px-3 py-2 text-slate-500' : 'rounded-lg bg-slate-900 px-3 py-2 text-white'}>Enter PIN</button>
          <button type="button" onClick={() => setSetupMode(true)} className={setupMode ? 'rounded-lg bg-slate-900 px-3 py-2 text-white' : 'rounded-lg px-3 py-2 text-slate-500'}>Set PIN</button>
        </div>
        <form onSubmit={submitPin} className="mt-5 space-y-3">
          <label className="block text-xs font-bold text-slate-700">Your PIN (5–10 digits)
            <input type="password" inputMode="numeric" autoComplete="off" maxLength={10} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0,10))} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[0.35em]" required />
          </label>
          {setupMode && <label className="block text-xs font-bold text-slate-700">Confirm PIN
            <input type="password" inputMode="numeric" autoComplete="off" maxLength={10} value={confirmPin} onChange={e => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0,10))} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[0.35em]" required />
          </label>}
          <button disabled={busy} className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Please wait…' : setupMode ? 'Save my PIN' : 'Unlock dashboard'}</button>
        </form>
        <p className="mt-3 text-center text-[11px] text-slate-400">Your PIN is stored as a secure hash. Five failed attempts trigger a 15-minute lockout.</p>
      </section>
    </main>
  );

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div><h1 className="text-xl font-black text-slate-900">Worker Dashboard</h1><p className="text-xs text-slate-500">Welcome, {currentUser.name || currentUser.email}. Only your assigned tasks appear here.</p></div>
        <button type="button" onClick={() => { setUnlocked(false); setTasks([]); }} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700">Lock dashboard</button>
      </div>
      {tasks.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500"><ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-300" />No tasks assigned yet.</div> : tasks.map(task => (
        <article key={task.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-extrabold text-slate-900">{task.title}</h2><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{task.instructions}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold capitalize">{task.status.replace('_',' ')}</span></div>
          {task.dueAt && <p className="text-xs text-slate-500">Deadline: {task.dueAt}</p>}
          {(task.comments || []).map(c => <p key={c.id} className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600"><strong>{c.author}</strong>: {c.text}</p>)}
          <textarea value={comments[task.id] || ''} onChange={e => setComments(prev => ({...prev,[task.id]:e.target.value}))} rows={2} maxLength={1000} placeholder="Add an update or comment for the admin (optional)" className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => void updateTask(task,'not_started')} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Not started</button>
            <button disabled={busy} onClick={() => void updateTask(task,'in_progress')} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white">In progress</button>
            <button disabled={busy} onClick={() => void updateTask(task,'completed')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><CheckCircle2 className="h-3.5 w-3.5"/>Completed</button>
          </div>
        </article>
      ))}
    </main>
  );
};
