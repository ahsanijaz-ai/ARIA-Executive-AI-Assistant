import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';

const CHIPS = [
  'Prioritize my inbox',
  'Daily briefing',
  'Draft reply to latest email',
  'List my tasks',
  'Upcoming meetings',
  'Generate weekly report',
];

export default function Chat({ api }) {
  const [messages, setMessages] = useState([{
    role: 'assistant',
    content: "Hi! I'm Aria, your AI Executive Assistant.\n\nI can **read and prioritize your emails**, **draft replies**, **schedule meetings**, **manage tasks**, and **generate reports** — all through natural conversation.\n\nWhat would you like to take care of first?",
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesRef = useRef(null);
  const inputRef  = useRef(null);

  useEffect(() => { 
    if (messagesRef.current) {
      messagesRef.current.scrollTo({
        top: messagesRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, loading]);

  useEffect(() => {
    const h = e => { setInput(e.detail); inputRef.current?.focus(); };
    window.addEventListener('quickChat', h);
    return () => window.removeEventListener('quickChat', h);
  }, []);

  const send = async (text) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    const hist = [...messages, { role: 'user', content: msg }];
    setMessages(hist);
    setInput('');
    setLoading(true);
    try {
      const res = await axios.post(`${api}/api/chat`, {
        message: msg,
        history: hist.slice(0, -1).map(m => ({ role: m.role, content: m.content })),
      });
      setMessages(p => [...p, { role: 'assistant', content: res.data.response }]);
    } catch (e) {
      setMessages(p => [...p, { role: 'assistant', content: `Error: ${e.response?.data?.detail || e.message}` }]);
    }
    setLoading(false);
  };

  return (
    <div className="chat-wrap">
      <div className="chat-top">
        <div className="chat-top-left">
          <div className="chat-top-title">AI Assistant</div>
          <div className="chat-top-sub">Powered by Gemini 2.5 Flash · LangGraph Agent</div>
        </div>
        <span className="model-tag">gemini-2.5-flash</span>
      </div>

      <div className="chat-messages" ref={messagesRef}>
        {messages.map((m, i) => (
          <div key={i} className={`msg-wrap ${m.role}`}>
            <div className="msg-role">
              {m.role === 'assistant' && <span className="msg-role-icon" style={{ background: 'var(--accent-grad)' }}></span>}
              {m.role === 'user' ? 'You' : 'Aria'}
              {m.role === 'user' && <span className="msg-role-icon" style={{ background: 'var(--text2)' }}></span>}
            </div>
            <div className="msg-bubble">
              {m.role === 'assistant'
                ? <ReactMarkdown>{m.content}</ReactMarkdown>
                : m.content
              }
            </div>
          </div>
        ))}
        {loading && (
          <div className="msg-wrap assistant">
            <div className="msg-role">Aria</div>
            <div className="typing-dots">
              <div className="dot" /><div className="dot" /><div className="dot" />
            </div>
          </div>
        )}

      </div>

      <div className="chat-bottom">
        <div className="chips">
          {CHIPS.map(c => (
            <button key={c} className="chip" onClick={() => send(c)}>{c}</button>
          ))}
        </div>
        <div className="chat-input-wrapper">
          <textarea
            ref={inputRef}
            className="chat-input-modern"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask anything — check emails, schedule meetings, create tasks…"
            rows={1}
            disabled={loading}
          />
          <button className="send-btn-modern" onClick={() => send()} disabled={!input.trim() || loading}>
            {loading ? <span className="spinner"></span> : <span style={{ transform: 'rotate(-45deg)', marginTop: '-2px', marginLeft: '2px' }}>➤</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
