"""
routes/recommendations.py
---------------------------
Smart Hiring Recommendations: every insight here is computed from this
company's real MongoDB data. Where the sample size is too small to say
something meaningful (e.g. comparing salaries before enough jobs carry a
salary range, or comparing referral sources before enough candidates are
tagged), the insight is simply omitted rather than guessed at.

  GET / -> list of recommendation objects for the logged-in company
"""

from datetime import datetime, timezone

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from utils.db import jobs_collection, candidates_collection
from utils.auth_helper import get_current_company

recommendations_bp = Blueprint("recommendations", __name__)

QUALIFIED_THRESHOLD = 5          # fewer than this many strong candidates for an open role -> flag
STALE_DAYS = 7                    # candidates sitting with no decision this long -> flag
LOW_CONVERSION_PERCENT = 30       # applied -> interviewed conversion below this -> flag
MIN_APPLIED_FOR_CONVERSION = 3    # don't judge conversion on tiny sample sizes
MIN_PER_SOURCE = 3                # need at least this many candidates from a source to trust its rate
MIN_SOURCES_TO_COMPARE = 2        # need at least 2 sources with enough data to compare
REFERRAL_OUTPERFORM_MARGIN = 15   # percentage points better than average to be worth flagging


def _dt(value):
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    return None


@recommendations_bp.route("/", methods=["GET"])
@jwt_required()
def get_recommendations():
    company = get_current_company()
    company_id = company["company_id"]
    now = datetime.now(timezone.utc)

    jobs = list(jobs_collection.find({"company_id": company_id, "status": "active"}))
    candidates = list(candidates_collection.find({"company_id": company_id}))

    recs = []

    # ---- 1. Roles with too few qualified candidates (real: recommendation field) ----
    for job in jobs:
        job_candidates = [c for c in candidates if c.get("job_id") == str(job["_id"])]
        qualified = sum(1 for c in job_candidates if c.get("recommendation") == "Proceed to interview")
        if qualified < QUALIFIED_THRESHOLD:
            recs.append({
                "type": "few_qualified_candidates",
                "severity": "high" if qualified <= 1 else "medium",
                "job_id": str(job["_id"]),
                "job_title": job.get("title"),
                "message": (
                    f"\"{job.get('title')}\" has only {qualified} qualified candidate"
                    f"{'s' if qualified != 1 else ''} so far. Consider widening your search or sourcing channels."
                ),
            })

    # ---- 2. Stale candidates: sitting with no decision for STALE_DAYS+ ----
    stale_by_job = {}
    for c in candidates:
        if c.get("status") not in ("screened", "questions_generated", "invited"):
            continue
        applied_at = _dt(c.get("created_at"))
        if not applied_at or (now - applied_at).days < STALE_DAYS:
            continue
        stale_by_job.setdefault(c.get("job_id"), []).append(c)

    job_title_by_id = {str(j["_id"]): j.get("title") for j in jobs}
    for job_id, stale_candidates in stale_by_job.items():
        title = job_title_by_id.get(job_id, "a role")
        recs.append({
            "type": "stale_candidates",
            "severity": "medium",
            "job_id": job_id,
            "job_title": title,
            "message": (
                f"{len(stale_candidates)} candidate{'s' if len(stale_candidates) != 1 else ''} for \"{title}\" "
                f"have been waiting {STALE_DAYS}+ days with no decision."
            ),
        })

    # ---- 3. Low screening-to-interview conversion per role ----
    for job in jobs:
        job_candidates = [c for c in candidates if c.get("job_id") == str(job["_id"])]
        if len(job_candidates) < MIN_APPLIED_FOR_CONVERSION:
            continue
        interviewed = sum(1 for c in job_candidates if c.get("evaluation"))
        conversion = (interviewed / len(job_candidates)) * 100
        if conversion < LOW_CONVERSION_PERCENT:
            recs.append({
                "type": "low_conversion",
                "severity": "low",
                "job_id": str(job["_id"]),
                "job_title": job.get("title"),
                "message": (
                    f"Only {round(conversion)}% of applicants for \"{job.get('title')}\" have reached interview. "
                    "Consider revisiting the requirements or screening bar."
                ),
            })

    # ---- 4. Salary budget insight (only once enough jobs carry a real salary_max, per seniority) ----
    by_seniority = {}
    for job in jobs:
        if job.get("salary_max") is not None:
            by_seniority.setdefault(job.get("seniority"), []).append(job)

    for seniority, seniority_jobs in by_seniority.items():
        if len(seniority_jobs) < 2:
            continue  # need at least 2 jobs at this seniority to compare against
        avg_max = sum(j["salary_max"] for j in seniority_jobs) / len(seniority_jobs)
        for job in seniority_jobs:
            job_candidates = [c for c in candidates if c.get("job_id") == str(job["_id"])]
            qualified = sum(1 for c in job_candidates if c.get("recommendation") == "Proceed to interview")
            if job["salary_max"] < avg_max and qualified < QUALIFIED_THRESHOLD:
                recs.append({
                    "type": "salary_budget",
                    "severity": "low",
                    "job_id": str(job["_id"]),
                    "job_title": job.get("title"),
                    "message": (
                        f"\"{job.get('title')}\" offers below your own average {seniority} salary range and has "
                        f"fewer qualified candidates ({qualified}) than similar roles. Consider increasing the budget."
                    ),
                })

    # ---- 5. Referral / source performance (only with enough tagged candidates) ----
    by_source = {}
    for c in candidates:
        source = c.get("source") or "Unknown"
        if source == "Unknown":
            continue
        by_source.setdefault(source, []).append(c)

    eligible_sources = {s: cs for s, cs in by_source.items() if len(cs) >= MIN_PER_SOURCE}
    if len(eligible_sources) >= MIN_SOURCES_TO_COMPARE:
        source_rates = {}
        for source, cs in eligible_sources.items():
            successes = sum(1 for c in cs if c.get("evaluation"))
            source_rates[source] = (successes / len(cs)) * 100

        overall_avg = sum(source_rates.values()) / len(source_rates)
        best_source = max(source_rates, key=source_rates.get)
        best_rate = source_rates[best_source]

        if best_rate - overall_avg >= REFERRAL_OUTPERFORM_MARGIN:
            recs.append({
                "type": "source_performance",
                "severity": "low",
                "message": (
                    f"Candidates from {best_source} reach the interview stage at {round(best_rate)}%, "
                    f"vs an average of {round(overall_avg)}% across your other tracked sources."
                ),
            })

    severity_order = {"high": 0, "medium": 1, "low": 2}
    recs.sort(key=lambda r: severity_order.get(r["severity"], 3))

    return jsonify({"recommendations": recs, "generated_at": now.isoformat()}), 200