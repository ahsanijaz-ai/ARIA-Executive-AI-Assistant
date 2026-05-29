import React, { useState } from 'react';
import axios from 'axios';

const dayName = () => new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric' });
const greet   = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

const QUICK = [
  { icon:'📬', label:'Prioritize Inbox',    desc:'Sort emails by urgency and importance',     prompt:'Read my emails and prioritize them by urgency' },
  { icon:'✍️',  label:'Draft a Reply',        desc:'Write a reply to your latest email',        prompt:'Read my latest unread email and draft a professional reply' },
  { icon:'📊', label:'Weekly Report',        desc:'Executive summary of the week',             prompt:'Generate a comprehensive weekly executive report' },
  { icon:'✅', label:'Review Tasks',         desc:'See all pending tasks by priority',         prompt:'List all my pending tasks sorted by priority' },
  { icon:'🗓️', label:'Upcoming Meetings',    desc:'Check what\'s on your calendar',           prompt:'What meetings do I have coming up this week?' },
];

export default function Dashboard({ stats, onRefresh, auth, onLogin, api = 'http://localhost:8000' }) {
  const [briefing, setBriefing] = useState(null);
  const [loadingBriefing, setLoadingBriefing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const generateBriefing = async () => {
    if (loadingBriefing || isSpeaking) return;
    setLoadingBriefing(true);
    try {
      const res = await axios.get(`${api}/api/briefing`);
      const text = res.data.briefing;
      setBriefing(text);
      playAudio(text);
    } catch (e) {
      alert("Failed to generate briefing.");
    }
    setLoadingBriefing(false);
  };

  const playAudio = (text) => {
    if (!window.speechSynthesis) {
      alert("Text-to-speech is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel(); // cancel any ongoing speech
    
    // Strip emojis for better reading
    const cleanText = text.replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g, '');
    
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Try to find a good English voice
    const voices = window.speechSynthesis.getVoices();
    const premiumVoice = voices.find(v => v.name.includes('Google') || v.name.includes('Premium')) || voices[0];
    if (premiumVoice) utterance.voice = premiumVoice;
    
    utterance.rate = 1.05;
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    
    window.speechSynthesis.speak(utterance);
  };

  const stopAudio = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const fire = prompt => window.dispatchEvent(new CustomEvent('quickChat', { detail: prompt }));



  return (
    <div className="page" style={{ padding: 0, display: 'flex', height: '100%', overflow: 'hidden' }}>
      
      {/* LEFT MAIN COLUMN */}
      <div style={{ flex: 1, padding: '30px 40px', overflowY: 'auto' }}>
        <div className="greeting" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 30 }}>
          <div>
            <div className="greeting-date">{dayName()}</div>
            <div className="greeting-text">{greet()}, <span>Boss.</span></div>
          </div>
          <div>
            {isSpeaking ? (
              <button className="btn" onClick={stopAudio} style={{ background: 'var(--red)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="typing-dots" style={{ filter: 'brightness(2)' }}>
                  <div className="dot" /><div className="dot" /><div className="dot" />
                </span>
                Stop Audio
              </button>
            ) : (
              <button className="btn btn-dark" onClick={generateBriefing} disabled={loadingBriefing} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {loadingBriefing ? 'Generating...' : '🎙️ Daily Briefing'}
              </button>
            )}
          </div>
        </div>

        {briefing && (
          <div className="card" style={{ marginBottom: 30, padding: 24, background: 'rgba(99, 102, 241, 0.05)', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: isSpeaking ? 'var(--green)' : 'var(--text3)', boxShadow: isSpeaking ? '0 0 10px var(--green)' : 'none' }}></div>
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--accent)' }}>Aria's Executive Briefing</h3>
            </div>
            <p style={{ color: 'var(--text2)', fontSize: 15, lineHeight: 1.6 }}>{briefing}</p>
          </div>
        )}

        {!auth && (
          <div className="card" style={{ display:'flex', alignItems:'center', gap:20, marginBottom:28, padding:'22px 24px' }}>
            <div style={{ fontSize:32 }}>📧</div>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:600, fontSize:14, marginBottom:4 }}>Connect your Gmail account to get started</div>
              <div style={{ fontSize:13, color:'var(--text3)', lineHeight:1.5 }}>Link Gmail to read emails, draft replies, schedule meetings, and get full AI assistance.</div>
            </div>
            <button className="btn btn-dark" onClick={onLogin}>Connect Gmail →</button>
          </div>
        )}

        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-label">Unread Emails</div>
            <div className="stat-value" style={{ color: stats?.emails?.unread > 0 ? 'var(--accent)' : 'var(--text3)' }}>
              {stats ? stats.emails.unread : '—'}
            </div>
            <div className="stat-note">{stats ? `${stats.emails.total} total` : 'connect Gmail'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Upcoming Meetings</div>
            <div className="stat-value">{stats ? stats.meetings.upcoming : '—'}</div>
            <div className="stat-note">on your calendar</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pending Tasks</div>
            <div className="stat-value">{stats ? stats.tasks.pending : '—'}</div>
            <div className="stat-note">{stats ? `${stats.tasks.total} total` : 'no tasks yet'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Status</div>
            <div className="stat-value" style={{ fontSize:16, paddingTop:6, color: auth ? 'var(--green)' : 'var(--red)' }}>
              {auth ? '● Active' : '● Offline'}
            </div>
            <div className="stat-note">{auth ? 'all systems running' : 'Gmail not connected'}</div>
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <div className="section-title">Quick Actions</div>
          </div>
          <div className="qa-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {QUICK.map(q => (
              <div key={q.label} className="qa-card" onClick={() => fire(q.prompt)}>
                <span className="qa-emoji">{q.icon}</span>
                <div className="qa-label">{q.label}</div>
                <div className="qa-desc">{q.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="section" style={{ paddingBottom: 40 }}>
          <div className="section-header">
            <div className="section-title">System Info</div>
            <button className="btn btn-light" onClick={onRefresh} style={{ fontSize:12, padding:'6px 14px' }}>Refresh Data</button>
          </div>
          <div className="sysinfo">
            {[
              { k:'AI Model',    v:'Gemini 2.5 Flash', cls:'' },
              { k:'Framework',   v:'LangGraph + FastAPI', cls:'' },
              { k:'Agent Tools', v:'13 tools available', cls:'' },
              { k:'Backend',     v: api, cls:'green' },
            ].map(row => (
              <div className="sysinfo-row" key={row.k}>
                <span className="sysinfo-key">{row.k}</span>
                <span className={`sysinfo-value ${row.cls}`}>{row.v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
