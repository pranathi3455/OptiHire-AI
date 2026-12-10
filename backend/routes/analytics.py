"""
routes/analytics.py
---------------------
Recruiter Analytics Dashboard: every number here is computed directly from
real MongoDB data for this company. Metrics with no real data behind them
yet (e.g. average hiring time before any offer has ever been accepted)
return null rather than a fabricated placeholder -- the frontend is
responsible for showing an honest "not enough data yet" state for those.

  GET / -> full analytics summary for the logged-in company
"""

from datetime import datetime, timezone

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from utils.db import jobs_collection, candidates_collection
from utils.auth_helper import get_current_company

analytics_bp = Blueprint("analytics", __name__)


def _month_bounds(reference: datetime):
    """Returns (start, end) of the calendar month containing `reference`,
    plus the (start, end) of the previous calendar month."""
    start_this = reference.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if start_this.month == 1:
        start_last = start_this.replace(year=start_this.year - 1, month=12)
    else:
        start_last = start_this.replace(month=start_this.month - 1)
    return start_this, start_last


def _created_at_as_dt(candidate: dict):
    """created_at may already be a datetime (fresh from Mongo) -- guards
    against any stringified values just in case."""
    value = candidate.get("created_at")
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    return None


def _conversion_rate_for_period(candidates: list, start: datetime, end: datetime):
    """% of candidates who applied in [start, end) that have since been
    interviewed (i.e. have an evaluation). Returns None if nobody applied
    in that window -- a real 'not enough data' signal, not a fake 0%."""
    in_period = [c for c in candidates if (dt := _created_at_as_dt(c)) and start <= dt < end]
    if not in_period:
        return None
    interviewed = sum(1 for c in in_period if c.get("evaluation"))
    return round((interviewed / len(in_period)) * 100, 1)


@analytics_bp.route("/", methods=["GET"])
@jwt_required()
def get_analytics_summary():
    company = get_current_company()
    company_id = company["company_id"]
    now = datetime.now(timezone.utc)

    # ---- Open positions (real: jobs still marked active) ----
    open_positions = jobs_collection.count_documents({"company_id": company_id, "status": "active"})

    # ---- Pull all candidates once, reuse for every metric below ----
    candidates = list(candidates_collection.find({"company_id": company_id}))

    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    applications_today = sum(
        1 for c in candidates if (dt := _created_at_as_dt(c)) and dt >= today_start
    )

    # "Shortlisted" = actually emailed a shortlist invite (real event, not a guess)
    shortlisted = sum(1 for c in candidates if c.get("status") == "invited")

    # "Interviewed" = has a real Agent 5 evaluation on file
    interviewed = sum(1 for c in candidates if c.get("evaluation"))

    # ---- Offers (real, from the new offer feature) ----
    offers = [c.get("offer") for c in candidates if c.get("offer")]
    offers_sent = len(offers)
    offers_accepted = sum(1 for o in offers if o.get("status") == "accepted")
    offers_declined = sum(1 for o in offers if o.get("status") == "declined")

    responded = offers_accepted + offers_declined
    acceptance_rate = round((offers_accepted / responded) * 100, 1) if responded > 0 else None

    # ---- Average hiring time: only meaningful once at least one offer has been accepted ----
    hire_durations_days = []
    for c in candidates:
        offer = c.get("offer")
        applied_at = _created_at_as_dt(c)
        if offer and offer.get("status") == "accepted" and offer.get("responded_at") and applied_at:
            try:
                responded_at = datetime.fromisoformat(offer["responded_at"])
                hire_durations_days.append((responded_at - applied_at).total_seconds() / 86400)
            except (ValueError, TypeError):
                continue
    average_hiring_time_days = (
        round(sum(hire_durations_days) / len(hire_durations_days), 1) if hire_durations_days else None
    )

    # ---- Trend: real month-over-month conversion rate (applied -> interviewed) ----
    this_month_start, last_month_start = _month_bounds(now)
    this_month_conv = _conversion_rate_for_period(candidates, this_month_start, now)
    last_month_conv = _conversion_rate_for_period(candidates, last_month_start, this_month_start)

    change_percent = None
    if this_month_conv is not None and last_month_conv is not None and last_month_conv > 0:
        change_percent = round(((this_month_conv - last_month_conv) / last_month_conv) * 100, 1)

    if change_percent is None:
        trend_message = "Not enough historical data yet to show a month-over-month trend."
    elif change_percent > 0:
        trend_message = f"Screening-to-interview conversion improved by {abs(change_percent)}% this month."
    elif change_percent < 0:
        trend_message = f"Screening-to-interview conversion dipped by {abs(change_percent)}% this month."
    else:
        trend_message = "Screening-to-interview conversion held steady this month."

    offers_pending = offers_sent - offers_accepted - offers_declined

    funnel = [
        {"name": "Applied", "value": len(candidates)},
        {"name": "Shortlisted", "value": shortlisted},
        {"name": "Interviewed", "value": interviewed},
        {"name": "Offers Sent", "value": offers_sent},
        {"name": "Hired", "value": offers_accepted},
    ]

    offer_breakdown = [
        {"name": "Accepted", "value": offers_accepted},
        {"name": "Declined", "value": offers_declined},
        {"name": "Pending", "value": offers_pending},
    ]

    return jsonify({
        "open_positions": open_positions,
        "applications_today": applications_today,
        "shortlisted": shortlisted,
        "interviewed": interviewed,
        "offers_sent": offers_sent,
        "offers_accepted": offers_accepted,
        "offers_declined": offers_declined,
        "offers_pending": offers_pending,
        "acceptance_rate": acceptance_rate,
        "average_hiring_time_days": average_hiring_time_days,
        "funnel": funnel,
        "offer_breakdown": offer_breakdown,
        "trend": {
            "metric": "Screening-to-interview conversion rate",
            "this_month_percent": this_month_conv,
            "last_month_percent": last_month_conv,
            "change_percent": change_percent,
            "message": trend_message,
        },
    }), 200