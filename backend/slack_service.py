"""Slack service for sending notifications."""

import os
from typing import Optional


def send_slack_notification(message: str, channel: str = "") -> dict:
    token = os.getenv("SLACK_BOT_TOKEN", "")
    default_channel = os.getenv("SLACK_DEFAULT_CHANNEL", "#general")
    target_channel = channel if channel else default_channel

    if not token or token == "your_slack_bot_token_here":
        # Mock mode - Slack not configured
        print(f"[SLACK MOCK] Channel: {target_channel} | Message: {message}")
        return {"success": True, "channel": target_channel + " (mock mode - configure SLACK_BOT_TOKEN)"}

    try:
        from slack_sdk import WebClient
        client = WebClient(token=token)
        response = client.chat_postMessage(channel=target_channel, text=message)
        return {"success": True, "channel": target_channel, "ts": response["ts"]}
    except Exception as e:
        return {"success": False, "error": str(e)}
