import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';

export default function Docs({ api }) {
  const [docs, setDocs] = useState([]);
  const [selDoc, setSelDoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => { loadDocs(); }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, chatLoading]);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${api}/api/documents`);
      setDocs(res.data.documents);
    } catch {}
    setLoading(false);
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.type !== 'application/pdf') {
      alert('Only PDF files are currently supported.');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await axios.post(`${api}/api/documents/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      await loadDocs();
      selectDoc(res.data);
    } catch (err) {
      alert(`Failed to upload document: ${err.response?.data?.detail || err.message}`);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectDoc = (doc) => {
    setSelDoc(doc);
    const chunkInfo = doc.chunks ? ` (${doc.chunks} chunks indexed)` : '';
    setMessages([{
      role: 'assistant',
      content: `I've read **${doc.filename}**${chunkInfo}. My knowledge base is ready — what would you like to know?`
    }]);
  };

  const send = async () => {
    const msg = input.trim();
    if (!msg || chatLoading || !selDoc) return;
    
    const hist = [...messages, { role: 'user', content: msg }];
    setMessages(hist);
    setInput('');
    setChatLoading(true);
    
    try {
      const res = await axios.post(`${api}/api/chat`, {
        message: msg,
        history: hist.slice(0, -1).map(m => ({ role: m.role, content: m.content })),
        document_id: selDoc.id
      });
      setMessages(p => [...p, { role: 'assistant', content: res.data.response }]);
    } catch (e) {
      setMessages(p => [...p, { role: 'assistant', content: `Error: failed to get response.` }]);
    }
    setChatLoading(false);
  };

  const fmtDate = (d) => {
    try { return new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }); } 
    catch { return d; }
  };

  return (
    <div className="email-layout">
      {/* Sidebar for Document List */}
      <div className="email-pane" style={{ width: 320, minWidth: 320 }}>
        <div className="pane-header">
          <span className="pane-title">Knowledge Base</span>
        </div>
        <div style={{ padding: 16 }}>
          <button 
            className="btn btn-dark" 
            style={{ width: '100%', justifyContent: 'center', borderRadius: 'var(--radius-sm)' }}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? 'Uploading...' : '+ Upload PDF'}
          </button>
          <input 
            type="file" 
            accept=".pdf" 
            ref={fileInputRef} 
            onChange={handleUpload} 
            style={{ display: 'none' }} 
          />
        </div>
        <div className="email-list">
          {loading && <div style={{ padding:20, color:'var(--text3)', fontSize:13 }}>Loading documents…</div>}
          {!loading && docs.length === 0 && (
            <div style={{ padding:20, color:'var(--text3)', fontSize:13, textAlign: 'center' }}>No documents uploaded.</div>
          )}
          {docs.map(doc => (
            <div
              key={doc.id}
              className={`email-item ${selDoc?.id === doc.id ? 'selected' : ''}`}
              onClick={() => selectDoc(doc)}
            >
              <div className="email-item-subject" style={{ marginBottom: 8, whiteSpace: 'normal', wordBreak: 'break-word' }}>
                📄 {doc.filename}
              </div>
              <div className="email-item-date">Uploaded: {fmtDate(doc.uploaded_at)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Panel for Document Chat */}
      {selDoc ? (
        <div className="chat-wrap" style={{ flex: 1 }}>
          <div className="chat-top">
            <div className="chat-top-left">
              <div className="chat-top-title">{selDoc.filename}</div>
              <div className="chat-top-sub">Ask questions about this document</div>
            </div>
            <span className="model-tag">Vector RAG ✓</span>
          </div>

          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={`msg-wrap ${m.role}`}>
                <div className="msg-role">{m.role === 'user' ? 'You' : 'Aria'}</div>
                <div className="msg-bubble">
                  {m.role === 'assistant'
                    ? <ReactMarkdown>{m.content}</ReactMarkdown>
                    : m.content
                  }
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="msg-wrap assistant">
                <div className="msg-role">Aria</div>
                <div className="typing-dots">
                  <div className="dot" /><div className="dot" /><div className="dot" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="chat-bottom">
            <div className="chat-input-wrapper">
              <textarea
                className="chat-input-modern"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder="Ask something about this document..."
                rows={1}
                disabled={chatLoading}
              />
              <button className="send-btn-modern" onClick={send} disabled={!input.trim() || chatLoading}>
                {chatLoading ? '…' : '↑'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="email-no-select">
          <div className="email-no-select-icon">📄</div>
          <div style={{ fontSize:15, color:'var(--text2)', fontWeight: 500, marginBottom: 8 }}>Knowledge Base</div>
          <div style={{ fontSize:13, color:'var(--text3)', maxWidth: 300, textAlign: 'center' }}>
            Upload a PDF document to start chatting with it, or select an existing document from the sidebar.
          </div>
        </div>
      )}
    </div>
  );
}
