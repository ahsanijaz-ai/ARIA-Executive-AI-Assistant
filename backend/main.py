"""
AI Executive Assistant - FastAPI Backend
"""

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException, BackgroundTasks, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import uvicorn

import gmail_service as gmail
from agent import run_agent
import database as db
from slack_service import send_slack_notification
import rag_service as rag

app = FastAPI(
    title="ARIA — AI Executive Assistant",
    description="An autonomous AI agent for busy founders. Built with LangGraph, Gemini 2.5 Flash, FastAPI, and React.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Models ─────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    message: str
    history: Optional[List[dict]] = []
    document_id: Optional[int] = None


class EmailSend(BaseModel):
    to: str
    subject: str
    body: str
    thread_id: Optional[str] = None


class EmailSuggestRequest(BaseModel):
    subject: str
    body: str
    sender: str


class MeetingCreate(BaseModel):
    summary: str
    start_datetime: str
    end_datetime: str
    description: Optional[str] = ""
    attendees: Optional[List[str]] = []


class TaskCreate(BaseModel):
    title: str
    priority: Optional[str] = "medium"
    due_date: Optional[str] = ""
    notes: Optional[str] = ""


class SlackMsg(BaseModel):
    message: str
    channel: Optional[str] = ""


# ─── Auth Routes ─────────────────────────────────────────────────────

@app.get("/auth/gmail/status")
def gmail_auth_status():
    creds = gmail.get_credentials()
    return {"authenticated": creds is not None}


@app.get("/auth/gmail/login")
def gmail_login():
    flow = gmail.get_oauth_flow()
    auth_url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )
    return {"auth_url": auth_url}


@app.get("/auth/gmail/callback")
def gmail_callback(code: str, state: str = ""):
    try:
        flow = gmail.get_oauth_flow()
        flow.fetch_token(code=code)
        gmail.save_credentials(flow.credentials)
        # Redirect to frontend
        from fastapi.responses import RedirectResponse
        return RedirectResponse(url="http://localhost:3000?auth=success")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─── AI Chat ────────────────────────────────────────────────────────

@app.get("/api/chat/history")
def get_chat_history():
    history = db.get_chat_history()
    return {"history": history}

@app.delete("/api/chat/history")
def clear_chat_history():
    db.clear_chat_history()
    return {"cleared": True}

@app.post("/api/chat")
async def chat(payload: ChatMessage):
    try:
        created_at = __import__("datetime").datetime.now().isoformat()
        db.add_chat_message("user", payload.message, created_at)
        
        doc_text = None
        if payload.document_id:
            # Use proper RAG retrieval if vector store exists
            if rag.vector_store_exists(payload.document_id):
                doc_text = rag.retrieve_context(payload.document_id, payload.message)
            else:
                # Fallback: fetch full text from DB (e.g., older docs without vector store)
                doc = db.get_document(payload.document_id)
                if doc:
                    doc_text = doc["content"][:8000]  # hard cap to avoid token overflow
        
        response = run_agent(payload.message, payload.history, doc_text)
        
        resp_time = __import__("datetime").datetime.now().isoformat()
        db.add_chat_message("assistant", response, resp_time)
        return {"response": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Documents ────────────────────────────────────────────────────────

@app.get("/api/documents")
def get_documents():
    docs = db.get_all_documents()
    return {"documents": docs}

@app.post("/api/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    try:
        import PyPDF2
        from io import BytesIO
        
        contents = await file.read()
        reader = PyPDF2.PdfReader(BytesIO(contents))
        text = ""
        for page in reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted + "\n"
        
        if not text.strip():
            raise HTTPException(
                status_code=400,
                detail="Could not extract text from this PDF. It may be a scanned image PDF."
            )
            
        uploaded_at = __import__("datetime").datetime.now().isoformat()
        doc = db.save_document(file.filename, text, uploaded_at)
        
        # Build FAISS vector store for proper RAG
        num_chunks = rag.build_vector_store(doc["id"], text)
        
        db.add_activity_log(f"📄 Analyzed document: {file.filename} ({num_chunks} chunks indexed)", uploaded_at)
        return {**doc, "chunks": num_chunks}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─── Activity Log & Briefing ──────────────────────────────────────────

@app.get("/api/activities")
def get_activities():
    logs = db.get_activity_logs()
    return {"activities": logs}

@app.get("/api/briefing")
def get_daily_briefing():
    try:
        from agent import run_agent
        prompt = (
            "Generate a concise, friendly 'Daily Executive Briefing' meant to be spoken aloud. "
            "Start with a friendly 'Good morning, Boss' or similar. "
            "Use the get_weather tool to fetch the weather in a major city like New York or the user's implicit location, "
            "check today's upcoming meetings, and check pending tasks. "
            "Keep it under 150 words. Do NOT use markdown like asterisks or hashtags because it will be read by a text-to-speech engine."
        )
        briefing = run_agent(prompt)
        timestamp = __import__("datetime").datetime.now().isoformat()
        db.add_activity_log("🎙️ Generated Daily Executive Briefing", timestamp)
        return {"briefing": briefing}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ─── Email Routes ────────────────────────────────────────────────────

@app.get("/api/emails")
def get_emails(limit: int = 20):
    emails = gmail.fetch_emails(max_results=limit)
    return {"emails": emails, "total": len(emails)}


@app.post("/api/emails/send")
def send_email(payload: EmailSend):
    try:
        from gmail_service import send_email
        result = send_email(
            to=payload.to,
            subject=payload.subject,
            body=payload.body,
            thread_id=payload.thread_id
        )
        if result.get("success"):
            ts = __import__("datetime").datetime.now().isoformat()
            db.add_activity_log(f"✉️ Sent email to {payload.to}", ts)
            return {"status": "success", "message_id": result["message_id"]}
        else:
            raise HTTPException(status_code=400, detail=result.get("error"))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/emails/suggest-reply")
async def suggest_email_reply(payload: EmailSuggestRequest):
    try:
        from langchain_google_genai import ChatGoogleGenerativeAI
        from langchain_core.messages import HumanMessage, SystemMessage
        
        llm = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=os.getenv("GEMINI_API_KEY"),
            temperature=0.7,
        )
        
        sys_msg = "You are an elite AI Executive Assistant. Draft a professional, concise, and polite email reply to the following email. Only output the exact body of the reply, do not include a subject line."
        usr_msg = f"From: {payload.sender}\\nSubject: {payload.subject}\\nBody: {payload.body}\\n\\nDraft a reply:"
        
        response = llm.invoke([SystemMessage(content=sys_msg), HumanMessage(content=usr_msg)])
        return {"suggested_reply": response.content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Calendar Routes ─────────────────────────────────────────────────

@app.get("/api/calendar/events")
def get_events(limit: int = 10):
    events = gmail.get_calendar_events(max_results=limit)
    return {"events": events}


@app.post("/api/calendar/events")
def create_event(payload: MeetingCreate):
    result = gmail.create_calendar_event(
        summary=payload.summary,
        start=payload.start_datetime,
        end=payload.end_datetime,
        description=payload.description,
        attendees=payload.attendees,
    )
    return result


# ─── Task Routes ─────────────────────────────────────────────────────

@app.get("/api/tasks")
def get_tasks():
    tasks = db.get_tasks()
    return {"tasks": tasks}


@app.post("/api/tasks")
def create_task(payload: TaskCreate):
    created_at = __import__("datetime").datetime.now().isoformat()
    task = db.create_task(
        title=payload.title,
        priority=payload.priority,
        due_date=payload.due_date,
        notes=payload.notes,
        created_at=created_at
    )
    return task


@app.patch("/api/tasks/{task_id}/complete")
def complete_task(task_id: int):
    task = db.complete_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int):
    success = db.delete_task(task_id)
    if not success:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"deleted": True}


# ─── Slack Routes ────────────────────────────────────────────────────

@app.post("/api/slack/send")
def slack_send(payload: SlackMsg):
    result = send_slack_notification(payload.message, payload.channel)
    return result


# ─── Dashboard Stats ─────────────────────────────────────────────────

@app.get("/api/dashboard/stats")
def dashboard_stats():
    emails = gmail.fetch_emails(max_results=20)
    events = gmail.get_calendar_events(max_results=5)
    unread = sum(1 for e in emails if e["is_unread"])
    tasks = db.get_tasks()
    pending_tasks = sum(1 for t in tasks if t["status"] == "pending")

    return {
        "emails": {"total": len(emails), "unread": unread},
        "meetings": {"upcoming": len(events)},
        "tasks": {"pending": pending_tasks, "total": len(tasks)},
        "authenticated": gmail.get_credentials() is not None,
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
