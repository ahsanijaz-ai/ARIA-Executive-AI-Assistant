import React, { useState, useEffect } from 'react';
import axios from 'axios';

const fmtDate = d => { try { return new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric' }); } catch { return ''; } };
const fmtFull = d => { try { return new Date(d).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }); } catch { return d; } };
const parseName = f => { const m = f.match(/^"?([^"<]+)"?\s*</); return m ? m[1].trim() : f.split('@')[0]; };

export default function Emails({ api, auth }) {
  const [emails, setEmails]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [sel, setSel]         = useState(null);
  const [showReply, setShowReply] = useState(false);
  const [reply, setReply]     = useState({ to:'', subject:'', body:'' });
  const [sending, setSending] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  useEffect(() => { if (auth) load(); }, [auth]);

  const load = async () => {
    setLoading(true);
    try { const r = await axios.get(`${api}/api/emails?limit=30`); setEmails(r.data.emails); }
    catch {}
    setLoading(false);
  };

  const open = e => { setSel(e); setReply({ to: e.from, subject: `Re: ${e.subject}`, body:'' }); setShowReply(false); };

  const sendReply = async () => {
    setSending(true);
    try {
      await axios.post(`${api}/api/emails/send`, { to: reply.to, subject: reply.subject, body: reply.body, thread_id: sel?.thread_id });
      setShowReply(false);
      alert('Email sent successfully!');
    } catch { alert('Failed to send email.'); }
    setSending(false);
  };

  const suggestReply = async () => {
    if (!sel) return;
    setSuggesting(true);
    setShowReply(true);
    try {
      const res = await axios.post(`${api}/api/emails/suggest-reply`, {
        subject: sel.subject,
        body: sel.body || sel.snippet,
        sender: sel.from
      });
      setReply(r => ({ ...r, body: res.data.suggested_reply }));
    } catch {
      alert('Failed to generate AI reply.');
    }
    setSuggesting(false);
  };

  if (!auth) return (
    <div className="auth-wall">
      <div className="auth-wall-icon">✉️</div>
      <h3>Gmail Not Connected</h3>
      <p>Connect your Gmail account from the sidebar to read and manage emails here.</p>
    </div>
  );

  return (
    <div className="email-layout">
      <div className="email-pane">
        <div className="pane-header">
          <span className="pane-title">Inbox</span>
          <button className="btn btn-light" onClick={load} style={{ fontSize:12, padding:'5px 12px' }}>↻ Refresh</button>
        </div>
        <div className="email-list">
          {loading && <div style={{ padding:20, color:'var(--text3)', fontSize:13 }}>Loading emails…</div>}
          {emails.map(e => (
            <div
              key={e.id}
              className={`email-item ${e.is_unread ? 'unread' : ''} ${sel?.id === e.id ? 'selected' : ''}`}
              onClick={() => open(e)}
            >
              <div className="email-item-top">
                <span className="email-item-from">{parseName(e.from)}</span>
                <span className="email-item-date">{fmtDate(e.date)}</span>
              </div>
              <div className="email-item-subject">{e.subject}</div>
              <div className="email-item-snippet">{e.snippet}</div>
            </div>
          ))}
        </div>
      </div>

      {sel ? (
        <div className="email-detail">
          <div className="detail-subject">{sel.subject}</div>
          <div className="detail-meta">
            <div className="meta-item"><div className="meta-label">From</div><div className="meta-value">{sel.from}</div></div>
            <div className="meta-item"><div className="meta-label">Date</div><div className="meta-value">{fmtFull(sel.date)}</div></div>
          </div>

          <div style={{ marginBottom: 20, display: 'flex', gap: 12 }}>
            <button className="btn btn-dark" onClick={() => setShowReply(!showReply)} style={{ borderRadius:'var(--radius-full)', fontSize:13 }}>
              {showReply ? 'Cancel Reply' : '↩ Reply'}
            </button>
            <button className="btn btn-light" onClick={suggestReply} disabled={suggesting} style={{ borderRadius:'var(--radius-full)', fontSize:13, background:'var(--accent-grad)', color:'white', border:'none', boxShadow:'var(--shadow)' }}>
              {suggesting ? 'Generating...' : '✨ Suggest AI Reply'}
            </button>
          </div>

          {showReply && (
            <div className="reply-box">
              <div className="reply-box-title">Compose Reply</div>
              <div className="reply-form">
                <input className="form-input" value={reply.to} onChange={e => setReply(r => ({...r, to: e.target.value}))} placeholder="To" />
                <input className="form-input" value={reply.subject} onChange={e => setReply(r => ({...r, subject: e.target.value}))} placeholder="Subject" />
                <textarea className="form-input" value={reply.body} onChange={e => setReply(r => ({...r, body: e.target.value}))} placeholder="Write your reply…" rows={6} />
                <div style={{ display:'flex', gap:8 }}>
                  <button className="btn btn-dark" onClick={sendReply} disabled={sending} style={{ borderRadius:'var(--radius-full)' }}>{sending ? 'Sending…' : 'Send Email'}</button>
                  <button className="btn btn-light" onClick={() => setShowReply(false)} style={{ borderRadius:'var(--radius-full)' }}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          <div className="detail-body">{sel.body || sel.snippet}</div>
        </div>
      ) : (
        <div className="email-no-select">
          <div className="email-no-select-icon">✉</div>
          <div style={{ fontSize:13, color:'var(--text3)' }}>Select an email to read</div>
        </div>
      )}
    </div>
  );
}
