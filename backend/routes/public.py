"""
routes/public.py
------------------
Candidate-facing interview routes. NO LOGIN REQUIRED -- the interview
token in the URL is the only credential. Never expose company_id, other
candidates, or anything beyond what this one candidate needs to take
their own interview.
"""

from datetime import datetime, timezone

from flask import Blueprint, request, jsonify
from bson import ObjectId

from agents.answer_evaluator import evaluate_answers
from utils.db import candidates_collection, jobs_collection
from utils.pipeline_logger import log_pipeline_event

public_bp = Blueprint("public", __name__)


def _job_to_jd_dict(job: dict) -> dict:
    return {
        "title": job.get("title"),
        "seniority": job.get("seniority"),
        "required_skills": job.get("required_skills", []),
        "nice_to_have_skills": job.get("nice_to_have_skills", []),
        "min_experience_years": job.get("min_experience_years"),
        "responsibilities": job.get("responsibilities", []),
        "employment_type": job.get("employment_type"),
        "location": job.get("location"),
    }


def _get_job_for_candidate(candidate: dict):
    job_id = candidate["job_id"]
    return jobs_collection.find_one({"_id": ObjectId(job_id) if isinstance(job_id, str) else job_id})


def _find_valid_invite(token):
    """Returns (candidate, error_response). error_response is None when the
    token is valid, unexpired, and unused."""
    candidate = candidates_collection.find_one({"interview_invite.token": token})
    if not candidate:
        return None, (jsonify({"error": "This interview link is invalid."}), 404)

    invite = candidate.get("interview_invite", {})
    if invite.get("used"):
        return None, (jsonify({"error": "This interview has already been completed."}), 410)

    expires_at = datetime.fromisoformat(invite["expires_at"])
    if datetime.now(timezone.utc) > expires_at:
        return None, (jsonify({"error": "This interview link has expired."}), 410)

    return candidate, None


@public_bp.route("/interview/<token>", methods=["GET"])
def get_public_interview(token):
    candidate, error = _find_valid_invite(token)
    if error:
        return error

    job = _get_job_for_candidate(candidate)
    invite = candidate["interview_invite"]

    return jsonify({
        "candidate_name": candidate["candidate_name"],
        "job_title": job["title"] if job else "this role",
        "interview_questions": candidate["interview_questions"],
        "time_limit_minutes": invite["time_limit_minutes"],
        "expires_at": invite["expires_at"],
    }), 200


@public_bp.route("/interview/<token>/submit", methods=["POST"])
def submit_public_interview(token):
    candidate, error = _find_valid_invite(token)
    if error:
        return error

    job = _get_job_for_candidate(candidate)
    if not job:
        return jsonify({"error": "Associated job not found."}), 404

    body = request.get_json(silent=True) or {}
    qa_pairs = body.get("answers")
    terminated_reason = body.get("terminated_reason")  # "tab_switch" | "time_limit" | None

    if not qa_pairs or not isinstance(qa_pairs, list):
        return jsonify({"error": "answers must be a non-empty list."}), 400

    for pair in qa_pairs:
        pair.setdefault("answer_type", "speech")

    integrity_events = body.get("integrity_events") or {}
    tab_switch_count = int(integrity_events.get("tab_switch", 0) or 0)
    window_blur_count = int(integrity_events.get("window_blur", 0) or 0)
    inactivity_count = int(integrity_events.get("inactivity", 0) or 0)
    multiple_faces_count = int(integrity_events.get("multiple_faces", 0) or 0)
    face_detection_tracked = bool(integrity_events.get("face_detection_tracked", False))

    # Deterministic, rule-based scoring -- not an AI judgment. Weights are
    # intentionally light: a couple of brief tab switches shouldn't tank a
    # score. This surfaces SIGNALS for a recruiter to weigh, not a verdict.
    integrity_score = max(0, 100 - (
        tab_switch_count * 8 + window_blur_count * 5 +
        inactivity_count * 3 + multiple_faces_count * 15
    ))

    integrity_report = {
        "tab_switch_count": tab_switch_count,
        "window_blur_count": window_blur_count,
        "inactivity_count": inactivity_count,
        "multiple_faces_count": multiple_faces_count,
        "face_detection_tracked": face_detection_tracked,
        "score": integrity_score,
    }

    screening_result = {
        "match_score": candidate["match_score"],
        "score_band": candidate["score_band"],
        "matched_skills": candidate["matched_skills"],
        "missing_skills": candidate["missing_skills"],
        "reasoning": candidate.get("reasoning", ""),
    }

    evaluation = evaluate_answers(candidate["candidate_name"], _job_to_jd_dict(job), screening_result, qa_pairs)
    if evaluation is None:
        return jsonify({"error": "Could not evaluate these answers."}), 500

    now = datetime.now(timezone.utc)
    candidates_collection.update_one(
        {"_id": candidate["_id"]},
        {"$set": {
            "interview_answers": qa_pairs,
            "evaluation": evaluation,
            "integrity_report": integrity_report,
            "status": "evaluated",
            "interview_terminated_reason": terminated_reason,
            "interview_invite.used": True,
            "interview_invite.submitted_at": now.isoformat(),
            "updated_at": now,
        }},
    )

    log_pipeline_event(
        company_id=candidate["company_id"],
        job_id=candidate["job_id"],
        candidate_id=str(candidate["_id"]),
        agent_name="answer_evaluator",
        action="evaluated_via_candidate_link",
        details={"terminated_reason": terminated_reason},
    )

    return jsonify({"message": "Your interview has been submitted. The hiring team will be in touch."}), 200