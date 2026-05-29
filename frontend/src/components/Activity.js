import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function Activity({ api = 'http://localhost:8000' }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadActivities();
    const intv = setInterval(loadActivities, 5000); // Poll every 5 seconds
    return () => clearInterval(intv);
  }, []);

  const loadActivities = async () => {
    if (activities.length === 0) setLoading(true);
    try {
      const res = await axios.get(`${api}/api/activities`);
      setActivities(res.data.activities);
    } catch (e) {}
    setLoading(false);
  };

  const fmtTime = (ts) => {
    try { 
        return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); 
    }
    catch { return ''; }
  };

  return (
    <div className="page" style={{ padding: '30px 40px', maxWidth: 800, margin: '0 auto', width: '100%' }}>
      <div style={{ marginBottom: 30 }}>
        <h2 style={{ fontSize: 24, fontWeight: 600, color: 'var(--text1)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 12px var(--accent)' }}></span>
          Aria's Activity Log
        </h2>
        <div style={{ fontSize: 14, color: 'var(--text3)', marginTop: 8 }}>Live feed of autonomous actions taken by the AI on your behalf.</div>
      </div>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {loading && activities.length === 0 ? (
          <div style={{ color: 'var(--text3)', fontSize: 14 }}>Loading activities...</div>
        ) : activities.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text3)', fontSize: 14, marginTop: 60, padding: 40, border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)' }}>
            No activities logged yet.<br/><br/>Give Aria a task, schedule a meeting, or upload a document to see the magic!
          </div>
        ) : (
          activities.map(log => (
            <div key={log.id} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
              <div style={{ width: 2, background: 'var(--border)', flexShrink: 0, alignSelf: 'stretch', marginLeft: 8, position: 'relative' }}>
                <div style={{ position: 'absolute', top: 8, left: -5, width: 12, height: 12, borderRadius: '50%', background: 'var(--bg-card)', border: '2px solid var(--accent)' }}></div>
              </div>
              <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '16px 20px', flex: 1, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
                <div style={{ fontSize: 16, color: 'var(--text1)', lineHeight: 1.5 }}>{log.action_text}</div>
                <div style={{ fontSize: 13, color: 'var(--text3)', marginTop: 8 }}>{fmtTime(log.timestamp)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
