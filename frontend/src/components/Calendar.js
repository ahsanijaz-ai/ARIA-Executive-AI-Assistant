import React, { useState, useEffect } from 'react';
import axios from 'axios';

const fmtDay  = d => { try { return new Date(d).getDate(); } catch { return ''; } };
const fmtHour = d => { try { return new Date(d).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' }); } catch { return ''; } };

export default function Calendar({ api, auth }) {
  const [events, setEvents]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ summary:'', start_datetime:'', end_datetime:'', description:'', attendees:'' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (auth) load(); }, [auth]);

  const load = async () => {
    setLoading(true);
    try { const r = await axios.get(`${api}/api/calendar/events?limit=15`); setEvents(r.data.events); }
    catch {}
    setLoading(false);
  };

  const create = async () => {
    if (!form.summary || !form.start_datetime || !form.end_datetime) return alert('Please fill in title, start, and end time.');
    setSaving(true);
    try {
      const attendees = form.attendees ? form.attendees.split(',').map(s => s.trim()).filter(Boolean) : [];
      await axios.post(`${api}/api/calendar/events`, { ...form, attendees });
      setShowForm(false);
      setForm({ summary:'', start_datetime:'', end_datetime:'', description:'', attendees:'' });
      await load();
    } catch { alert('Failed to create event.'); }
    setSaving(false);
  };

  if (!auth) return (
    <div className="auth-wall">
      <div className="auth-wall-icon">🗓️</div>
      <h3>Calendar Not Connected</h3>
      <p>Connect your Gmail to access Google Calendar and schedule meetings here.</p>
    </div>
  );

  return (
    <div className="page">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
        <div>
          <div className="page-title">Calendar</div>
          <div className="page-sub">Upcoming events · Google Calendar</div>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button className="btn btn-light" onClick={load}>↻ Refresh</button>
          <button className="btn btn-dark" onClick={() => setShowForm(true)} style={{ borderRadius:'var(--radius-full)' }}>+ Schedule Meeting</button>
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowForm(false)}>
          <div className="modal-box">
            <div className="modal-header">
              <span className="modal-title">Schedule a Meeting</span>
              <button className="modal-close" onClick={() => setShowForm(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label className="form-label">Meeting Title</label>
                <input className="form-input" placeholder="e.g. Product Review" value={form.summary} onChange={e => setForm(f => ({...f, summary:e.target.value}))} />
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                <div className="form-group">
                  <label className="form-label">Start Time</label>
                  <input type="datetime-local" className="form-input" value={form.start_datetime} onChange={e => setForm(f => ({...f, start_datetime:e.target.value}))} />
                </div>
                <div className="form-group">
                  <label className="form-label">End Time</label>
                  <input type="datetime-local" className="form-input" value={form.end_datetime} onChange={e => setForm(f => ({...f, end_datetime:e.target.value}))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Attendees (comma-separated emails)</label>
                <input className="form-input" placeholder="john@company.com, jane@company.com" value={form.attendees} onChange={e => setForm(f => ({...f, attendees:e.target.value}))} />
              </div>
              <div className="form-group">
                <label className="form-label">Description (optional)</label>
                <textarea className="form-input" placeholder="Meeting agenda or notes…" value={form.description} onChange={e => setForm(f => ({...f, description:e.target.value}))} rows={3} />
              </div>
              <div className="modal-actions">
                <button className="btn btn-dark" onClick={create} disabled={saving} style={{ borderRadius:'var(--radius-full)' }}>{saving ? 'Creating…' : 'Create Event'}</button>
                <button className="btn btn-light" onClick={() => setShowForm(false)} style={{ borderRadius:'var(--radius-full)' }}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="empty"><div className="empty-icon">🗓</div>Loading calendar…</div>
      ) : events.length === 0 ? (
        <div className="empty"><div className="empty-icon">🗓</div><p>No upcoming events. Schedule a meeting above.</p></div>
      ) : (
        <div className="event-list">
          {events.map(ev => {
            const start = ev.start?.dateTime || ev.start?.date || '';
            return (
              <div key={ev.id} className="event-card">
                <div className="event-time-badge">
                  <div className="event-day">{fmtDay(start)}</div>
                  <div className="event-hour">{fmtHour(start)}</div>
                </div>
                <div className="event-info">
                  <div className="event-title">{ev.summary || 'Untitled'}</div>
                  {ev.description && <div className="event-desc">{ev.description.slice(0,120)}</div>}
                  {ev.attendees?.length > 0 && (
                    <div className="event-guests">
                      {ev.attendees.slice(0,3).map(a => a.email).join(', ')}
                      {ev.attendees.length > 3 && ` +${ev.attendees.length - 3} more`}
                    </div>
                  )}
                </div>
                {ev.htmlLink && (
                  <a href={ev.htmlLink} target="_blank" rel="noreferrer" className="btn btn-light" style={{ fontSize:12, borderRadius:'var(--radius-full)', alignSelf:'center' }}>Open ↗</a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
