"""
AI Executive Assistant Agent using LangGraph + Gemini 2.5 Flash.
Implements a ReAct-style agent with tools for email, calendar, tasks, Slack, and reports.
"""

import os
import json
from datetime import datetime
from typing import TypedDict, Annotated, List, Optional
import operator

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage, ToolMessage, BaseMessage
from langchain_core.tools import tool
from langgraph.graph import StateGraph, END
from langgraph.prebuilt import ToolNode

import gmail_service as gmail
from slack_service import send_slack_notification

import database as db


# ─── Tools ──────────────────────────────────────────────────────────

@tool
def read_emails(max_results: int = 15) -> str:
    """Read recent emails from Gmail inbox. Returns subjects, senders, and snippets."""
    emails = gmail.fetch_emails(max_results=max_results)
    if not emails:
        return "No emails found or not authenticated."
    lines = []
    for i, e in enumerate(emails, 1):
        unread = "🔴 UNREAD" if e["is_unread"] else "✅ read"
        lines.append(
            f"{i}. [{unread}] From: {e['from']}\n"
            f"   Subject: {e['subject']}\n"
            f"   Date: {e['date']}\n"
            f"   Preview: {e['snippet'][:200]}\n"
            f"   ID: {e['id']}"
        )
    return "\n\n".join(lines)


@tool
def get_email_details(email_id: str) -> str:
    """Get full body of a specific email by its ID."""
    emails = gmail.fetch_emails(max_results=50)
    for e in emails:
        if e["id"] == email_id:
            return (
                f"From: {e['from']}\nTo: {e['to']}\n"
                f"Subject: {e['subject']}\nDate: {e['date']}\n\n"
                f"Body:\n{e['body']}"
            )
    return f"Email with ID {email_id} not found."


@tool
def draft_email_reply(to: str, subject: str, body: str, thread_id: str = "") -> str:
    """Draft and send an email reply. Use this after writing a thoughtful reply."""
    result = gmail.send_email(
        to=to,
        subject=subject,
        body=body,
        thread_id=thread_id if thread_id else None,
    )
    if result.get("success"):
        ts = datetime.now().isoformat()
        db.add_activity_log(f"✉️ Aria drafted email reply to {to}", ts)
        return f"✅ Email sent successfully to {to}. Message ID: {result['message_id']}"
    return f"❌ Failed to send email: {result.get('error', 'Unknown error')}"


@tool
def prioritize_emails() -> str:
    """Analyze inbox and return emails prioritized by urgency and importance."""
    emails = gmail.fetch_emails(max_results=20)
    if not emails:
        return "No emails to prioritize."
    
    urgent, important, normal = [], [], []
    urgent_keywords = ["urgent", "asap", "immediately", "critical", "emergency", "deadline"]
    important_keywords = ["meeting", "invoice", "payment", "contract", "proposal", "project", "client"]
    
    for e in emails:
        text = (e["subject"] + " " + e["snippet"]).lower()
        if any(k in text for k in urgent_keywords) or e["is_unread"]:
            urgent.append(e)
        elif any(k in text for k in important_keywords):
            important.append(e)
        else:
            normal.append(e)
    
    output = []
    if urgent:
        output.append("🔴 HIGH PRIORITY:")
        for e in urgent[:5]:
            output.append(f"  • {e['subject']} — from {e['from']}")
    if important:
        output.append("\n🟡 MEDIUM PRIORITY:")
        for e in important[:5]:
            output.append(f"  • {e['subject']} — from {e['from']}")
    if normal:
        output.append("\n🟢 NORMAL:")
        for e in normal[:5]:
            output.append(f"  • {e['subject']} — from {e['from']}")
    
    return "\n".join(output)


@tool
def schedule_meeting(summary: str, start_datetime: str, end_datetime: str, description: str = "", attendees: str = "") -> str:
    """
    Schedule a meeting on Google Calendar.
    start_datetime and end_datetime must be ISO 8601 format: e.g. 2025-01-15T10:00:00
    attendees should be a comma-separated list of email addresses.
    """
    attendee_list = [a.strip() for a in attendees.split(",") if a.strip()] if attendees else []
    result = gmail.create_calendar_event(
        summary=summary,
        start=start_datetime,
        end=end_datetime,
        description=description,
        attendees=attendee_list,
    )
    if result.get("success"):
        ts = datetime.now().isoformat()
        db.add_activity_log(f"📅 Aria scheduled meeting: {summary}", ts)
        return f"✅ Meeting '{summary}' scheduled!\nEvent link: {result.get('html_link', 'N/A')}"
    return f"❌ Failed to schedule meeting: {result.get('error')}"


@tool
def get_upcoming_meetings(max_results: int = 10) -> str:
    """Get upcoming meetings from Google Calendar."""
    events = gmail.get_calendar_events(max_results=max_results)
    if not events:
        return "No upcoming meetings found."
    lines = ["📅 Upcoming Meetings:"]
    for ev in events:
        start = ev["start"].get("dateTime", ev["start"].get("date", ""))
        lines.append(f"  • {ev.get('summary', 'Untitled')} — {start}")
    return "\n".join(lines)


@tool
def create_task(title: str, priority: str = "medium", due_date: str = "", notes: str = "") -> str:
    """Create a task/to-do item. Priority can be: low, medium, high, urgent."""
    created_at = datetime.now().isoformat()
    task = db.create_task(
        title=title,
        priority=priority,
        due_date=due_date,
        notes=notes,
        created_at=created_at
    )
    db.add_activity_log(f"📋 Aria created task: {title}", created_at)
    return f"✅ Task #{task['id']} created: '{title}' [{priority} priority]"


@tool
def list_tasks(status: str = "all") -> str:
    """List all tasks. Status can be: all, pending, done."""
    tasks = db.get_tasks(status)
    if not tasks:
        return f"No {status} tasks found."
    
    icons = {"urgent": "🔴", "high": "🟠", "medium": "🟡", "low": "🟢"}
    status_icon = {"pending": "⏳", "done": "✅"}
    lines = [f"📋 Tasks ({len(tasks)} total):"]
    for t in tasks:
        p_icon = icons.get(t["priority"], "⚪")
        s_icon = status_icon.get(t["status"], "❓")
        due = f" | Due: {t['due_date']}" if t["due_date"] else ""
        lines.append(f"  {s_icon} #{t['id']} {p_icon} {t['title']}{due}")
    return "\n".join(lines)


@tool
def complete_task(task_id: int) -> str:
    """Mark a task as completed by its ID."""
    task = db.complete_task(task_id)
    if task:
        return f"✅ Task #{task_id} '{task['title']}' marked as complete!"
    return f"Task #{task_id} not found."


@tool
def send_slack_message(message: str, channel: str = "") -> str:
    """Send a notification or message to Slack."""
    result = send_slack_notification(message, channel)
    if result.get("success"):
        return f"✅ Slack message sent to {result.get('channel', channel)}"
    return f"❌ Slack message failed: {result.get('error')}"


@tool
def summarize_document(text: str) -> str:
    """Summarize a long document or text. Paste the document content as 'text'."""
    # This tool's output feeds back into the LLM naturally
    if len(text) < 50:
        return "Text too short to summarize."
    return f"[Document of {len(text)} characters ready for summarization. The AI will now process it.]"


@tool
def generate_report(report_type: str, period: str = "today") -> str:
    """
    Generate an executive report. 
    report_type: 'email_summary', 'task_summary', 'daily_briefing', 'weekly_digest'
    period: 'today', 'this_week', 'this_month'
    """
    report_parts = []
    report_parts.append(f"📊 {report_type.replace('_', ' ').title()} — {period.replace('_', ' ').title()}")
    report_parts.append(f"Generated: {datetime.now().strftime('%B %d, %Y at %H:%M')}\n")

    # Email stats
    emails = gmail.fetch_emails(max_results=20)
    unread = sum(1 for e in emails if e["is_unread"])
    report_parts.append(f"📧 Email Activity:\n  Total emails: {len(emails)}\n  Unread: {unread}")

    # Task stats
    tasks = db.get_tasks()
    pending = sum(1 for t in tasks if t["status"] == "pending")
    done = sum(1 for t in tasks if t["status"] == "done")
    report_parts.append(f"\n📋 Task Summary:\n  Pending: {pending}\n  Completed: {done}")

    # Calendar
    events = gmail.get_calendar_events(max_results=5)
    report_parts.append(f"\n📅 Upcoming Events: {len(events)} scheduled")

    return "\n".join(report_parts)


@tool
def search_web(query: str, max_results: int = 5) -> str:
    """Search the web for real-time information. Use this to fetch news, weather, stock prices, or current events."""
    try:
        from duckduckgo_search import DDGS
        results = DDGS().text(query, max_results=max_results)
        if not results:
            return "No results found."
        lines = []
        for i, r in enumerate(results, 1):
            lines.append(f"{i}. {r['title']}\\n   {r['body']}\\n   URL: {r['href']}")
        return "\\n\\n".join(lines)
    except Exception as e:
        return f"Web search failed: {str(e)}"

@tool
def get_weather(location: str) -> str:
    """Get the current weather for a specific city or location (e.g. 'New York', 'London')."""
    try:
        import httpx
        url = f"https://wttr.in/{location}?format=3"
        response = httpx.get(url, timeout=5.0)
        if response.status_code == 200:
            return response.text.strip()
        return f"Could not fetch weather for {location}."
    except Exception as e:
        return f"Weather fetch failed: {str(e)}"

# ─── Agent State ────────────────────────────────────────────────────

class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], operator.add]


# ─── Build LangGraph Agent ──────────────────────────────────────────

ALL_TOOLS = [
    read_emails, get_email_details, draft_email_reply, prioritize_emails,
    schedule_meeting, get_upcoming_meetings,
    create_task, list_tasks, complete_task,
    send_slack_message, summarize_document, generate_report, search_web,
    get_weather,
]

SYSTEM_PROMPT = """You are an elite AI Executive Assistant for a busy founder/business owner.
You are sharp, efficient, and always professional. You proactively manage emails, calendar, tasks, Slack, and reporting.

Your capabilities:
- Read, prioritize, and draft email replies (Gmail)
- Schedule and view calendar meetings (Google Calendar)
- Create and manage tasks with priorities
- Send Slack notifications
- Search the web for real-time information using DuckDuckGo
- Get real-time weather using the weather tool
- Summarize documents
- Generate executive reports and briefings

Guidelines:
- Always be concise and action-oriented
- When asked to handle emails, first read them, then prioritize
- Before scheduling meetings, check for conflicts
- Create tasks automatically when you identify action items
- Use emojis sparingly to improve readability
- Format responses cleanly with clear sections
- Today's date is: {date}
""".format(date=datetime.now().strftime("%A, %B %d, %Y"))


def build_agent():
    llm = ChatGoogleGenerativeAI(
        model="gemini-2.5-flash",
        google_api_key=os.getenv("GEMINI_API_KEY"),
        temperature=0.3,
    )
    llm_with_tools = llm.bind_tools(ALL_TOOLS)

    def call_model(state: AgentState):
        messages = [SystemMessage(content=SYSTEM_PROMPT)] + state["messages"]
        response = llm_with_tools.invoke(messages)
        return {"messages": [response]}

    def should_continue(state: AgentState):
        last = state["messages"][-1]
        if hasattr(last, "tool_calls") and last.tool_calls:
            return "tools"
        return END

    tool_node = ToolNode(ALL_TOOLS)

    graph = StateGraph(AgentState)
    graph.add_node("agent", call_model)
    graph.add_node("tools", tool_node)
    graph.set_entry_point("agent")
    graph.add_conditional_edges("agent", should_continue)
    graph.add_edge("tools", "agent")

    return graph.compile()


# Singleton agent
_agent = None

def get_agent():
    global _agent
    if _agent is None:
        _agent = build_agent()
    return _agent


def run_agent(user_message: str, history: list = None, doc_text: str = None) -> str:
    """Run the agent with a user message, optional history, and optional document context."""
    agent = get_agent()
    
    messages = []
    if history:
        for h in history:
            if h["role"] == "user":
                messages.append(HumanMessage(content=h["content"]))
            elif h["role"] == "assistant":
                messages.append(AIMessage(content=h["content"]))
    
    if doc_text:
        user_message = (
            f"RETRIEVED DOCUMENT CONTEXT (most relevant excerpts):\n\n"
            f"{doc_text}\n\n"
            f"---\n"
            f"USER QUESTION: {user_message}\n\n"
            f"Answer based only on the document context above. If the answer is not in the context, say so."
        )
        
    messages.append(HumanMessage(content=user_message))
    
    result = agent.invoke({"messages": messages})
    
    last_msg = result["messages"][-1]
    return last_msg.content if hasattr(last_msg, "content") else str(last_msg)
