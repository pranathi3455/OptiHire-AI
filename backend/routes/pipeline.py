"""
routes/pipeline.py
----------------------
Read-only visibility into what the agent pipeline has been doing:
  GET /               -> recent pipeline events for this company (audit log)
  GET /job/<job_id>   -> events + candidate funnel stats for one job
"""

from datetime import datetime

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required

from utils.db import pipeline_collection, candidates_collection
from utils.auth_helper import get_current_company

pipeline_bp = Blueprint("pipeline", __name__)


def serialize_event(event: dict) -> dict:
    event = dict(event)
    event["_id"] = str(event["_id"])
    if isinstance(event.get("timestamp"), datetime):
        event["timestamp"] = event["timestamp"].isoformat()
    return event


@pipeline_bp.route("/", methods=["GET"])
@jwt_required()
def get_recent_events():
    company = get_current_company()
    limit = min(int(request.args.get("limit", 50)), 200)

    events = list(
        pipeline_collection.find({"company_id": company["company_id"]})
        .sort("timestamp", -1)
        .limit(limit)
    )
    return jsonify({"events": [serialize_event(e) for e in events], "total": len(events)}), 200


@pipeline_bp.route("/job/<job_id>", methods=["GET"])
@jwt_required()
def get_job_pipeline(job_id):
    company = get_current_company()

    events = list(
        pipeline_collection.find({"company_id": company["company_id"], "job_id": job_id})
        .sort("timestamp", -1)
    )

    candidates = list(
        candidates_collection.find({"company_id": company["company_id"], "job_id": job_id})
    )
    status_counts = {}
    for c in candidates:
        status = c.get("status", "unknown")
        status_counts[status] = status_counts.get(status, 0) + 1

    return jsonify({
        "events": [serialize_event(e) for e in events],
        "candidate_funnel": status_counts,
        "total_candidates": len(candidates),
    }), 200
