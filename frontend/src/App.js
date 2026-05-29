import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Chat from './components/Chat';
import Emails from './components/Emails';
import Calendar from './components/Calendar';
import Tasks from './components/Tasks';
import Dashboard from './components/Dashboard';
import Docs from './components/Docs';
import Activity from './components/Activity';
import './App.css';

const API = 'http://localhost:8000';

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [auth, setAuth] = useState(false);
  const [stats, setStats] = useState(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('auth') === 'success') window.history.replaceState({}, '', '/');
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const r = await axios.get(`${API}/auth/gmail/status`);
      setAuth(r.data.authenticated);
      if (r.data.authenticated) loadStats();
    } catch {}
  };

  const loadStats = async () => {
    try {
      const r = await axios.get(`${API}/api/dashboard/stats`);
      setStats(r.data);
      setUnread(r.data.emails?.unread || 0);
    } catch {}
  };

  const handleLogin = async () => {
    const r = await axios.get(`${API}/auth/gmail/login`);
    window.location.href = r.data.auth_url;
  };

  const navItems = [
    { id: 'dashboard', label: 'Overview',  icon: '⊞' },
    { id: 'activity',  label: 'Activity',  icon: '⚡' },
    { id: 'chat',      label: 'Assistant', icon: '◎' },
    { id: 'emails',    label: 'Emails',    icon: '✉', badge: unread > 0 ? unread : null },
    { id: 'calendar',  label: 'Calendar',  icon: '◻' },
    { id: 'tasks',     label: 'Tasks',     icon: '◈' },
    { id: 'docs',      label: 'Docs',      icon: '📄' },
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">✦</div>
          <div>
            <div className="brand-name">Aria</div>
            <div className="brand-sub">AI Executive</div>
          </div>
        </div>

        <nav style={{ marginTop: 8 }}>
          {navItems.map(n => (
            <button
              key={n.id}
              className={`nav-item ${tab === n.id ? 'active' : ''}`}
              onClick={() => setTab(n.id)}
            >
              <span className="nav-icon">{n.icon}</span>
              <span>{n.label}</span>
              {n.badge && <span className="nav-badge">{n.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-bottom">
          <div className="status-pill">
            <div className={`status-dot ${auth ? 'on' : 'off'}`} />
            <span className="status-label">{auth ? 'Gmail connected' : 'Not connected'}</span>
          </div>
          {!auth && (
            <button className="connect-btn" onClick={handleLogin}>
              Connect Gmail →
            </button>
          )}
        </div>
      </aside>

      <main className="main-content">
        {tab === 'dashboard' && <Dashboard stats={stats} onRefresh={loadStats} auth={auth} onLogin={handleLogin} />}
        {tab === 'activity'  && <Activity api={API} />}
        {tab === 'chat'      && <Chat api={API} />}
        {tab === 'emails'    && <Emails api={API} auth={auth} />}
        {tab === 'calendar'  && <Calendar api={API} auth={auth} />}
        {tab === 'tasks'     && <Tasks api={API} />}
        {tab === 'docs'      && <Docs api={API} />}
      </main>
    </div>
  );
}
