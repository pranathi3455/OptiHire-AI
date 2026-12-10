"""
agents/hiring_copilot.py
-------------------------
Agent 8: AI Hiring Copilot.

A ChatGPT-like assistant for recruiters, scoped to their own company's
data. Pulls this company's jobs + candidates from MongoDB, compacts the
key fields, and asks Gemini to answer grounded ONLY in that data --
never inventing candidates, scores, or reasons that aren't in the DB.

Used by routes/copilot.py (POST /api/copilot/ask).
"""

import os
import json
import logging

from dotenv import load_dotenv
import google.generativeai as genai
from google.api_core.exceptions import ResourceExhausted

from utils.db import candidates_collection, jobs_collection

# ---------------------------------------------------------------------------
# Setup (same pattern as agents/email_sender.py)
# ---------------------------------------------------------------------------

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

if not GEMINI_API_KEY:
    raise EnvironmentError("GEMINI_API_KEY is missing. Add it to your .env file.")

genai.configure(api_key=GEMINI_API_KEY)

logger = logging.getLogger("hiring_copilot")
logging.basicConfig(level=logging.INFO)

MAX_CANDIDATES = 150  # cap how many candidates we pull into context, to stay within token limits

SYSTEM_INSTRUCTIONS = """You are the AI Hiring Copilot inside OptiHire, a recruiting platform.

You will be given a JSON snapshot of ONE company's jobs and candidates.
Answer the recruiter's question using ONLY the data provided below.

Rules you must always follow:
- Never invent a candidate, score, skill, or reason that isn't in the data.
- If the data doesn't contain enough information to answer, say so plainly
  instead of guessing.
- When asked to compare, rank, or shortlist candidates, base it strictly
  on the match_score, evaluation, and recommendation fields provided.
- When asked "why was X rejected", quote/paraphrase the actual reasoning
  or evaluation fields for that candidate -- don't make up a justification.
- Keep answers concise and recruiter-friendly (short paragraphs or simple
  numbered/dashed lists), not walls of text.
- IMPORTANT: this response is displayed in a plain-text chat widget with
  NO markdown rendering. Never use markdown syntax of any kind -- no
  **bold**, no _italics_, no ## headers, no markdown bullet characters.
  For emphasis, just write the name/word plainly (e.g. "Priya Sharma" not
  "**Priya Sharma**"). For lists, use plain numbering like "1. Priya Sharma
  - Backend Software Engineer - Match Score: 95" on its own line.
"""


def _compact_candidate(candidate: dict) -> dict:
    """Strips a raw candidate document down to just the fields the
    copilot needs to reason about -- keeps the prompt small and avoids
    ObjectId/datetime JSON-serialization issues."""
    evaluation = candidate.get("evaluation") or {}
    scheduling = candidate.get("scheduling") or {}

    return {
        "candidate_name": candidate.get("candidate_name"),
        "candidate_email": candidate.get("candidate_email"),
        "job_id": candidate.get("job_id"),
        "match_score": candidate.get("match_score"),
        "score_band": candidate.get("score_band"),
        "matched_skills": candidate.get("matched_skills"),
        "missing_skills": candidate.get("missing_skills"),
        "recommendation": candidate.get("recommendation"),
        "reasoning": candidate.get("reasoning"),
        "status": candidate.get("status"),
        "evaluation_overall_score": evaluation.get("overall_score"),
        "evaluation_strengths": evaluation.get("strengths"),
        "evaluation_concerns": evaluation.get("concerns"),
        "next_step": scheduling.get("next_step"),
        "next_step_reasoning": scheduling.get("reasoning"),
    }


def _compact_job(job: dict) -> dict:
    return {
        "job_id": str(job.get("_id")),
        "title": job.get("title"),
        "seniority": job.get("seniority"),
        "required_skills": job.get("required_skills", []),
        "min_experience_years": job.get("min_experience_years"),
        "status": job.get("status"),
    }


def _build_context(company_id: str, job_id: str = None) -> str:
    """Fetches and compacts this company's jobs + candidates into a JSON
    string to hand Gemini as grounding data."""
    jobs = list(jobs_collection.find({"company_id": company_id}))

    candidate_query = {"company_id": company_id}
    if job_id:
        candidate_query["job_id"] = job_id

    candidates = list(
        candidates_collection.find(candidate_query).sort("match_score", -1).limit(MAX_CANDIDATES)
    )

    context = {
        "jobs": [_compact_job(j) for j in jobs],
        "candidates": [_compact_candidate(c) for c in candidates],
    }
    return json.dumps(context, default=str)


def ask_hiring_copilot(company_id: str, message: str, job_id: str = None, conversation_history: list = None):
    """
    Answers a recruiter's question, grounded in this company's own
    MongoDB data.

    Args:
        company_id: the logged-in recruiter's company_id (multi-tenancy scope)
        message: the recruiter's natural-language question
        job_id: optional - scope the context to just one job's candidates
        conversation_history: optional - list of {"role": "user"/"model", "parts": [text]}
                               dicts from earlier turns, for multi-turn chat

    Returns:
        A string answer, or None if something went wrong.
    """
    try:
        context_json = _build_context(company_id, job_id)

        prompt = (
            f"{SYSTEM_INSTRUCTIONS}\n\n"
            f"COMPANY DATA (JSON):\n{context_json}\n\n"
            f"RECRUITER'S QUESTION:\n{message}"
        )

        model = genai.GenerativeModel(
            GEMINI_MODEL,
            generation_config={"temperature": 0.3},
        )

        if conversation_history:
            chat = model.start_chat(history=conversation_history)
            response = chat.send_message(prompt)
        else:
            response = model.generate_content(prompt)

        answer = (response.text or "").strip()
        if not answer:
            logger.error("Gemini returned an empty response for the hiring copilot.")
            return None

        return answer

    except ResourceExhausted:
        logger.warning(
            "Gemini rate limit reached for hiring copilot.",
            exc_info=True
        )
        raise

    except Exception:
        logger.exception("hiring_copilot: failed to get a response from Gemini")
        return None