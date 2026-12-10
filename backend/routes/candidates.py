"""
routes/candidates.py
------------------------
Candidate lifecycle endpoints:
  POST /                          -> upload a resume, screen it against a job (Agent 2), save it
  GET  /                          -> list candidates (optionally ?job_id=...), sorted by match_score
  GET  /<candidate_id>            -> fetch one candidate
  POST /<candidate_id>/questions  -> generate interview questions for this candidate (Agent 3)
  POST /<candidate_id>/email      -> send the shortlist email to this candidate (Agent 4)

Every read/write is scoped to the logged-in company's company_id, same
multi-tenancy rule as jobs.py.
"""

from datetime import datetime, timezone, timedelta

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from bson import ObjectId
from bson.errors import InvalidId
import os
from agents.resume_screener import screen_resume
from agents.question_generator import generate_interview_questions
from agents.email_sender import generate_email_content, generate_rejection_email_content, send_email
from utils.file_extractor import extract_text_from_file
from utils.db import candidates_collection, jobs_collection
from utils.auth_helper import get_current_company
from utils.pipeline_logger import log_pipeline_event
import secrets
import uuid
from agents.scheduler import decide_next_step, generate_notification_email
from agents.interview_invite import generate_invite_email
from agents.offer_email import generate_offer_email
from agents.interview_scheduling_email import (
    generate_slot_proposal_email,
    generate_slot_confirmed_email,
    generate_reminder_email,
    generate_reschedule_email,
)
from agents.risk_detector import detect_hiring_risks

candidates_bp = Blueprint("candidates", __name__)

INTERVIEW_TIME_LIMIT_MINUTES = 20
INTERVIEW_LINK_VALID_DAYS = 2
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
def serialize_candidate(candidate: dict) -> dict:
    candidate = dict(candidate)
    candidate["_id"] = str(candidate["_id"])
    for field in ("created_at", "updated_at"):
        if field in candidate and isinstance(candidate[field], datetime):
            candidate[field] = candidate[field].isoformat()
    return candidate


def _get_job_or_none(job_id: str, company_id: str):
    try:
        object_id = ObjectId(job_id)
    except InvalidId:
        return None
    return jobs_collection.find_one({"_id": object_id, "company_id": company_id})

def _job_to_jd_dict(job: dict) -> dict:
    """
    Strips a raw MongoDB job document down to just the JD fields the
    agents expect (same shape as Agent 1's output) — removes ObjectId
    and datetime fields that json.dumps() inside the agents can't handle.
    """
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


def _get_candidate_or_none(candidate_id: str, company_id: str):
    try:
        object_id = ObjectId(candidate_id)
    except InvalidId:
        return None, None
    candidate = candidates_collection.find_one({"_id": object_id, "company_id": company_id})
    return candidate, object_id


@candidates_bp.route("/", methods=["POST"])
@jwt_required()
def create_candidate():
    company = get_current_company()

    # Accept either multipart form data (file upload) or plain JSON (pasted resume text)
    json_body = request.get_json(silent=True) or {}
    job_id = request.form.get("job_id") or json_body.get("job_id")
    candidate_name = request.form.get("candidate_name") or json_body.get("candidate_name")
    candidate_email = request.form.get("candidate_email") or json_body.get("candidate_email")
    source = request.form.get("source") or json_body.get("source") or "Unknown"

    if not job_id or not candidate_name or not candidate_email:
        return jsonify({"error": "job_id, candidate_name, and candidate_email are all required."}), 400

    job = _get_job_or_none(job_id, company["company_id"])
    if not job:
        return jsonify({"error": "Job not found."}), 404

    resume_text = None
    if "file" in request.files:
        extraction = extract_text_from_file(request.files["file"])
        if not extraction["success"]:
            return jsonify({"error": extraction["error"]}), 400
        resume_text = extraction["text"]
    elif request.is_json:
        resume_text = (request.get_json().get("resume_text") or "").strip()

    if not resume_text:
        return jsonify({"error": "Provide either a resume file or resume_text."}), 400

    screening = screen_resume(resume_text, _job_to_jd_dict(job))
    if screening is None:
        return jsonify({"error": "Could not screen this resume. Please try again."}), 500

    now = datetime.now(timezone.utc)
    candidate_doc = {
        "company_id": company["company_id"],
        "job_id": job_id,
        "candidate_name": candidate_name,
        "candidate_email": candidate_email,
        "match_score": screening["match_score"],
        "score_band": screening["score_band"],
        "matched_skills": screening["matched_skills"],
        "missing_skills": screening["missing_skills"],
        "recommendation": screening["recommendation"],
        "reasoning": screening["reasoning"],
        "candidate_experience_years": screening.get("candidate_experience_years"),
        "source": source,
        "status": "screened",
        "interview_questions": None,
        "email_sent": False,
        "resume_text": resume_text,
        "created_at": now,
        "updated_at": now,
    }
    inserted = candidates_collection.insert_one(candidate_doc)
    candidate_doc["_id"] = inserted.inserted_id

    jobs_collection.update_one({"_id": job["_id"]}, {"$inc": {"candidates_count": 1}})

    log_pipeline_event(
        company_id=company["company_id"],
        job_id=job_id,
        candidate_id=str(inserted.inserted_id),
        agent_name="resume_screener",
        action="screened",
        details={"match_score": screening["match_score"], "recommendation": screening["recommendation"]},
    )

    return jsonify({
        "message": "Candidate screened successfully",
        "candidate": serialize_candidate(candidate_doc),
    }), 201


@candidates_bp.route("/", methods=["GET"])
@jwt_required()
def get_candidates():
    company = get_current_company()
    query = {"company_id": company["company_id"]}

    job_id = request.args.get("job_id")
    if job_id:
        query["job_id"] = job_id

    candidates = list(candidates_collection.find(query).sort("match_score", -1))
    return jsonify({
        "candidates": [serialize_candidate(c) for c in candidates],
        "total": len(candidates),
    }), 200


@candidates_bp.route("/<candidate_id>", methods=["GET"])
@jwt_required()
def get_candidate(candidate_id):
    company = get_current_company()
    candidate, _ = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404
    return jsonify(serialize_candidate(candidate)), 200


CAREER_FIT_JOB_CAP = 20


@candidates_bp.route("/<candidate_id>/career-fit", methods=["GET"])
@jwt_required()
def get_career_fit(candidate_id):
    """Talent Re-Matching: re-screens this ONE candidate's real resume
    against every other active job at the company, reusing the real
    Resume Screener (Agent 2) -- genuine scores, not a guess. Surfaces
    whether a candidate might actually fit a different open role better
    than the one they originally applied to."""
    from agents.resume_screener import screen_resume  # local import avoids circular import

    company = get_current_company()
    candidate, _ = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404
    if not candidate.get("resume_text"):
        return jsonify({"error": "No resume text on file for this candidate."}), 400

    jobs = list(
        jobs_collection.find({"company_id": company["company_id"], "status": "active"})
        .sort("created_at", -1)
        .limit(CAREER_FIT_JOB_CAP)
    )

    results = []
    for job in jobs:
        screening = screen_resume(candidate["resume_text"], _job_to_jd_dict(job))
        if not screening:
            continue
        results.append({
            "job_id": str(job["_id"]),
            "job_title": job.get("title"),
            "match_score": screening["match_score"],
            "score_band": screening["score_band"],
            "recommendation": screening["recommendation"],
            "is_original_job": str(job["_id"]) == candidate["job_id"],
        })

    results.sort(key=lambda r: r["match_score"], reverse=True)

    best_fit = results[0] if results else None
    better_fit_elsewhere = (
        best_fit is not None and not best_fit["is_original_job"]
        and best_fit["match_score"] > next((r["match_score"] for r in results if r["is_original_job"]), 0)
    )

    return jsonify({
        "fits": results,
        "jobs_scanned": len(jobs),
        "scan_capped": len(jobs) == CAREER_FIT_JOB_CAP,
        "better_fit_elsewhere": better_fit_elsewhere,
    }), 200


@candidates_bp.route("/<candidate_id>/risk-check", methods=["POST"])
@jwt_required()
def generate_questions_for_candidate(candidate_id):
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    screening_result = {
        "match_score": candidate["match_score"],
        "score_band": candidate["score_band"],
        "matched_skills": candidate["matched_skills"],
        "missing_skills": candidate["missing_skills"],
        "reasoning": candidate.get("reasoning", ""),
        "recommendation": candidate["recommendation"],
    }

    questions = generate_interview_questions(candidate["candidate_name"], _job_to_jd_dict(job), screening_result)
    if questions is None:
        return jsonify({"error": "Could not generate questions. Please try again."}), 500

    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {
            "interview_questions": questions,
            "status": "questions_generated",
            "updated_at": datetime.now(timezone.utc),
        }},
    )

    log_pipeline_event(
        company_id=company["company_id"],
        job_id=candidate["job_id"],
        candidate_id=candidate_id,
        agent_name="question_generator",
        action="questions_generated",
        details={"total_questions": questions.get("total_questions")},
    )

    return jsonify({"message": "Questions generated", "interview_questions": questions}), 200


@candidates_bp.route("/<candidate_id>/email", methods=["POST"])
@jwt_required()
def send_shortlist_email(candidate_id):
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    if candidate.get("email_sent"):
        return jsonify({"error": "An email has already been sent to this candidate."}), 409

    is_rejected = candidate.get("recommendation") == "Reject"

    if is_rejected:
        content = generate_rejection_email_content(candidate["candidate_name"], job["title"], company["company_name"])
    else:
        content = generate_email_content(candidate["candidate_name"], job["title"], company["company_name"])

    if content is None:
        return jsonify({"error": "Could not generate the email. Please try again."}), 500

    result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
    if result is None:
        return jsonify({"error": "Email generated but delivery failed."}), 502

    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {
            "email_sent": True,
            "status": "rejected" if is_rejected else "invited",
            "updated_at": datetime.now(timezone.utc),
        }},
    )

    log_pipeline_event(
        company_id=company["company_id"],
        job_id=candidate["job_id"],
        candidate_id=candidate_id,
        agent_name="email_sender",
        action="shortlist_email_sent",
        details={"candidate_email": candidate["candidate_email"]},
    )

    return jsonify({"message": "Shortlist email sent", "email": content}), 200

@candidates_bp.route("/<candidate_id>/interview-invite", methods=["POST"])
@jwt_required()
def generate_interview_invite(candidate_id):
    """Generates a fresh candidate-facing interview link + email preview.
    Does NOT send the email yet -- that's a separate confirm step."""
    try:
        company = get_current_company()
        candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
        if not candidate:
            return jsonify({"error": "Candidate not found"}), 404

        job = _get_job_or_none(candidate["job_id"], company["company_id"])
        if not job:
            return jsonify({"error": "Associated job not found"}), 404

        if not candidate.get("interview_questions"):
            return jsonify({"error": "Generate interview questions before creating an interview link."}), 400

        now = datetime.now(timezone.utc)
        existing_invite = candidate.get("interview_invite")

        if existing_invite and not existing_invite.get("used"):
            existing_expires_at = datetime.fromisoformat(existing_invite["expires_at"])
            if now < existing_expires_at:
                interview_link = f"{FRONTEND_ORIGIN}/interview/{existing_invite['token']}"
                return jsonify({
                    "message": "Interview invite already exists",
                    "interview_link": interview_link,
                    "expires_at": existing_invite["expires_at"],
                    "time_limit_minutes": existing_invite["time_limit_minutes"],
                    "email": {"subject": existing_invite["email_subject"], "body": existing_invite["email_body"]},
                }), 200

        token = secrets.token_urlsafe(24)
        expires_at = now + timedelta(days=INTERVIEW_LINK_VALID_DAYS)
        interview_link = f"{FRONTEND_ORIGIN}/interview/{token}"
        email_content = generate_invite_email(
            candidate["candidate_name"],
            job["title"],
            company["company_name"],
            interview_link,
            INTERVIEW_TIME_LIMIT_MINUTES,
            expires_at.strftime("%B %d, %Y at %I:%M %p UTC"),
        )
        if email_content is None:
            return jsonify({"error": "Could not generate the invite email. Please try again."}), 500

        invite = {
            "token": token,
            "created_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "time_limit_minutes": INTERVIEW_TIME_LIMIT_MINUTES,
            "email_subject": email_content["subject"],
            "email_body": email_content["body"],
            "sent": False,
            "sent_at": None,
            "used": False,
            "started_at": None,
        }

        candidates_collection.update_one(
            {"_id": object_id},
            {"$set": {"interview_invite": invite, "updated_at": now}},
        )

        return jsonify({
            "message": "Interview invite generated",
            "interview_link": interview_link,
            "expires_at": invite["expires_at"],
            "time_limit_minutes": INTERVIEW_TIME_LIMIT_MINUTES,
            "email": {"subject": invite["email_subject"], "body": invite["email_body"]},
        }), 200

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Unexpected error generating the interview invite: {e}"}), 500


@candidates_bp.route("/<candidate_id>/interview-invite/send", methods=["POST"])
@jwt_required()
def send_interview_invite(candidate_id):
    """Sends the previously-generated invite email as-is (same content the
    recruiter previewed -- never silently regenerated)."""
    try:
        company = get_current_company()
        candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
        if not candidate:
            return jsonify({"error": "Candidate not found"}), 404

        invite = candidate.get("interview_invite")
        if not invite:
            return jsonify({"error": "Generate the interview invite first."}), 400
        if invite.get("sent"):
            return jsonify({"error": "This interview invite has already been sent."}), 409

        result = send_email(candidate["candidate_email"], invite["email_subject"], invite["email_body"], company["company_name"])
        if result is None:
            return jsonify({"error": "Email delivery failed."}), 502

        candidates_collection.update_one(
            {"_id": object_id},
            {"$set": {
                "interview_invite.sent": True,
                "interview_invite.sent_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc),
            }},
        )

        log_pipeline_event(
            company_id=company["company_id"],
            job_id=candidate["job_id"],
            candidate_id=candidate_id,
            agent_name="interview_invite",
            action="sent",
            details={"candidate_email": candidate["candidate_email"]},
        )

        return jsonify({"message": "Interview invite sent"}), 200

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Unexpected error sending the interview invite: {e}"}), 500
    
@candidates_bp.route("/<candidate_id>/schedule", methods=["POST"])
@jwt_required()
def schedule_candidate(candidate_id):
    """Agent 7: decide next step from Agent 5's evaluation, notify the candidate."""
    try:
        company = get_current_company()
        candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
        if not candidate:
            return jsonify({"error": "Candidate not found"}), 404

        job = _get_job_or_none(candidate["job_id"], company["company_id"])
        if not job:
            return jsonify({"error": "Associated job not found"}), 404

        evaluation = candidate.get("evaluation")
        if not evaluation:
            return jsonify({"error": "This candidate hasn't been evaluated yet."}), 400

        decision = decide_next_step(evaluation.get("overall_score", 0), job.get("seniority", ""))

        content = generate_notification_email(
            candidate["candidate_name"], job["title"], company["company_name"], decision["next_step"]
        )
        if content is None:
            return jsonify({"error": "Could not generate the notification email. Please try again."}), 500

        result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
        if result is None:
            return jsonify({"error": "Notification generated but delivery failed."}), 502

        new_status = "rejected" if decision["next_step"] == "Reject" else "scheduled"

        candidates_collection.update_one(
            {"_id": object_id},
            {"$set": {
                "scheduling": {
                    "next_step": decision["next_step"],
                    "reasoning": decision["reasoning"],
                    "decided_at": datetime.now(timezone.utc).isoformat(),
                },
                "status": new_status,
                "updated_at": datetime.now(timezone.utc),
            }},
        )

        log_pipeline_event(
            company_id=company["company_id"],
            job_id=candidate["job_id"],
            candidate_id=candidate_id,
            agent_name="scheduler",
            action="next_step_decided",
            details={"next_step": decision["next_step"]},
        )

        return jsonify({
            "message": "Next step decided and candidate notified",
            "next_step": decision["next_step"],
            "reasoning": decision["reasoning"],
            "email": content,
        }), 200

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Unexpected error deciding next step: {e}"}), 500


def _compute_coding_score(candidate: dict):
    """Zips the candidate's stored interview_answers (which carry answer_type)
    with evaluation.per_question_feedback (which carries the real per-question
    score, same order) to compute a genuine average score across only the
    code-type questions. Returns None if the candidate has no evaluation, or
    no code-type questions were asked -- never a fabricated number."""
    answers = candidate.get("interview_answers")
    evaluation = candidate.get("evaluation")
    if not answers or not evaluation:
        return None

    feedback = evaluation.get("per_question_feedback")
    if not feedback or len(feedback) != len(answers):
        return None

    code_scores = [
        fb.get("score")
        for ans, fb in zip(answers, feedback)
        if ans.get("answer_type") == "code" and isinstance(fb.get("score"), (int, float))
    ]
    if not code_scores:
        return None

    return round(sum(code_scores) / len(code_scores), 1)


@candidates_bp.route("/compare", methods=["GET"])
@jwt_required()
def compare_candidates():
    """Candidate Comparison Dashboard: pulls a set of candidates (by id,
    across any job) and returns only real, traceable fields side by side --
    no invented metrics. Query param: ?ids=id1,id2,id3"""
    company = get_current_company()

    ids_param = request.args.get("ids", "")
    candidate_ids = [cid.strip() for cid in ids_param.split(",") if cid.strip()]
    if len(candidate_ids) < 2:
        return jsonify({"error": "Provide at least 2 candidate ids via ?ids=id1,id2"}), 400

    results = []
    for cid in candidate_ids:
        candidate, _ = _get_candidate_or_none(cid, company["company_id"])
        if not candidate:
            continue

        job = _get_job_or_none(candidate["job_id"], company["company_id"])
        evaluation = candidate.get("evaluation") or {}

        results.append({
            "candidate_id": str(candidate["_id"]),
            "candidate_name": candidate["candidate_name"],
            "job_title": job["title"] if job else None,
            "skills_match_percent": candidate.get("match_score"),
            "experience_years": candidate.get("candidate_experience_years"),
            "matched_skills": candidate.get("matched_skills", []),
            "missing_skills": candidate.get("missing_skills", []),
            "communication_clarity": evaluation.get("communication_clarity"),
            "technical_clarity": evaluation.get("technical_clarity"),
            "coding_score": _compute_coding_score(candidate),
            "interview_overall_score": evaluation.get("overall_score"),
            "ai_recommendation": evaluation.get("recommendation") or candidate.get("recommendation"),
            "recommendation_source": "interview" if evaluation.get("recommendation") else "resume_screening",
            "status": candidate.get("status"),
        })

    return jsonify({"candidates": results}), 200


@candidates_bp.route("/<candidate_id>", methods=["DELETE"])
@jwt_required()
def delete_candidate(candidate_id):
    """Permanently deletes one candidate. Scoped to the logged-in company,
    same multi-tenancy rule as every other route here -- a company can only
    ever delete its own candidates."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    candidates_collection.delete_one({"_id": object_id})

    jobs_collection.update_one(
        {"_id": ObjectId(candidate["job_id"]), "company_id": company["company_id"]},
        {"$inc": {"candidates_count": -1}},
    )

    log_pipeline_event(
        company_id=company["company_id"],
        job_id=candidate["job_id"],
        candidate_id=candidate_id,
        agent_name="candidates_route",
        action="candidate_deleted",
        details={"candidate_name": candidate.get("candidate_name")},
    )

    return jsonify({"message": "Candidate deleted"}), 200


@candidates_bp.route("/<candidate_id>/offer", methods=["POST"])
@jwt_required()
def send_offer(candidate_id):
    """Recruiter extends an offer to this candidate. Generates + sends a
    real offer email, and records a real, honest 'offer' object on the
    candidate -- this is what makes Offers Sent / Acceptance Rate on the
    analytics dashboard genuine numbers instead of guesses."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    if candidate.get("offer"):
        return jsonify({"error": "An offer has already been sent to this candidate."}), 409

    content = generate_offer_email(candidate["candidate_name"], job["title"], company["company_name"])
    if content is None:
        return jsonify({"error": "Could not generate the offer email. Please try again."}), 500

    result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
    if result is None:
        return jsonify({"error": "Offer generated but delivery failed."}), 502

    now = datetime.now(timezone.utc)
    offer = {
        "status": "sent",
        "sent_at": now.isoformat(),
        "subject": content["subject"],
        "body": content["body"],
        "responded_at": None,
    }

    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {"offer": offer, "status": "offer_sent", "updated_at": now}},
    )

    log_pipeline_event(
        company_id=company["company_id"],
        job_id=candidate["job_id"],
        candidate_id=candidate_id,
        agent_name="offer_email",
        action="offer_sent",
        details={"candidate_email": candidate["candidate_email"]},
    )

    return jsonify({"message": "Offer sent", "offer": offer}), 200


@candidates_bp.route("/<candidate_id>/offer/respond", methods=["POST"])
@jwt_required()
def respond_to_offer(candidate_id):
    """Recruiter manually logs the candidate's real-world response to the
    offer (accepted / declined) -- there's no candidate-facing portal for
    this yet, so this is an honest recruiter-recorded action, not an
    automated one."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    if not candidate.get("offer"):
        return jsonify({"error": "No offer has been sent to this candidate yet."}), 400

    body = request.get_json(silent=True) or {}
    response = body.get("response")
    if response not in ("accepted", "declined"):
        return jsonify({"error": "response must be 'accepted' or 'declined'."}), 400

    now = datetime.now(timezone.utc)
    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {
            "offer.status": response,
            "offer.responded_at": now.isoformat(),
            "status": "hired" if response == "accepted" else "offer_declined",
            "updated_at": now,
        }},
    )

    log_pipeline_event(
        company_id=company["company_id"],
        job_id=candidate["job_id"],
        candidate_id=candidate_id,
        agent_name="offer_email",
        action=f"offer_{response}",
        details={},
    )

    return jsonify({"message": f"Offer marked as {response}"}), 200


def _format_slot(slot: dict) -> str:
    """slot = {'start': iso_string, 'end': iso_string} -> human-readable string."""
    try:
        start = datetime.fromisoformat(slot["start"])
        return start.strftime("%A, %B %d at %I:%M %p UTC")
    except (KeyError, ValueError, TypeError):
        return slot.get("start", "an unspecified time")


def _slots_overlap(a_start, a_end, b_start, b_end) -> bool:
    return a_start < b_end and b_start < a_end


def _find_conflict(company_id: str, exclude_candidate_id: str, start_iso: str, end_iso: str):
    """Real conflict check: does this proposed slot overlap any OTHER candidate's
    already-CONFIRMED interview at this company? (Single-interviewer scope --
    this project has no multi-interviewer calendar concept.)"""
    try:
        new_start = datetime.fromisoformat(start_iso)
        new_end = datetime.fromisoformat(end_iso)
    except (ValueError, TypeError):
        return None

    others = candidates_collection.find({
        "company_id": company_id,
        "_id": {"$ne": ObjectId(exclude_candidate_id)},
        "scheduled_interview.status": "confirmed",
    })
    for other in others:
        confirmed = other.get("scheduled_interview", {}).get("confirmed_slot")
        if not confirmed:
            continue
        try:
            other_start = datetime.fromisoformat(confirmed["start"])
            other_end = datetime.fromisoformat(confirmed["end"])
        except (KeyError, ValueError, TypeError):
            continue
        if _slots_overlap(new_start, new_end, other_start, other_end):
            return other.get("candidate_name", "another candidate")
    return None


@candidates_bp.route("/<candidate_id>/interview-slots", methods=["POST"])
@jwt_required()
def propose_interview_slots(candidate_id):
    """Recruiter proposes 2-3 time slot options for a real (human-led)
    interview. Slots that conflict with another candidate's already-
    CONFIRMED interview at this company are rejected -- a real, computed
    conflict check against this app's own data, not a fabricated one."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    body = request.get_json(silent=True) or {}
    slots = body.get("slots")
    if not slots or not isinstance(slots, list):
        return jsonify({"error": "slots must be a non-empty list of {start, end} objects."}), 400

    conflicts = []
    clean_slots = []
    for slot in slots:
        conflict_with = _find_conflict(company["company_id"], candidate_id, slot.get("start"), slot.get("end"))
        if conflict_with:
            conflicts.append({"slot": slot, "conflicts_with": conflict_with})
        else:
            clean_slots.append(slot)

    if not clean_slots:
        return jsonify({"error": "All proposed slots conflict with an existing confirmed interview.", "conflicts": conflicts}), 409

    formatted = [_format_slot(s) for s in clean_slots]
    content = generate_slot_proposal_email(candidate["candidate_name"], job["title"], company["company_name"], formatted)
    if content is None:
        return jsonify({"error": "Could not generate the scheduling email."}), 500

    result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
    if result is None:
        return jsonify({"error": "Email generated but delivery failed."}), 502

    now = datetime.now(timezone.utc)
    scheduled_interview = {
        "status": "proposed",
        "proposed_slots": clean_slots,
        "confirmed_slot": None,
        "reminder_sent": False,
        "reminder_sent_at": None,
        "updated_at": now.isoformat(),
    }
    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {"scheduled_interview": scheduled_interview, "updated_at": now}},
    )

    log_pipeline_event(
        company_id=company["company_id"], job_id=candidate["job_id"], candidate_id=candidate_id,
        agent_name="interview_scheduling_email", action="slots_proposed", details={"slot_count": len(clean_slots)},
    )

    return jsonify({
        "message": "Interview slots proposed",
        "scheduled_interview": scheduled_interview,
        "skipped_conflicts": conflicts,
    }), 200


@candidates_bp.route("/<candidate_id>/interview-slots/confirm", methods=["POST"])
@jwt_required()
def confirm_interview_slot(candidate_id):
    """Recruiter manually records which slot the candidate agreed to (no
    candidate-facing portal exists for this yet -- same honest pattern as
    the offer-response feature). Re-checks for conflicts at confirm time,
    since another candidate could have been confirmed in the meantime."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    scheduled = candidate.get("scheduled_interview")
    if not scheduled or scheduled.get("status") != "proposed":
        return jsonify({"error": "No proposed slots to confirm for this candidate."}), 400

    body = request.get_json(silent=True) or {}
    slot_index = body.get("slot_index")
    slots = scheduled.get("proposed_slots", [])
    if slot_index is None or not isinstance(slot_index, int) or not (0 <= slot_index < len(slots)):
        return jsonify({"error": "Invalid slot_index."}), 400

    chosen = slots[slot_index]
    conflict_with = _find_conflict(company["company_id"], candidate_id, chosen["start"], chosen["end"])
    if conflict_with:
        return jsonify({"error": f"This slot now conflicts with {conflict_with}'s confirmed interview. Please choose another."}), 409

    formatted = _format_slot(chosen)
    content = generate_slot_confirmed_email(candidate["candidate_name"], job["title"], company["company_name"], formatted)
    if content is None:
        return jsonify({"error": "Could not generate the confirmation email."}), 500

    result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
    if result is None:
        return jsonify({"error": "Email generated but delivery failed."}), 502

    now = datetime.now(timezone.utc)
    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {
            "scheduled_interview.status": "confirmed",
            "scheduled_interview.confirmed_slot": chosen,
            "scheduled_interview.updated_at": now.isoformat(),
            "updated_at": now,
        }},
    )

    log_pipeline_event(
        company_id=company["company_id"], job_id=candidate["job_id"], candidate_id=candidate_id,
        agent_name="interview_scheduling_email", action="slot_confirmed", details={},
    )

    return jsonify({"message": "Interview slot confirmed", "confirmed_slot": chosen}), 200


@candidates_bp.route("/<candidate_id>/interview-slots/remind", methods=["POST"])
@jwt_required()
def send_interview_reminder(candidate_id):
    """Recruiter manually triggers a reminder email for a confirmed slot --
    there's no background job scheduler in this project, so this is an
    on-demand action rather than a truly automatic timed reminder."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    scheduled = candidate.get("scheduled_interview")
    if not scheduled or scheduled.get("status") != "confirmed":
        return jsonify({"error": "No confirmed interview slot to send a reminder for."}), 400

    formatted = _format_slot(scheduled["confirmed_slot"])
    content = generate_reminder_email(candidate["candidate_name"], job["title"], company["company_name"], formatted)
    if content is None:
        return jsonify({"error": "Could not generate the reminder email."}), 500

    result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
    if result is None:
        return jsonify({"error": "Email generated but delivery failed."}), 502

    now = datetime.now(timezone.utc)
    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {
            "scheduled_interview.reminder_sent": True,
            "scheduled_interview.reminder_sent_at": now.isoformat(),
            "updated_at": now,
        }},
    )

    log_pipeline_event(
        company_id=company["company_id"], job_id=candidate["job_id"], candidate_id=candidate_id,
        agent_name="interview_scheduling_email", action="reminder_sent", details={},
    )

    return jsonify({"message": "Reminder sent"}), 200


@candidates_bp.route("/<candidate_id>/interview-slots/reschedule", methods=["POST"])
@jwt_required()
def reschedule_interview(candidate_id):
    """Recruiter-triggered reschedule: notifies the candidate the previous
    time no longer works, then lets the recruiter propose fresh slots via
    the same /interview-slots route. Not a truly automatic reschedule --
    there's no calendar integration to detect a conflict on its own."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    if not candidate.get("scheduled_interview"):
        return jsonify({"error": "No scheduled interview to reschedule."}), 400

    content = generate_reschedule_email(candidate["candidate_name"], job["title"], company["company_name"])
    if content is None:
        return jsonify({"error": "Could not generate the reschedule email."}), 500

    result = send_email(candidate["candidate_email"], content["subject"], content["body"], company["company_name"])
    if result is None:
        return jsonify({"error": "Email generated but delivery failed."}), 502

    now = datetime.now(timezone.utc)
    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {
            "scheduled_interview.status": "cancelled",
            "scheduled_interview.confirmed_slot": None,
            "scheduled_interview.updated_at": now.isoformat(),
            "updated_at": now,
        }},
    )

    log_pipeline_event(
        company_id=company["company_id"], job_id=candidate["job_id"], candidate_id=candidate_id,
        agent_name="interview_scheduling_email", action="reschedule_notified", details={},
    )

    return jsonify({"message": "Candidate notified of reschedule. Propose new slots when ready."}), 200


@candidates_bp.route("/<candidate_id>/notes", methods=["POST"])
@jwt_required()
def add_note(candidate_id):
    """Adds a recruiter note. 'mentions' is a free-text list of names --
    this app has no multi-user team system yet, so this does not notify a
    real teammate account, just tags a name onto the note for reference."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    body = request.get_json(silent=True) or {}
    text = (body.get("text") or "").strip()
    mentions = body.get("mentions") or []
    if not text:
        return jsonify({"error": "Note text is required."}), 400
    if not isinstance(mentions, list):
        mentions = []

    now = datetime.now(timezone.utc)
    note = {
        "id": str(uuid.uuid4()),
        "text": text,
        "mentions": [str(m).strip() for m in mentions if str(m).strip()],
        "created_at": now.isoformat(),
    }

    candidates_collection.update_one(
        {"_id": object_id},
        {"$push": {"notes": note}, "$set": {"updated_at": now}},
    )

    return jsonify({"message": "Note added", "note": note}), 200


@candidates_bp.route("/<candidate_id>/notes/<note_id>", methods=["DELETE"])
@jwt_required()
def delete_note(candidate_id, note_id):
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    candidates_collection.update_one(
        {"_id": object_id},
        {"$pull": {"notes": {"id": note_id}}, "$set": {"updated_at": datetime.now(timezone.utc)}},
    )
    return jsonify({"message": "Note deleted"}), 200


@candidates_bp.route("/<candidate_id>/rating", methods=["POST"])
@jwt_required()
def rate_candidate(candidate_id):
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    body = request.get_json(silent=True) or {}
    rating = body.get("rating")
    if not isinstance(rating, int) or not (1 <= rating <= 5):
        return jsonify({"error": "rating must be an integer from 1 to 5."}), 400

    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {"rating": rating, "updated_at": datetime.now(timezone.utc)}},
    )
    return jsonify({"message": "Rating saved", "rating": rating}), 200


@candidates_bp.route("/<candidate_id>/assign-interviewer", methods=["POST"])
@jwt_required()
def assign_interviewer(candidate_id):
    """Free-text assignment -- there's no real interviewer/teammate account
    system yet, so this just tags a name onto the candidate for reference."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    body = request.get_json(silent=True) or {}
    interviewer_name = (body.get("interviewer_name") or "").strip()

    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {"assigned_interviewer": interviewer_name or None, "updated_at": datetime.now(timezone.utc)}},
    )
    return jsonify({"message": "Interviewer assigned", "assigned_interviewer": interviewer_name or None}), 200


@candidates_bp.route("/<candidate_id>/risk-check", methods=["POST"])
@jwt_required()
def run_risk_check(candidate_id):
    """Extracts real, evidence-backed hiring-risk signals, then applies
    deterministic thresholds in Python (not left to the LLM) to decide
    what actually gets flagged."""
    company = get_current_company()
    candidate, object_id = _get_candidate_or_none(candidate_id, company["company_id"])
    if not candidate:
        return jsonify({"error": "Candidate not found"}), 404

    job = _get_job_or_none(candidate["job_id"], company["company_id"])
    if not job:
        return jsonify({"error": "Associated job not found"}), 404

    if not candidate.get("resume_text"):
        return jsonify({"error": "No resume text on file for this candidate."}), 400

    raw = detect_hiring_risks(candidate["resume_text"], _job_to_jd_dict(job))
    if raw is None:
        return jsonify({"error": "Could not run the risk check. Please try again."}), 500

    risks = []

    if raw.get("average_job_tenure_months") is not None and raw["average_job_tenure_months"] < 10:
        risks.append({
            "type": "job_hopping",
            "message": f"Average tenure of ~{raw['average_job_tenure_months']} months across past roles.",
            "evidence": raw.get("job_hopping_evidence"),
        })

    if raw.get("notice_period_days") is not None and raw["notice_period_days"] > 60:
        risks.append({
            "type": "long_notice_period",
            "message": f"Notice period of {raw['notice_period_days']} days.",
            "evidence": raw.get("notice_period_evidence"),
        })

    salary_max = job.get("salary_max")
    stated_salary = raw.get("stated_salary_expectation")
    if stated_salary is not None and salary_max is not None and stated_salary > salary_max:
        risks.append({
            "type": "salary_exceeds_budget",
            "message": f"Expects {stated_salary:,.0f}, above this role's budget of {salary_max:,.0f}.",
            "evidence": raw.get("salary_expectation_evidence"),
        })

    if raw.get("required_certification_missing"):
        risks.append({
            "type": "missing_certification",
            "message": f"Missing required certification: {raw.get('missing_certification_name') or 'unspecified'}.",
            "evidence": raw.get("certification_evidence"),
        })

    if raw.get("skills_experience_mismatch"):
        risks.append({
            "type": "skills_experience_mismatch",
            "message": "Possible mismatch between claimed skills and demonstrated experience.",
            "evidence": raw.get("mismatch_evidence"),
        })

    honest_gaps = []
    if raw.get("notice_period_days") is None:
        honest_gaps.append("Notice period not stated in the resume.")
    if raw.get("stated_salary_expectation") is None:
        honest_gaps.append("Salary expectation not stated in the resume.")
    elif salary_max is None:
        honest_gaps.append("This job has no salary range set, so budget fit couldn't be checked.")

    result = {
        "risks": risks,
        "not_enough_data": honest_gaps,
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }

    candidates_collection.update_one(
        {"_id": object_id},
        {"$set": {"risk_check": result, "updated_at": datetime.now(timezone.utc)}},
    )

    return jsonify(result), 200