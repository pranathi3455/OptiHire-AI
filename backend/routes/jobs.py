"""
routes/jobs.py
------------------
Job posting endpoints:
  POST /       -> create a job (parses a JD via Agent 1: JD Parser)
  GET  /       -> list this company's jobs
  GET  /<id>   -> fetch one job by ID
"""

from datetime import datetime, timezone

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from bson import ObjectId
from bson.errors import InvalidId

from agents.jd_parser import parse_job_description
from agents.email_sender import generate_email_content, send_email
from utils.file_extractor import extract_text_from_file
from utils.db import jobs_collection, candidates_collection, companies_collection
from utils.auth_helper import get_current_company
from utils.pipeline_logger import log_pipeline_event

jobs_bp = Blueprint("jobs", __name__)


def serialize_job(job: dict) -> dict:
    job = dict(job)
    job["_id"] = str(job["_id"])
    for field in ("created_at", "updated_at"):
        if field in job and isinstance(job[field], datetime):
            job[field] = job[field].isoformat()
    return job


@jobs_bp.route("/", methods=["POST"])
@jwt_required()
def create_job():
    company = get_current_company()

    jd_text = None
    salary_min_raw = None
    salary_max_raw = None

    if "file" in request.files:
        file = request.files["file"]
        extraction = extract_text_from_file(file)
        if not extraction["success"]:
            return jsonify({"error": extraction["error"]}), 400
        jd_text = extraction["text"]
        salary_min_raw = request.form.get("salary_min")
        salary_max_raw = request.form.get("salary_max")
    elif request.is_json:
        body = request.get_json()
        jd_text = (body.get("jd_text") or "").strip()
        salary_min_raw = body.get("salary_min")
        salary_max_raw = body.get("salary_max")

    if not jd_text:
        return jsonify({"error": "Provide either jd_text or upload a file."}), 400

    def _parse_salary(raw):
        try:
            return float(raw) if raw not in (None, "") else None
        except (TypeError, ValueError):
            return None

    salary_min = _parse_salary(salary_min_raw)
    salary_max = _parse_salary(salary_max_raw)

    parsed = parse_job_description(jd_text)
    if parsed is None:
        return jsonify({"error": "Could not parse the job description. Please try again."}), 500

    now = datetime.now(timezone.utc)
    job_doc = {
        **parsed,
        "company_id": company["company_id"],
        "company_name": company["company_name"],
        "raw_jd_text": jd_text,
        "salary_min": salary_min,
        "salary_max": salary_max,
        "status": "active",
        "candidates_count": 0,
        "created_at": now,
        "updated_at": now,
    }

    inserted = jobs_collection.insert_one(job_doc)
    job_doc["_id"] = inserted.inserted_id

    return jsonify({
        "message": "Job created successfully",
        "job_id": str(inserted.inserted_id),
        "job": serialize_job(job_doc),
    }), 201


@jobs_bp.route("/", methods=["GET"])
@jwt_required()
def get_jobs():
    company = get_current_company()
    jobs = list(
        jobs_collection.find({"company_id": company["company_id"]}).sort("created_at", -1)
    )
    return jsonify({
        "jobs": [serialize_job(job) for job in jobs],
        "total": len(jobs),
    }), 200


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


REDISCOVERY_SCAN_CAP = 50
REDISCOVERY_MATCH_THRESHOLD = 70


@jobs_bp.route("/<job_id>/rediscover", methods=["GET"])
@jwt_required()
def rediscover_candidates(job_id):
    """AI Candidate Rediscovery: re-runs the REAL Agent 2 scoring function
    against every other candidate's stored resume, scored against THIS
    job's requirements -- genuine scores, not keyword fuzzy-matching.
    Capped for response time; honestly reports if the scan was capped."""
    from agents.resume_screener import screen_resume  # local import avoids a circular import with jobs_bp

    company = get_current_company()
    try:
        object_id = ObjectId(job_id)
    except InvalidId:
        return jsonify({"error": "Invalid job ID"}), 400

    job = jobs_collection.find_one({"_id": object_id, "company_id": company["company_id"]})
    if not job:
        return jsonify({"error": "Job not found"}), 404

    other_candidates = list(
        candidates_collection.find({
            "company_id": company["company_id"],
            "job_id": {"$ne": job_id},
            "resume_text": {"$exists": True, "$ne": None},
        }).sort("created_at", -1).limit(REDISCOVERY_SCAN_CAP)
    )

    jd_json = _job_to_jd_dict(job)
    job_titles = {str(j["_id"]): j.get("title") for j in jobs_collection.find({"company_id": company["company_id"]})}

    matches = []
    highly_qualified = moderate = low = 0
    for candidate in other_candidates:
        screening = screen_resume(candidate["resume_text"], jd_json)
        if not screening:
            continue
        score = screening.get("match_score", 0)
        if score < 40:
            continue  # below Agent 2's own "weak match" floor -- not worth surfacing

        if score >= 70:
            highly_qualified += 1
        elif score >= 50:
            moderate += 1
        else:
            low += 1

        matches.append({
            "candidate_id": str(candidate["_id"]),
            "candidate_name": candidate["candidate_name"],
            "candidate_email": candidate["candidate_email"],
            "original_job_title": job_titles.get(candidate.get("job_id"), "Unknown role"),
            "new_match_score": score,
            "new_score_band": screening["score_band"],
            "new_recommendation": screening["recommendation"],
        })

    matches.sort(key=lambda m: m["new_match_score"], reverse=True)

    return jsonify({
        "message": f"We found {len(matches)} candidate(s) in your database who match this role.",
        "matches": matches,
        "total_scanned": len(other_candidates),
        "scan_capped": len(other_candidates) == REDISCOVERY_SCAN_CAP,
        "breakdown": {
            "highly_qualified": highly_qualified,
            "moderate": moderate,
            "low": low,
        },
    }), 200


@jobs_bp.route("/<job_id>/rediscover/invite", methods=["POST"])
@jwt_required()
def invite_rediscovered_candidate(job_id):
    """Actually brings a rediscovered candidate into THIS job's pipeline --
    re-screens them fresh against this job (their old score belonged to a
    different role) and creates a real new candidate record here."""
    from agents.resume_screener import screen_resume

    company = get_current_company()
    try:
        object_id = ObjectId(job_id)
    except InvalidId:
        return jsonify({"error": "Invalid job ID"}), 400

    job = jobs_collection.find_one({"_id": object_id, "company_id": company["company_id"]})
    if not job:
        return jsonify({"error": "Job not found"}), 404

    body = request.get_json(silent=True) or {}
    source_candidate_id = body.get("candidate_id")
    if not source_candidate_id:
        return jsonify({"error": "candidate_id is required."}), 400

    try:
        source_object_id = ObjectId(source_candidate_id)
    except InvalidId:
        return jsonify({"error": "Invalid candidate_id"}), 400

    source_candidate = candidates_collection.find_one(
        {"_id": source_object_id, "company_id": company["company_id"]}
    )
    if not source_candidate or not source_candidate.get("resume_text"):
        return jsonify({"error": "Source candidate not found or has no resume on file."}), 404

    # Avoid duplicating this candidate onto the same job twice
    already_here = candidates_collection.find_one({
        "company_id": company["company_id"],
        "job_id": job_id,
        "candidate_email": source_candidate["candidate_email"],
    })
    if already_here:
        return jsonify({"error": "This candidate is already in this job's pipeline."}), 409

    screening = screen_resume(source_candidate["resume_text"], _job_to_jd_dict(job))
    if not screening:
        return jsonify({"error": "Could not screen this candidate for the new role."}), 500

    now = datetime.now(timezone.utc)
    candidate_doc = {
        "company_id": company["company_id"],
        "job_id": job_id,
        "candidate_name": source_candidate["candidate_name"],
        "candidate_email": source_candidate["candidate_email"],
        "match_score": screening["match_score"],
        "score_band": screening["score_band"],
        "matched_skills": screening["matched_skills"],
        "missing_skills": screening["missing_skills"],
        "recommendation": screening["recommendation"],
        "reasoning": screening["reasoning"],
        "candidate_experience_years": screening.get("candidate_experience_years"),
        "source": "Internal Rediscovery",
        "status": "screened",
        "interview_questions": None,
        "email_sent": False,
        "resume_text": source_candidate["resume_text"],
        "created_at": now,
        "updated_at": now,
    }
    inserted = candidates_collection.insert_one(candidate_doc)
    candidate_doc["_id"] = inserted.inserted_id

    jobs_collection.update_one({"_id": object_id}, {"$inc": {"candidates_count": 1}})

    return jsonify({
        "message": f"{source_candidate['candidate_name']} added to this job's pipeline.",
        "candidate": {
            "_id": str(inserted.inserted_id),
            "candidate_name": candidate_doc["candidate_name"],
            "match_score": candidate_doc["match_score"],
        },
    }), 201


@jobs_bp.route("/<job_id>", methods=["GET"])
@jwt_required()
def get_job(job_id):
    company = get_current_company()

    try:
        object_id = ObjectId(job_id)
    except InvalidId:
        return jsonify({"error": "Invalid job ID"}), 400

    job = jobs_collection.find_one({"_id": object_id, "company_id": company["company_id"]})
    if not job:
        return jsonify({"error": "Job not found"}), 404

    return jsonify(serialize_job(job)), 200


@jobs_bp.route("/<job_id>/shortlist-top", methods=["POST"])
@jwt_required()
def shortlist_top_candidates(job_id):
    """One-Click Shortlisting: pick the top N un-emailed, non-rejected
    candidates for this job by match_score, and send each the shortlist
    email -- same email agent + logic as the single-candidate /email route,
    just applied in bulk."""
    try:
        company = get_current_company()

        company_settings = companies_collection.find_one(
            {"_id": ObjectId(company["company_id"])},
            {"recruitment_settings.ai_screening.minimum_match_score": 1}
        ) or {}

        minimum_match_score = (
            company_settings.get("recruitment_settings", {})
            .get("ai_screening", {})
            .get("minimum_match_score", 70)
        )

        if (
            isinstance(minimum_match_score, bool)
            or not isinstance(minimum_match_score, int)
            or not 0 <= minimum_match_score <= 100
        ):
            minimum_match_score = 70

        try:
            object_id = ObjectId(job_id)
        except InvalidId:
            return jsonify({"error": "Invalid job ID"}), 400

        job = jobs_collection.find_one({"_id": object_id, "company_id": company["company_id"]})
        if not job:
            return jsonify({"error": "Job not found"}), 404

        body = request.get_json(silent=True) or {}
        count = body.get("count", 20)
        try:
            count = int(count)
        except (TypeError, ValueError):
            count = 20
        count = max(1, min(count, 100))  # cap between 1 and 100

        candidates = list(
            candidates_collection.find({
                "company_id": company["company_id"],
                "job_id": job_id,
                "email_sent": False,
                "recommendation": {"$ne": "Reject"},
                "match_score": {"$gte": minimum_match_score},
            }).sort("match_score", -1).limit(count)
        )

        shortlisted = []
        skipped = []

        for candidate in candidates:
            content = generate_email_content(
                candidate["candidate_name"], job["title"], company["company_name"]
            )
            if content is None:
                skipped.append({"candidate_id": str(candidate["_id"]), "reason": "Email generation failed"})
                continue

            result = send_email(
                candidate["candidate_email"], content["subject"], content["body"], company["company_name"]
            )
            if result is None:
                skipped.append({"candidate_id": str(candidate["_id"]), "reason": "Email delivery failed"})
                continue

            candidates_collection.update_one(
                {"_id": candidate["_id"]},
                {"$set": {
                    "email_sent": True,
                    "status": "invited",
                    "updated_at": datetime.now(timezone.utc),
                }},
            )

            log_pipeline_event(
                company_id=company["company_id"],
                job_id=job_id,
                candidate_id=str(candidate["_id"]),
                agent_name="email_sender",
                action="shortlist_email_sent",
                details={"candidate_email": candidate["candidate_email"], "source": "bulk_shortlist"},
            )

            shortlisted.append({
                "candidate_id": str(candidate["_id"]),
                "candidate_name": candidate["candidate_name"],
                "match_score": candidate["match_score"],
            })

        return jsonify({
            "message": f"Shortlisted {len(shortlisted)} candidate(s)",
            "shortlisted": shortlisted,
            "skipped": skipped,
            "requested_count": count,
        }), 200

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Unexpected error shortlisting candidates: {e}"}), 500


