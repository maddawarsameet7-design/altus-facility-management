import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Plus } from 'lucide-react';
import api from '../api/client';

export default function TaskInboxPanel({ user }) {
  const [scope, setScope] = useState('my');
  const [tasks, setTasks] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [dismissReason, setDismissReason] = useState('');
  const [newTaskModal, setNewTaskModal] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', priority: 'MEDIUM', owner_role: 'OPS_MANAGER', sla_minutes: 120 });
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const [tRes, rRes] = await Promise.all([
        api.get(`/staff/tasks/?scope=${scope}`),
        api.get('/staff/tasks/routines/'),
      ]);
      setTasks(tRes.data.results || []);
      setRoutines(rRes.data.results || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Tasks module is disabled or unavailable.');
    }
  }

  useEffect(() => {
    load();
  }, [scope]);

  async function runAction(taskId, action, extra = {}) {
    setError('');
    try {
      await api.post(`/staff/tasks/${taskId}/action/`, { action, ...extra });
      setSelectedTask(null);
      setDismissReason('');
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Task action failed.');
    }
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/tasks/', newTask);
      setNewTaskModal(false);
      setNewTask({ title: '', priority: 'MEDIUM', owner_role: 'OPS_MANAGER', sla_minutes: 120 });
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create task.');
    }
  }

  async function handleCompleteRoutine(templateId) {
    setError('');
    try {
      await api.post('/staff/tasks/routines/', { template_id: templateId });
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to complete routine.');
    }
  }

  return (
    <div>
      {error && <div role="alert" className="card" style={{ color: 'var(--status-danger)' }}>{error}</div>}

      <div className="card table-wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className={`btn ${scope === 'my' ? 'btn-primary' : ''}`} onClick={() => setScope('my')}>
              My Work
            </button>
            <button type="button" className={`btn ${scope === 'team' ? 'btn-primary' : ''}`} onClick={() => setScope('team')}>
              Team Queue
            </button>
          </div>
          {(user.capabilities || []).includes('tasks.create') && (
            <button type="button" className="btn btn-primary" onClick={() => setNewTaskModal(true)}>
              <Plus size={14} /> New Task
            </button>
          )}
        </div>

        <table>
          <thead>
            <tr>
              <th>Priority</th>
              <th>Title</th>
              <th>Role Pool</th>
              <th>Assignee</th>
              <th>Due</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr><td colSpan={7}>No open tasks in this queue.</td></tr>
            ) : (
              tasks.map((t) => (
                <tr key={t.id}>
                  <td><span className={`badge ${t.priority === 'CRITICAL' || t.priority === 'HIGH' ? 'badge-danger' : 'badge-info'}`}>{t.priority}</span></td>
                  <td>
                    <button type="button" className="btn" style={{ border: 'none', padding: 0, background: 'transparent', textAlign: 'left' }} onClick={() => setSelectedTask(t)}>
                      {t.title}
                    </button>
                  </td>
                  <td>{t.owner_role}</td>
                  <td>{t.assigned_to_username || 'Unassigned'}</td>
                  <td><Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />{t.due_at ? new Date(t.due_at).toLocaleString() : '—'}</td>
                  <td><span className="badge">{t.status}</span></td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    {!t.assigned_to_username && (
                      <button type="button" className="btn" onClick={() => runAction(t.id, 'claim')}>Claim</button>
                    )}
                    <button type="button" className="btn btn-primary" onClick={() => runAction(t.id, 'complete')}>Done</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Role Routines Checklist</h2>
        {routines.length === 0 ? (
          <div style={{ color: 'var(--text-muted)' }}>No routines configured for your role.</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {routines.map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, border: '1px solid var(--border-hairline)', borderRadius: 8 }}>
                <div>
                  <strong>{r.name}</strong> <span className="badge">{r.schedule}</span>
                </div>
                {r.completed_today ? (
                  <span className="badge badge-success"><CheckCircle2 size={12} /> Completed Today</span>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => handleCompleteRoutine(r.id)}>Mark Complete</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedTask && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Task Detail Drawer">
          <div className="card modal-panel">
            <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>{selectedTask.title}</h2>
            <p style={{ fontSize: 'var(--text-table)', color: 'var(--text-muted)' }}>
              {selectedTask.description || 'No description'} · Source: {selectedTask.source_model || 'Manual'} {selectedTask.source_id}
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              <input
                className="input"
                type="text"
                placeholder="Reason to dismiss (min 5 chars)..."
                value={dismissReason}
                onChange={(e) => setDismissReason(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={() => runAction(selectedTask.id, 'snooze', { minutes: 60 })}>Snooze 1h</button>
                <button type="button" className="btn" onClick={() => runAction(selectedTask.id, 'dismiss', { reason: dismissReason })}>Dismiss</button>
                <button type="button" className="btn btn-primary" onClick={() => runAction(selectedTask.id, 'complete')}>Complete</button>
                <button type="button" className="btn" onClick={() => setSelectedTask(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {newTaskModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Staff Task">
          <div className="card modal-panel">
            <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>New Staff Task</h2>
            <form onSubmit={handleCreateTask} style={{ display: 'grid', gap: 10 }}>
              <input className="input" placeholder="Task title" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} required />
              <select className="input" value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
              <select className="input" value={newTask.owner_role} onChange={(e) => setNewTask({ ...newTask, owner_role: e.target.value })}>
                <option value="OPS_MANAGER">OPS_MANAGER</option>
                <option value="HR_PAYROLL">HR_PAYROLL</option>
                <option value="FINANCE">FINANCE</option>
                <option value="TECH_ADMIN">TECH_ADMIN</option>
                <option value="SALES_SUPPORT">SALES_SUPPORT</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setNewTaskModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Task</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

