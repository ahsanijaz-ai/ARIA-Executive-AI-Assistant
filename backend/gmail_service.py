"""Gmail service - handles OAuth2 and Gmail API operations."""

import os
import json
import base64
import email as email_lib
from datetime import datetime
from typing import Optional
from pathlib import Path

from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build

SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.compose",
    "https://www.googleapis.com/auth/gmail.modify",
    "https://www.googleapis.com/auth/calendar",
    "https://www.googleapis.com/auth/calendar.events",
]

TOKEN_FILE = Path(__file__).parent / "gmail_token.json"
CREDENTIALS_FILE = Path(__file__).parent / "gmail_credentials.json"


def get_oauth_flow():
    client_config = {
        "web": {
            "client_id": os.getenv("GMAIL_CLIENT_ID"),
            "client_secret": os.getenv("GMAIL_CLIENT_SECRET"),
            "redirect_uris": [os.getenv("GMAIL_REDIRECT_URI", "http://localhost:8000/auth/gmail/callback")],
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
        }
    }
    flow = Flow.from_client_config(client_config, scopes=SCOPES)
    flow.redirect_uri = os.getenv("GMAIL_REDIRECT_URI", "http://localhost:8000/auth/gmail/callback")
    return flow


def get_credentials() -> Optional[Credentials]:
    creds = None
    if TOKEN_FILE.exists():
        creds = Credentials.from_authorized_user_file(str(TOKEN_FILE), SCOPES)
    if creds and creds.expired and creds.refresh_token:
        try:
            creds.refresh(Request())
            with open(TOKEN_FILE, "w") as f:
                f.write(creds.to_json())
        except Exception:
            return None
    return creds if (creds and creds.valid) else None


def save_credentials(creds: Credentials):
    with open(TOKEN_FILE, "w") as f:
        f.write(creds.to_json())


def get_gmail_service():
    creds = get_credentials()
    if not creds:
        return None
    return build("gmail", "v1", credentials=creds)


def get_calendar_service():
    creds = get_credentials()
    if not creds:
        return None
    return build("calendar", "v3", credentials=creds)


def decode_body(payload) -> str:
    """Recursively extract plain text body from Gmail message payload."""
    body = ""
    if payload.get("mimeType") == "text/plain":
        data = payload.get("body", {}).get("data", "")
        if data:
            body = base64.urlsafe_b64decode(data + "==").decode("utf-8", errors="ignore")
    elif payload.get("mimeType", "").startswith("multipart"):
        for part in payload.get("parts", []):
            body += decode_body(part)
    return body


def fetch_emails(max_results: int = 20, label: str = "INBOX"):
    service = get_gmail_service()
    if not service:
        return []

    results = service.users().messages().list(
        userId="me", labelIds=[label], maxResults=max_results
    ).execute()

    messages = results.get("messages", [])
    emails = []

    for msg in messages:
        msg_data = service.users().messages().get(
            userId="me", id=msg["id"], format="full"
        ).execute()

        headers = {h["name"]: h["value"] for h in msg_data["payload"].get("headers", [])}
        body = decode_body(msg_data["payload"])
        snippet = msg_data.get("snippet", "")

        emails.append({
            "id": msg["id"],
            "thread_id": msg_data.get("threadId"),
            "subject": headers.get("Subject", "(no subject)"),
            "from": headers.get("From", ""),
            "to": headers.get("To", ""),
            "date": headers.get("Date", ""),
            "snippet": snippet,
            "body": body[:3000] if body else snippet,
            "labels": msg_data.get("labelIds", []),
            "is_unread": "UNREAD" in msg_data.get("labelIds", []),
        })

    return emails


def send_email(to: str, subject: str, body: str, thread_id: str = None):
    service = get_gmail_service()
    if not service:
        return {"error": "Not authenticated"}

    message = email_lib.message.EmailMessage()
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
    payload = {"raw": raw}
    if thread_id:
        payload["threadId"] = thread_id

    sent = service.users().messages().send(userId="me", body=payload).execute()
    return {"success": True, "message_id": sent["id"]}


def create_calendar_event(summary: str, start: str, end: str, description: str = "", attendees: list = None):
    service = get_calendar_service()
    if not service:
        return {"error": "Not authenticated"}

    if len(start) == 16:
        start += ":00"
    if len(end) == 16:
        end += ":00"

    event = {
        "summary": summary,
        "description": description,
        "start": {"dateTime": start, "timeZone": "Asia/Karachi"},
        "end": {"dateTime": end, "timeZone": "Asia/Karachi"},
    }
    if attendees:
        event["attendees"] = [{"email": a} for a in attendees]

    created = service.events().insert(calendarId="primary", body=event).execute()
    return {"success": True, "event_id": created["id"], "html_link": created.get("htmlLink")}


def get_calendar_events(max_results: int = 10):
    service = get_calendar_service()
    if not service:
        return []

    now = datetime.utcnow().isoformat() + "Z"
    events_result = service.events().list(
        calendarId="primary",
        timeMin=now,
        maxResults=max_results,
        singleEvents=True,
        orderBy="startTime",
    ).execute()

    return events_result.get("items", [])
