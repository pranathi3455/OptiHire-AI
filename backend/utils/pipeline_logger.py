"""
utils/pipeline_logger.py
----------------------------
Writes a small audit-log entry into pipeline_collection every time an
agent does something to a job or candidate — which agent ran, when, and
what happened. Not required for the app to function; purely for
debugging and analytics later ("show me everything that happened to
this candidate").
"""

from datetime import datetime, timezone
from utils.db import pipeline_collection


def log_pipeline_event(
    company_id: str,
    job_id: str,
    candidate_id: str,
    agent_name: str,
    action: str,
    details: dict = None,
) -> None:
    pipeline_collection.insert_one({
        "company_id": company_id,
        "job_id": job_id,
        "candidate_id": candidate_id,
        "agent_name": agent_name,
        "action": action,
        "details": details or {},
        "timestamp": datetime.now(timezone.utc),
    })
