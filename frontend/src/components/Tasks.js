import React, { useState, useEffect } from 'react';
import axios from 'axios';

const PRIORITIES = ['low','medium','high','urgent'];
const pClass = p => ({ urgent:'p-urgent', high:'p-high', medium:'p-medium', low:'p-low' }[p] || 'p-medium');

export default function Tasks({ api }) {
  const [tasks, setTasks]     = useState([]);
  const [filter, setFilter]   = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]       = useState({ title:'', priority:'medium', due_date:'', notes:'' });

  useEffect(() => { load(); }, []);

  const load = async () => { try { const r = await axios.get(`${api}/api/tasks`); setTasks(r.data.tasks); } catch {} };

  const create = async () => {
    if (!form.title.trim()) return;
    try { await axios.post(`${api}/api/tasks`, form); setForm({ title:'', priority:'medium', due_date:'', notes:'' }); setShowForm(false); await load(); }
    catch { alert('Failed to create task.'); }
  };

  const complete = async id => { try { await axios.patch(`${api}/api/tasks/${id}/complete`); await load(); } catch {} };
  const remove   = async id => { try { await axios.delete(`${api}/api/tasks/${id}`); await load(); } catch {} };

  const filtered = tasks.filter(t => filter === 'all' ? true : t.status === filter);
  const pending  = tasks.filter(t => t.status === 'pending').length;
  const done     = tasks.filter(t => t.status === 'done').length;

  return (
    <div className="page">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
        <div>
          <div className="page-title">Tasks</div>
          <div className="page-sub">{pending} pending · {done} completed</div>
        </div>
        <button className="btn btn-dark" onClick={() => setShowForm(!showForm)} style={{ borderRadius:'var(--radius-full)' }}>
          {showForm ? 'Cancel' : '+ New Task'}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom:20 }}>
          <div style={{ fontSize:12, fontWeight:600, color:'var(--text3)', marginBottom:14, textTransform:'uppercase', letterSpacing:'0.05em' }}>New Task</div>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <input
              className="form-input"
              placeholder="Task title…"
              value={form.title}
              onChange={e => setForm(f => ({...f, title:e.target.value}))}
              onKeyDown={e => e.key === 'Enter' && create()}
              autoFocus
            />
            <div style={{ display:'flex', gap:10 }}>
              <select className="form-input" value={form.priority} onChange={e => setForm(f => ({...f, priority:e.target.value}))}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)} priority</option>)}
              </select>
              <input type="date" className="form-input" value={form.due_date} onChange={e => setForm(f => ({...f, due_date:e.target.value}))} />
            </div>
            <input className="form-input" placeholder="Notes (optional)" value={form.notes} onChange={e => setForm(f => ({...f, notes:e.target.value}))} />
            <div style={{ display:'flex', gap:8 }}>
              <button className="btn btn-dark" onClick={create} style={{ borderRadius:'var(--radius-full)' }}>Add Task</button>
              <button className="btn btn-light" onClick={() => setShowForm(false)} style={{ borderRadius:'var(--radius-full)' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
        <div className="section-title">All Tasks</div>
        <div className="filter-bar">
          {['all','pending','done'].map(f => (
            <button key={f} className={`f-tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <div className="empty-icon">✅</div>
          <p>{filter === 'done' ? 'No completed tasks yet.' : 'No tasks yet — add one above or ask the AI assistant.'}</p>
        </div>
      ) : (
        <div className="task-list">
          {filtered.map(t => (
            <div key={t.id} className={`task-row ${t.status}`}>
              <button className="task-check" onClick={() => t.status === 'pending' && complete(t.id)}>
                {t.status === 'done' && '✓'}
              </button>
              <div style={{ flex:1 }}>
                <div className="task-text">{t.title}</div>
                {t.notes && <div style={{ fontSize:12, color:'var(--text3)', marginTop:2 }}>{t.notes}</div>}
              </div>
              {t.due_date && <span className="task-due">{t.due_date}</span>}
              <span className={`priority-pill ${pClass(t.priority)}`}>{t.priority}</span>
              <button className="task-del" onClick={() => remove(t.id)}>×</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
