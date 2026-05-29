# ✦ ARIA — AI Executive Assistant

> A fully autonomous AI assistant for founders and business owners — powered by **Gemini 2.5 Flash**, **LangGraph**, **FastAPI**, and **React**.

Built to showcase enterprise-grade AI automation for portfolio and client work.

---

## ✨ Features

| Feature | Technology |
|---|---|
| 📧 **Read & prioritize emails** | Gmail API |
| ✍️ **Draft & send email replies** | Gmail API + Gemini AI |
| ✨ **AI-suggested email replies** | Gemini 2.5 Flash |
| 📅 **Schedule & view meetings** | Google Calendar API |
| ✅ **Create & manage tasks** | SQLite (persistent) |
| 💬 **Slack notifications** | Slack Web API |
| 📄 **Chat with PDF documents** | FAISS Vector Search + Gemini Embeddings (Proper RAG) |
| 🌐 **Real-time web search** | DuckDuckGo (no API key needed) |
| 🌤️ **Live weather lookup** | wttr.in (no API key needed) |
| 🎙️ **Audio daily briefing** | Web Speech API |
| ⚡ **Live autonomous activity log** | SQLite + live polling |
| 📊 **Generate executive reports** | Gemini AI + all data sources |
| 🎨 **Premium UI/UX** | Glassmorphism, animated layouts, dynamic chat |
| 🤖 **Natural language interface** | LangGraph ReAct agent |

---

## 🏗️ Architecture

```
React Frontend (port 3000)
    ↕ REST API
FastAPI Backend (port 8000)
    ↕
LangGraph ReAct Agent
    ├── Gemini 2.5 Flash (LLM)
    ├── 13 Tool Functions
    │   ├── Gmail (read, send, draft, prioritize)
    │   ├── Google Calendar (create, view events)
    │   ├── SQLite Tasks (create, list, complete)
    │   ├── Web Search (DuckDuckGo)
    │   ├── Weather (wttr.in)
    │   ├── Slack (send notifications)
    │   ├── Document RAG (FAISS vector store + Gemini Embeddings)
    │   └── Reports (briefings, summaries)
    └── SQLite Database (State)
        ├── tasks
        ├── chat_history
        ├── documents
        └── activity_log
```

---

## Prerequisites

Install these before anything else:

1. **Python 3.10+** → https://python.org/downloads
2. **Node.js 18+** → https://nodejs.org

---

## Step 1 — Get Your API Keys

### A) Gemini API Key (Required)

1. Go to https://aistudio.google.com/app/apikey
2. Click **Create API Key**
3. Copy it — you'll use it in the `.env` file

### B) Gmail OAuth (Required for email + calendar)

1. Go to https://console.cloud.google.com
2. Create or select a project
3. Go to **APIs & Services → Enable APIs** and enable:
   - **Gmail API**
   - **Google Calendar API**
4. Go to **APIs & Services → OAuth consent screen**
   - Choose **External**, fill in an App Name
   - Add your Gmail as a **Test user**
5. Go to **APIs & Services → Credentials**
   - Click **+ Create Credentials → OAuth 2.0 Client ID**
   - Application type: **Web application**
   - Authorized redirect URI: `http://localhost:8000/auth/gmail/callback`
   - Copy the **Client ID** and **Client Secret**

### C) Slack Bot Token (Optional)

Skip this if you don't use Slack. Aria will still work — Slack messages are silently skipped.

1. Go to https://api.slack.com/apps → Create New App
2. Under **OAuth & Permissions** → add bot scopes: `chat:write`, `chat:write.public`
3. Install app and copy the **Bot User OAuth Token** (starts with `xoxb-`)

---

## Step 2 — Setup

### Windows
```
Double-click setup.bat
```

### Mac / Linux
```bash
chmod +x setup.sh && ./setup.sh
```

This automatically installs all Python and Node.js dependencies.

---

## Step 3 — Configure Environment

Open `backend/.env` and fill in your keys:

```env
GEMINI_API_KEY=AIza...your_key...

GMAIL_CLIENT_ID=123456789-abc...googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-...your_secret...
GMAIL_REDIRECT_URI=http://localhost:8000/auth/gmail/callback

SLACK_BOT_TOKEN=xoxb-...your_token...   # Optional
SLACK_DEFAULT_CHANNEL=#general

SECRET_KEY=change_this_to_any_random_string_123
```

---

## Step 4 — Run the App

Open **two terminal windows**:

**Terminal 1 — Backend:**
```
Double-click start_backend.bat    # Windows
# OR
cd backend && source venv/bin/activate && python main.py  # Mac/Linux
```

**Terminal 2 — Frontend:**
```
Double-click start_frontend.bat   # Windows
# OR
cd frontend && npm start           # Mac/Linux
```

Open your browser at **http://localhost:3000**

---

## Step 5 — Connect Gmail

1. Click **"Connect Gmail"** on the Overview page
2. Sign in with your Google account
3. Accept the permissions
4. The sidebar shows **"Gmail Connected" ✅**

The OAuth token is saved to `backend/gmail_token.json` — you only do this once.

---

## How to Use

### 🤖 AI Assistant (Natural Language)
Click **Assistant** in the sidebar. Type anything in plain English:

```
"Read my emails and tell me what's urgent"
"Draft a reply to the email from John about the invoice"
"Schedule a meeting with sarah@company.com tomorrow at 2pm for 1 hour"
"Create a task: Review Q4 budget, high priority, due Friday"
"What's the weather in London?"
"Search the web for latest AI news"
"Give me a daily briefing"
"Generate a weekly executive report"
"Send a Slack message: deployment is done"
```

### 🎙️ Daily Briefing (Dashboard)
Click **"🎙️ Daily Briefing"** on the Overview page. Aria will:
- Fetch the live weather
- Check your calendar
- Review pending tasks
- Read it all out loud to you

### 📄 Knowledge Base (Docs Tab)
Upload any PDF document and chat with it using RAG:
- Click **+ Upload PDF**
- Select a document (contracts, reports, briefs)
- Ask questions: *"Summarize the key clauses"*, *"What are the payment terms?"*

### ⚡ Activity Log
Click the **Activity** tab to see a live timeline of everything Aria has done autonomously — emails sent, tasks created, documents analyzed, meetings scheduled.

### 📧 Emails Tab
Browse your inbox, read full emails, click **Suggest AI Reply** for an instant AI-drafted response, then edit and send.

### 📅 Calendar Tab
View upcoming meetings and create new ones directly.

### ✅ Tasks Tab
Manage your task list with priority levels and due dates.

---

## File Structure

```
ai-executive-assistant/
├── backend/
│   ├── main.py            ← FastAPI server (all 20+ API routes)
│   ├── agent.py           ← LangGraph ReAct agent + 13 tools
│   ├── database.py        ← SQLite (tasks, chat, docs, activity)
│   ├── gmail_service.py   ← Gmail + Calendar API
│   ├── slack_service.py   ← Slack notifications
│   ├── rag_service.py     ← FAISS vector database + Gemini embeddings
│   ├── requirements.txt
│   ├── .env.example       ← Copy this to .env and fill in your keys
│   ├── app.db             ← Auto-created SQLite database
│   └── vector_stores/     ← Auto-created FAISS indices per document
│
├── frontend/
│   ├── src/
│   │   ├── App.js          ← Main layout + navigation
│   │   ├── App.css         ← Premium dark theme + glassmorphism styles
│   │   └── components/
│   │       ├── Dashboard.js   ← Overview + Daily Briefing
│   │       ├── Activity.js    ← Live autonomous activity log
│   │       ├── Chat.js        ← Premium AI assistant chat interface
│   │       ├── Emails.js      ← Email inbox + AI reply suggestions
│   │       ├── Calendar.js    ← Meeting viewer + creator
│   │       ├── Tasks.js       ← Task manager
│   │       └── Docs.js        ← PDF upload + vector RAG chat
│   └── package.json
│
├── setup.bat / setup.sh        ← One-click setup
├── start_backend.bat           ← Start the FastAPI server
└── start_frontend.bat          ← Start the React app
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Main AI agent chat |
| `GET` | `/api/chat/history` | Retrieve chat history |
| `GET` | `/api/briefing` | Generate daily audio briefing |
| `GET` | `/api/activities` | Get activity log |
| `GET` | `/api/emails` | Fetch Gmail inbox |
| `POST` | `/api/emails/send` | Send an email |
| `POST` | `/api/emails/suggest-reply` | AI-suggested email reply |
| `GET` | `/api/calendar/events` | Get upcoming meetings |
| `POST` | `/api/calendar/events` | Create a calendar event |
| `GET` | `/api/tasks` | Get all tasks |
| `POST` | `/api/tasks` | Create a task |
| `PATCH` | `/api/tasks/{id}/complete` | Mark task as done |
| `DELETE` | `/api/tasks/{id}` | Delete a task |
| `GET` | `/api/documents` | List uploaded documents |
| `POST` | `/api/documents/upload` | Upload a PDF |
| `GET` | `/api/dashboard/stats` | Dashboard statistics |
| `GET` | `/auth/gmail/login` | Start Gmail OAuth |
| `GET` | `/auth/gmail/callback` | Gmail OAuth callback |

---

## Troubleshooting

**"Module not found" errors**
→ Run `setup.bat` first. Make sure you're in the venv: `call venv\Scripts\activate`

**"Failed to upload document: No module named PyPDF2"**
→ Run `venv\Scripts\pip.exe install PyPDF2 duckduckgo-search` in the backend folder

**Gmail login fails**
→ Make sure your email is added as a "Test user" in the Google Cloud Console OAuth consent screen

**"redirect_uri_mismatch" error**
→ The redirect URI must be exactly: `http://localhost:8000/auth/gmail/callback`

**Weather not showing in briefing**
→ Make sure the backend has internet access. The `wttr.in` service requires no API key.

**Frontend shows blank / can't connect**
→ Start the backend first (port 8000), then start the frontend

---

## Tech Stack

| Layer | Technology |
|---|---|
| AI Model | Google Gemini 2.5 Flash |
| Agent Framework | LangGraph (ReAct) |
| Backend API | FastAPI + Uvicorn |
| Database | SQLite (via built-in Python) |
| Email & Calendar | Google Gmail & Calendar API |
| Messaging | Slack Web API |
| PDF Parsing | PyPDF2 |
| Vector Database | FAISS (faiss-cpu) |
| Embeddings | Google Gemini Embeddings (`embedding-001`) |
| Web Search | duckduckgo-search |
| Weather | wttr.in (free, no API key) |
| Frontend | React 18 |
| Styling | Custom CSS (glassmorphism dark theme) |
| Audio | Web Speech API (browser built-in) |

---

*Built with ❤️ — Aria is your always-on AI executive.*
