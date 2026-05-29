import sqlite3
import os
from pathlib import Path

DB_FILE = os.path.join(os.path.dirname(__file__), 'app.db')

def get_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    
    # Create tasks table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            priority TEXT DEFAULT 'medium',
            due_date TEXT,
            notes TEXT,
            status TEXT DEFAULT 'pending',
            created_at TEXT NOT NULL
        )
    ''')
    
    # Create chat history table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    ''')
    
    # Create documents table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            content TEXT NOT NULL,
            uploaded_at TEXT NOT NULL
        )
    ''')
    
    # Create activity log table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS activity_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            action_text TEXT NOT NULL,
            timestamp TEXT NOT NULL
        )
    ''')
    
    conn.commit()
    conn.close()

# Helper functions for Tasks
def get_tasks(status="all"):
    conn = get_connection()
    cursor = conn.cursor()
    if status == "all":
        cursor.execute('SELECT * FROM tasks ORDER BY created_at DESC')
    else:
        cursor.execute('SELECT * FROM tasks WHERE status = ? ORDER BY created_at DESC', (status,))
    tasks = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return tasks

def create_task(title, priority="medium", due_date="", notes="", created_at=""):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO tasks (title, priority, due_date, notes, created_at)
        VALUES (?, ?, ?, ?, ?)
    ''', (title, priority, due_date, notes, created_at))
    conn.commit()
    task_id = cursor.lastrowid
    
    cursor.execute('SELECT * FROM tasks WHERE id = ?', (task_id,))
    task = dict(cursor.fetchone())
    conn.close()
    return task

def complete_task(task_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('UPDATE tasks SET status = ? WHERE id = ?', ('done', task_id))
    conn.commit()
    
    cursor.execute('SELECT * FROM tasks WHERE id = ?', (task_id,))
    row = cursor.fetchone()
    task = dict(row) if row else None
    conn.close()
    return task

def delete_task(task_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM tasks WHERE id = ?', (task_id,))
    success = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return success

# Helper functions for Chat
def add_chat_message(role, content, created_at):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO chat_history (role, content, created_at)
        VALUES (?, ?, ?)
    ''', (role, content, created_at))
    conn.commit()
    conn.close()

def get_chat_history(limit=50):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM chat_history ORDER BY id ASC LIMIT ?', (limit,))
    history = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return history

def clear_chat_history():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM chat_history')
    conn.commit()
    conn.close()

# Helper functions for Documents
def save_document(filename, content, uploaded_at):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO documents (filename, content, uploaded_at)
        VALUES (?, ?, ?)
    ''', (filename, content, uploaded_at))
    conn.commit()
    doc_id = cursor.lastrowid
    
    cursor.execute('SELECT id, filename, uploaded_at FROM documents WHERE id = ?', (doc_id,))
    doc = dict(cursor.fetchone())
    conn.close()
    return doc

def get_document(doc_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM documents WHERE id = ?', (doc_id,))
    row = cursor.fetchone()
    doc = dict(row) if row else None
    conn.close()
    return doc

def get_all_documents():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT id, filename, uploaded_at FROM documents ORDER BY uploaded_at DESC')
    docs = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return docs

# Helper functions for Activity Log
def add_activity_log(action_text, timestamp):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO activity_log (action_text, timestamp)
        VALUES (?, ?)
    ''', (action_text, timestamp))
    conn.commit()
    conn.close()

def get_activity_logs(limit=20):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM activity_log ORDER BY id DESC LIMIT ?', (limit,))
    logs = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return logs

# Initialize DB on import
init_db()
