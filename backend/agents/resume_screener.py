"""
Agent 2: Resume Screener
-------------------------
Job: Compare a resume against a job's required skills and return a 0-100
match score with reasoning.

Design decisions (same philosophy as Agent 1, plus one new idea):
1. Temperature = 0.1 -> same resume + same JD should score roughly the same
   every time. Consistency is the whole point of a scoring agent.
2. NEW IDEA vs Agent 1: an explicit SCORING RUBRIC is baked into the prompt.
   Without concrete numeric bands ("90-100 = exceptional..."), the model's
   internal sense of "what an 80 means" drifts from resume to resume — one
   candidate's 80 might mean something totally different from another's.
   The rubric anchors every score to the same yardstick.
3. This agent takes TWO inputs: the JD's structured JSON (from Agent 1) and
   the raw resume text. This is the assembly-line idea in action — Agent 2
   literally consumes Agent 1's output as part of its own input.
4. Same three-layer reliability pattern as Agent 1: exact schema shown in
   the prompt + response_mime_type="application/json" + try/except retry.
5. NEW: "candidate_experience_years" is extracted directly from the resume
   text (total years of professional experience). This is a REAL extraction,
   not invented -- if the resume doesn't state it clearly enough to infer,
   the model must return null rather than guess. Used later by the
   Candidate Comparison Dashboard.
"""

import os
import json
import logging
from typing import Optional

from dotenv import load_dotenv
import google.generativeai as genai

# ---------------------------------------------------------------------------
# Setup (identical pattern to jd_parser.py — same .env, same client)
# ---------------------------------------------------------------------------

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

if not GEMINI_API_KEY:
    raise EnvironmentError(
        "GEMINI_API_KEY is missing. Add it to your .env file. "
        "See the .env guidance provided alongside this file."
    )

genai.configure(api_key=GEMINI_API_KEY)

logger = logging.getLogger("resume_screener")
logging.basicConfig(level=logging.INFO)

# ---------------------------------------------------------------------------
# Output schema — what we want back from the model
# ---------------------------------------------------------------------------

SCORE_SCHEMA_EXAMPLE = {
    "match_score": 78,
    "score_band": "Strong match",
    "matched_skills": ["Python", "PostgreSQL"],
    "missing_skills": ["Kubernetes"],
    "experience_assessment": "Candidate has 4 years vs the 5 required — slightly under.",
    "candidate_experience_years": 4,
    "reasoning": "Strong technical overlap on core backend skills, but lacks the required years of experience and one nice-to-have skill.",
    "recommendation": "Proceed to interview",
}

# ---------------------------------------------------------------------------
# The rubric — this is the key design decision for this agent. Anchoring
# every score to the same numeric bands is what makes scores COMPARABLE
# across different candidates and different screening runs.
# ---------------------------------------------------------------------------

SCORING_RUBRIC = """
Score the resume from 0-100 using this exact rubric:

- 90-100 = Exceptional match: meets/exceeds all required skills and experience,
  plus most nice-to-have skills.
- 70-89  = Strong match: meets nearly all required skills and experience,
  minor gaps only.
- 50-69  = Moderate match: meets some required skills, notable gaps in
  either skills or experience.
- 30-49  = Weak match: meets few required skills, significant gaps.
- 0-29   = Not a match: meets almost none of the required skills.

"recommendation" must be one of exactly: "Proceed to interview", "Consider with reservations", "Reject".
- 70+ -> "Proceed to interview"
- 50-69 -> "Consider with reservations"
- below 50 -> "Reject"
"""

EXPERIENCE_EXTRACTION_RULES = """
Additionally, extract "candidate_experience_years": the candidate's total
years of professional, relevant work experience, as a NUMBER (integer or
one-decimal float, e.g. 4 or 4.5).

Rules for this field:
- Base it ONLY on what the resume actually states or clearly implies (e.g.
  explicit "5 years of experience", or summable date ranges of past roles).
- If the resume gives explicit employment date ranges, sum the total duration
  of relevant professional roles (not internships/education, unless the
  resume presents them as professional experience).
- If the resume does not contain enough information to determine this with
  reasonable confidence, return null. Do NOT guess or invent a number.
- Do not confuse this with the job's own min_experience_years requirement --
  this field is about the CANDIDATE, extracted from their resume only.
"""

SYSTEM_PROMPT = f"""You are a precise, consistent resume screening engine for a recruiting pipeline.

You will be given two things by the user:
1. A structured job description (JSON) — its required_skills, nice_to_have_skills,
   and min_experience_years are the ground truth for what this role needs.
2. Raw resume text for one candidate.

Your task: compare the resume against the job description and produce a match score.

{SCORING_RUBRIC}

{EXPERIENCE_EXTRACTION_RULES}

Return ONLY valid JSON. No markdown formatting, no code fences, no explanations,
no preamble. Your entire response must be a single JSON object that can be passed
directly to json.loads().

The JSON object MUST follow this exact schema and key names (types shown by example):

{json.dumps(SCORE_SCHEMA_EXAMPLE, indent=2)}

Rules:
- "match_score" must be an integer 0-100, chosen strictly according to the rubric above.
- "score_band" must be the exact label from the rubric that matches the score
  (e.g. "Exceptional match", "Strong match", "Moderate match", "Weak match", "Not a match").
- "matched_skills" and "missing_skills" must only reference skills that appear in the
  job description's required_skills or nice_to_have_skills — do not invent skills.
- "candidate_experience_years" must be a number or null, per the rules above -- never
  a string, never invented.
- "reasoning" should be 1-3 sentences, specific to this candidate, not generic filler.
- Never omit a key, even if a value must be an empty string, empty list, or null.
"""


# ---------------------------------------------------------------------------
# Core function
# ---------------------------------------------------------------------------

def screen_resume(resume_text: str, jd_json: dict, max_retries: int = 1) -> Optional[dict]:
    """
    Compares resume_text against jd_json (the structured output of Agent 1)
    and returns a dict matching SCORE_SCHEMA_EXAMPLE. Returns None if the
    model output can't be parsed as JSON after retries.
    """
    if not resume_text or not resume_text.strip():
        raise ValueError("resume_text is empty — nothing to screen.")
    if not jd_json:
        raise ValueError("jd_json is empty — Agent 2 needs Agent 1's output to compare against.")

    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.1,           # low temperature -> consistent scores
            response_mime_type="application/json",
        ),
    )

    # Combine both inputs into one clearly-labeled user message
    user_message = (
        "JOB DESCRIPTION (structured):\n"
        f"{json.dumps(jd_json, indent=2)}\n\n"
        "RESUME (raw text):\n"
        f"{resume_text}"
    )

    attempt = 0
    last_error = None

    while attempt <= max_retries:
        try:
            response = model.generate_content(user_message)
            raw_output = response.text.strip()

            parsed = json.loads(raw_output)

            for key in SCORE_SCHEMA_EXAMPLE.keys():
                parsed.setdefault(key, None)

            logger.info(
                "Resume screened successfully on attempt %d (score=%s, experience_years=%s)",
                attempt + 1,
                parsed.get("match_score"),
                parsed.get("candidate_experience_years"),
            )
            return parsed

        except (json.JSONDecodeError, ValueError) as e:
            last_error = e
            logger.warning(
                "Attempt %d: failed to parse Gemini output as JSON (%s). Retrying...",
                attempt + 1,
                e,
            )
            attempt += 1

    logger.error("Resume screening failed after %d attempts: %s", max_retries + 1, last_error)
    return None


# ---------------------------------------------------------------------------
# Manual test — run `python resume_screener.py` directly to try it out.
# This uses a fake JD dict so you don't need Agent 1 wired up yet to test.
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    sample_jd = {
        "title": "Data Analyst",
       "seniority": "Mid-level",
       "required_skills": ["SQL", "Excel", "Tableau"],
       "nice_to_have_skills": ["Python"],
       "min_experience_years": 2,
    }

    sample_resume = """
    Jane Doe — Backend Engineer
    4 years of experience building services in Python and PostgreSQL.
    Deployed and managed infrastructure on AWS. Familiar with Docker,
    but no hands-on Kubernetes or Kafka experience. Led a small team
    of 2 engineers on a billing platform rewrite.
    """

    result = screen_resume(sample_resume, sample_jd)
    print(json.dumps(result, indent=2))