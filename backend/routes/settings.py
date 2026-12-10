
"""
routes/settings.py
------------------
Company-specific recruitment settings.
Settings are stored inside each company's MongoDB document.
"""

from copy import deepcopy

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from bson import ObjectId

from utils.db import companies_collection
from utils.auth_helper import get_current_company


settings_bp = Blueprint("settings", __name__)


DEFAULT_SETTINGS = {
    "hiring_preferences": {
        "default_job_type": "Full-time",
        "default_work_mode": "Hybrid",
        "minimum_experience_years": 0,
        "maximum_experience_years": 10,
    },
    "ai_screening": {
        "minimum_match_score": 70,
        "show_matched_skills": True,
        "show_missing_skills": True,
        "compare_experience": True,
        "require_approval_before_shortlisting": True,
    },
    "interview": {
        "default_duration_minutes": 30,
        "send_reminders": True,
    },
    "notifications": {
        "new_applications": True,
        "screening_complete": True,
        "interview_reminders": True,
    },
    "pipeline": {
        "stages": [
            "Applied",
            "Screening",
            "Shortlisted",
            "Interview",
            "Offered",
            "Hired",
            "Rejected",
        ]
    },
}


def _merge_settings(current, updates):
    """Merge submitted settings with defaults/current values."""
    merged = deepcopy(current)

    if not isinstance(updates, dict):
        raise ValueError("Settings must be a JSON object.")

    for section, values in updates.items():
        if section not in DEFAULT_SETTINGS:
            raise ValueError(f"Unknown settings section: {section}")

        if not isinstance(values, dict):
            raise ValueError(f"{section} must be a JSON object.")

        for key, value in values.items():
            if key not in DEFAULT_SETTINGS[section]:
                raise ValueError(f"Unknown setting: {section}.{key}")

            merged[section][key] = value

    # Validate AI screening settings.
    score = merged["ai_screening"]["minimum_match_score"]
    if isinstance(score, bool) or not isinstance(score, int) or not 0 <= score <= 100:
        raise ValueError("Minimum match score must be an integer between 0 and 100.")

    for key in (
        "show_matched_skills",
        "show_missing_skills",
        "compare_experience",
        "require_approval_before_shortlisting",
    ):
        if not isinstance(merged["ai_screening"][key], bool):
            raise ValueError(f"{key} must be true or false.")

    # Validate hiring preferences.
    allowed_job_types = {"Full-time", "Part-time", "Contract", "Internship"}
    allowed_work_modes = {"On-site", "Remote", "Hybrid"}

    if merged["hiring_preferences"]["default_job_type"] not in allowed_job_types:
        raise ValueError("Invalid default job type.")

    if merged["hiring_preferences"]["default_work_mode"] not in allowed_work_modes:
        raise ValueError("Invalid default work mode.")

    for key in ("minimum_experience_years", "maximum_experience_years"):
        value = merged["hiring_preferences"][key]
        if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 50:
            raise ValueError(f"{key} must be an integer between 0 and 50.")

    if (
        merged["hiring_preferences"]["minimum_experience_years"]
        > merged["hiring_preferences"]["maximum_experience_years"]
    ):
        raise ValueError("Minimum experience cannot exceed maximum experience.")

    # Validate interview settings.
    duration = merged["interview"]["default_duration_minutes"]
    if isinstance(duration, bool) or duration not in (15, 30, 45, 60, 90):
        raise ValueError("Interview duration must be 15, 30, 45, 60, or 90 minutes.")

    if not isinstance(merged["interview"]["send_reminders"], bool):
        raise ValueError("send_reminders must be true or false.")

    # Validate notification settings.
    for key in DEFAULT_SETTINGS["notifications"]:
        if not isinstance(merged["notifications"][key], bool):
            raise ValueError(f"{key} must be true or false.")

    # Validate recruitment pipeline stages.
    stages = merged["pipeline"]["stages"]
    if (
        not isinstance(stages, list)
        or not stages
        or len(stages) > 15
        or any(not isinstance(stage, str) or not stage.strip() for stage in stages)
    ):
        raise ValueError("Pipeline stages must be a list of 1–15 non-empty names.")

    stages = [stage.strip() for stage in stages]
    if len({stage.lower() for stage in stages}) != len(stages):
        raise ValueError("Pipeline stages cannot contain duplicate names.")

    merged["pipeline"]["stages"] = stages

    return merged


@settings_bp.route("/", methods=["GET"])
@jwt_required()
def get_settings():
    """Return the logged-in company's recruitment settings."""
    company = get_current_company()

    document = companies_collection.find_one(
        {"_id": ObjectId(company["company_id"])}
    )

    settings = deepcopy(DEFAULT_SETTINGS)
    stored = document.get("recruitment_settings", {}) if document else {}

    if isinstance(stored, dict):
        try:
            settings = _merge_settings(settings, stored)
        except ValueError:
            # Invalid legacy settings should not prevent the Settings page
            # from loading. Return safe defaults instead.
            settings = deepcopy(DEFAULT_SETTINGS)

    return jsonify({"settings": settings}), 200


@settings_bp.route("/", methods=["PUT"])
@jwt_required()
def update_settings():
    """Update the logged-in company's recruitment settings."""
    company = get_current_company()
    body = request.get_json(silent=True) or {}

    if not isinstance(body, dict) or "settings" not in body:
        return jsonify({"error": "A settings object is required."}), 400

    document = companies_collection.find_one(
        {"_id": ObjectId(company["company_id"])}
    )

    current = deepcopy(DEFAULT_SETTINGS)
    if document and isinstance(document.get("recruitment_settings"), dict):
        try:
            current = _merge_settings(
                current, document["recruitment_settings"]
            )
        except ValueError:
            current = deepcopy(DEFAULT_SETTINGS)

    try:
        updated_settings = _merge_settings(current, body["settings"])
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    companies_collection.update_one(
        {"_id": ObjectId(company["company_id"])},
        {"$set": {"recruitment_settings": updated_settings}},
    )

    return jsonify({
        "message": "Recruitment settings saved successfully.",
        "settings": updated_settings,
    }), 200
