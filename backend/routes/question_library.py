"""
routes/question_library.py
-----------------------------
Interview Question Library: a searchable, filterable bank of interview
questions separate from the per-candidate AI-generated ones. Recruiters
can add their own questions, filter by role/skill/difficulty/experience,
mark favorites, edit, delete, and save curated sets of questions to reuse
across interviews.

  GET    /                       -> list/search questions (filters via query params)
  POST   /                       -> add a new question
  PUT    /<question_id>          -> edit a question
  DELETE /<question_id>          -> delete a question
  POST   /<question_id>/favorite -> toggle favorite

  GET    /sets                   -> list saved question sets (with questions populated)
  POST   /sets                   -> save a new set from a list of question ids
  DELETE /sets/<set_id>          -> delete a saved set
"""

from datetime import datetime, timezone

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from bson import ObjectId
from bson.errors import InvalidId

from utils.db import question_library_collection, question_sets_collection
from utils.auth_helper import get_current_company

question_library_bp = Blueprint("question_library", __name__)

VALID_DIFFICULTIES = ("Easy", "Medium", "Hard")


def serialize_question(q: dict) -> dict:
    q = dict(q)
    q["_id"] = str(q["_id"])
    for field in ("created_at", "updated_at"):
        if field in q and isinstance(q[field], datetime):
            q[field] = q[field].isoformat()
    return q


def serialize_set(s: dict) -> dict:
    s = dict(s)
    s["_id"] = str(s["_id"])
    if isinstance(s.get("created_at"), datetime):
        s["created_at"] = s["created_at"].isoformat()
    return s


@question_library_bp.route("/", methods=["GET"])
@jwt_required()
def list_questions():
    company = get_current_company()
    query = {"company_id": company["company_id"]}

    role = request.args.get("role")
    skill = request.args.get("skill")
    difficulty = request.args.get("difficulty")
    experience_level = request.args.get("experience_level")
    favorite_only = request.args.get("favorite") == "true"
    search_text = request.args.get("q")

    if role:
        query["role"] = {"$regex": role, "$options": "i"}
    if skill:
        query["skill"] = {"$regex": skill, "$options": "i"}
    if difficulty:
        query["difficulty"] = difficulty
    if experience_level:
        query["experience_level"] = experience_level
    if favorite_only:
        query["is_favorite"] = True
    if search_text:
        query["question_text"] = {"$regex": search_text, "$options": "i"}

    questions = list(question_library_collection.find(query).sort("created_at", -1))
    return jsonify({"questions": [serialize_question(q) for q in questions], "total": len(questions)}), 200


@question_library_bp.route("/", methods=["POST"])
@jwt_required()
def create_question():
    company = get_current_company()
    body = request.get_json(silent=True) or {}

    question_text = (body.get("question_text") or "").strip()
    if not question_text:
        return jsonify({"error": "question_text is required."}), 400

    difficulty = body.get("difficulty") or "Medium"
    if difficulty not in VALID_DIFFICULTIES:
        return jsonify({"error": f"difficulty must be one of {VALID_DIFFICULTIES}."}), 400

    now = datetime.now(timezone.utc)
    question_doc = {
        "company_id": company["company_id"],
        "question_text": question_text,
        "role": (body.get("role") or "").strip(),
        "skill": (body.get("skill") or "").strip(),
        "difficulty": difficulty,
        "experience_level": (body.get("experience_level") or "").strip(),
        "is_favorite": False,
        "created_at": now,
        "updated_at": now,
    }
    inserted = question_library_collection.insert_one(question_doc)
    question_doc["_id"] = inserted.inserted_id

    return jsonify({"message": "Question added", "question": serialize_question(question_doc)}), 201


def _get_question_or_none(question_id: str, company_id: str):
    try:
        object_id = ObjectId(question_id)
    except InvalidId:
        return None, None
    question = question_library_collection.find_one({"_id": object_id, "company_id": company_id})
    return question, object_id


@question_library_bp.route("/<question_id>", methods=["PUT"])
@jwt_required()
def update_question(question_id):
    company = get_current_company()
    question, object_id = _get_question_or_none(question_id, company["company_id"])
    if not question:
        return jsonify({"error": "Question not found"}), 404

    body = request.get_json(silent=True) or {}
    updates = {}
    for field in ("question_text", "role", "skill", "experience_level"):
        if field in body:
            updates[field] = (body.get(field) or "").strip()
    if "difficulty" in body:
        if body["difficulty"] not in VALID_DIFFICULTIES:
            return jsonify({"error": f"difficulty must be one of {VALID_DIFFICULTIES}."}), 400
        updates["difficulty"] = body["difficulty"]

    if not updates:
        return jsonify({"error": "No valid fields to update."}), 400

    updates["updated_at"] = datetime.now(timezone.utc)
    question_library_collection.update_one({"_id": object_id}, {"$set": updates})

    updated = question_library_collection.find_one({"_id": object_id})
    return jsonify({"message": "Question updated", "question": serialize_question(updated)}), 200


@question_library_bp.route("/<question_id>", methods=["DELETE"])
@jwt_required()
def delete_question(question_id):
    company = get_current_company()
    question, object_id = _get_question_or_none(question_id, company["company_id"])
    if not question:
        return jsonify({"error": "Question not found"}), 404

    question_library_collection.delete_one({"_id": object_id})
    return jsonify({"message": "Question deleted"}), 200


@question_library_bp.route("/<question_id>/favorite", methods=["POST"])
@jwt_required()
def toggle_favorite(question_id):
    company = get_current_company()
    question, object_id = _get_question_or_none(question_id, company["company_id"])
    if not question:
        return jsonify({"error": "Question not found"}), 404

    body = request.get_json(silent=True) or {}
    is_favorite = bool(body.get("favorite"))

    question_library_collection.update_one(
        {"_id": object_id},
        {"$set": {"is_favorite": is_favorite, "updated_at": datetime.now(timezone.utc)}},
    )
    return jsonify({"message": "Favorite updated", "is_favorite": is_favorite}), 200


# ---------------------------------------------------------------------------
# Saved question sets
# ---------------------------------------------------------------------------

@question_library_bp.route("/sets", methods=["GET"])
@jwt_required()
def list_sets():
    company = get_current_company()
    sets = list(question_sets_collection.find({"company_id": company["company_id"]}).sort("created_at", -1))

    populated = []
    for s in sets:
        question_ids = [ObjectId(qid) for qid in s.get("question_ids", []) if ObjectId.is_valid(qid)]
        questions = list(question_library_collection.find({"_id": {"$in": question_ids}}))
        serialized = serialize_set(s)
        serialized["questions"] = [serialize_question(q) for q in questions]
        populated.append(serialized)

    return jsonify({"sets": populated}), 200


@question_library_bp.route("/sets", methods=["POST"])
@jwt_required()
def create_set():
    company = get_current_company()
    body = request.get_json(silent=True) or {}

    name = (body.get("name") or "").strip()
    question_ids = body.get("question_ids") or []
    if not name:
        return jsonify({"error": "name is required."}), 400
    if not question_ids or not isinstance(question_ids, list):
        return jsonify({"error": "question_ids must be a non-empty list."}), 400

    now = datetime.now(timezone.utc)
    set_doc = {
        "company_id": company["company_id"],
        "name": name,
        "question_ids": question_ids,
        "created_at": now,
    }
    inserted = question_sets_collection.insert_one(set_doc)
    set_doc["_id"] = inserted.inserted_id

    return jsonify({"message": "Question set saved", "set": serialize_set(set_doc)}), 201


@question_library_bp.route("/sets/<set_id>", methods=["DELETE"])
@jwt_required()
def delete_set(set_id):
    company = get_current_company()
    try:
        object_id = ObjectId(set_id)
    except InvalidId:
        return jsonify({"error": "Invalid set id"}), 400

    result = question_sets_collection.delete_one({"_id": object_id, "company_id": company["company_id"]})
    if result.deleted_count == 0:
        return jsonify({"error": "Set not found"}), 404

    return jsonify({"message": "Set deleted"}), 200