"""
routes/copilot.py
------------------
Agent 8: AI Hiring Copilot.
  POST /ask -> recruiter asks a natural-language question about their
               jobs/candidates; answered by Gemini, grounded only in
               this company's own MongoDB data (see agents/hiring_copilot.py).

Body (JSON):
  {
    "message": "Show me the top 5 React developers",
    "job_id": "<optional - scope the question to one job>",
    "conversation_history": [ <optional - prior turns, if you want multi-turn chat> ]
  }
"""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from google.api_core.exceptions import ResourceExhausted

from agents.hiring_copilot import ask_hiring_copilot
from utils.auth_helper import get_current_company

copilot_bp = Blueprint("copilot", __name__)


@copilot_bp.route("/ask", methods=["POST"])
@jwt_required()
def ask_copilot():
    company = get_current_company()

    body = request.get_json(silent=True) or {}
    message = (body.get("message") or "").strip()
    job_id = body.get("job_id")
    conversation_history = body.get("conversation_history")

    if not message:
        return jsonify({"error": "message is required."}), 400

    try:
        answer = ask_hiring_copilot(
            company_id=company["company_id"],
            message=message,
            job_id=job_id,
            conversation_history=conversation_history,
        )
    except ResourceExhausted:
        return jsonify({
            "error": "Hiring Copilot has reached Gemini's request limit. Please wait a little and try again."
        }), 429

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Unexpected error asking the copilot: {e}"}), 500

    if answer is None:
        return jsonify({"error": "Could not get a response from the copilot. Please try again."}), 500

    # ask_hiring_copilot may return either a plain string, or a dict
    # (e.g. {"answer": "...", "sources": [...]}) depending on how you
    # wrote its final return statement. This handles either shape.
    if isinstance(answer, dict):
        return jsonify({"message": "Copilot responded", **answer}), 200
    return jsonify({"message": "Copilot responded", "answer": answer}), 200
