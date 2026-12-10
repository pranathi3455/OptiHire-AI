"""
agents/risk_detector.py
--------------------------
Hiring Risk Detector: extracts real, evidence-backed risk signals from a
candidate's resume against a job's requirements. Same three-layer JSON
reliability pattern as every other agent here.

Design principle: the LLM only EXTRACTS what's actually stated in the
resume/JD (raw facts + evidence quotes). All threshold judgments (is 8
months "job hopping"? is 90 days "long"? does salary exceed budget?) are
computed deterministically in Python (routes/candidates.py), not decided
by the model -- same content-vs-logic split as Agent 7's scheduler.

Critically: if the resume doesn't state something (notice period, salary
expectation), the corresponding field comes back null. This agent never
guesses a number that isn't actually in the text.
"""

import os
import json
import logging
from typing import Optional

from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

if not GEMINI_API_KEY:
    raise EnvironmentError("GEMINI_API_KEY is missing. Add it to your .env file.")

genai.configure(api_key=GEMINI_API_KEY)

logger = logging.getLogger("risk_detector")
logging.basicConfig(level=logging.INFO)

RISK_SCHEMA_EXAMPLE = {
    "average_job_tenure_months": 8,
    "job_hopping_evidence": "Held 4 roles across the last 3 years, each roughly 8 months long.",
    "notice_period_days": None,
    "notice_period_evidence": None,
    "stated_salary_expectation": None,
    "salary_expectation_evidence": None,
    "required_certification_missing": True,
    "missing_certification_name": "AWS Certified Solutions Architect",
    "certification_evidence": "The job requires this certification explicitly; the resume does not mention it.",
    "skills_experience_mismatch": False,
    "mismatch_evidence": None,
}

SYSTEM_PROMPT = f"""You are a careful, literal fact-extractor reviewing one candidate's
resume against one job's requirements, to surface real hiring-risk signals for a recruiter.

You will be given the job's structured requirements (JSON) and the candidate's raw resume text.

Extract ONLY what is actually stated or directly computable from the resume text. Never
invent, estimate, or infer a number that isn't genuinely supported by the text.

Specifically:
- "average_job_tenure_months": if the resume lists multiple past roles with date ranges,
  compute the average duration in months across those roles. If there's only one role, or
  dates aren't given clearly enough to compute this, return null.
- "notice_period_days": ONLY if the resume explicitly states a notice period (e.g. "30-day
  notice period", "immediate joiner" = 0). If not mentioned anywhere, return null -- do not guess.
- "stated_salary_expectation": ONLY if the resume explicitly states an expected salary/CTC
  figure (e.g. "Expected CTC: 15 LPA" -> 1500000). Convert to a plain number in the same
  units the job description's salary figures would use (assume annual). If not stated, null.
- "required_certification_missing": true only if the job description explicitly requires a
  named certification AND the resume does not mention holding it. If the job doesn't require
  any specific certification, this must be false.
- "skills_experience_mismatch": true only if there's a clear, specific contradiction between
  claimed skills and the years/depth of experience shown (e.g. claims "expert" in a skill
  they've only used for a few months). Do not flag ordinary, reasonable-looking resumes.
- Every "_evidence" field must be a short, literal quote or close paraphrase from the actual
  resume/JD text supporting that finding, or null if the corresponding field is null/false.

Return ONLY valid JSON matching exactly this schema:

{json.dumps(RISK_SCHEMA_EXAMPLE, indent=2)}

Never omit a key -- use null/false where nothing was found.
"""


def detect_hiring_risks(resume_text: str, jd_json: dict) -> Optional[dict]:
    if not resume_text or not resume_text.strip():
        raise ValueError("resume_text is empty -- nothing to analyze.")
    if not jd_json:
        raise ValueError("jd_json is empty.")

    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.1,  # low -- this is fact extraction, not creative writing
            response_mime_type="application/json",
        ),
    )

    user_message = (
        "JOB DESCRIPTION (structured):\n"
        f"{json.dumps(jd_json, indent=2)}\n\n"
        "RESUME (raw text):\n"
        f"{resume_text}"
    )

    try:
        response = model.generate_content(user_message)
        parsed = json.loads(response.text.strip())
        for key in RISK_SCHEMA_EXAMPLE.keys():
            parsed.setdefault(key, None)
        return parsed
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Failed to parse risk detector output: %s", e)
        return None