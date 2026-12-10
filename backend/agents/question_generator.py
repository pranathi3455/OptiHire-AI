"""
Agent 3: Interview Question Generator
--------------------------------------
Job: Generate personalized interview questions for one specific candidate's
profile — not generic questions.

Design decisions (this agent is deliberately DIFFERENT from Agents 1 & 2):
1. Temperature = 0.7 (HIGH). Agents 1 & 2 needed consistency (extraction,
   scoring). This agent needs the OPPOSITE — two candidates with the same
   missing skill should not get word-for-word identical questions. Variety
   is a feature here, not a bug. This is the first place in the pipeline
   where "predictable" would actually make the product worse.
2. AGENT CHAINING: this agent does NOT read the raw resume again. It reads
   Agent 2's ANALYSIS — matched_skills, missing_skills, reasoning. That
   analysis is more useful than raw text because it's already distilled:
   Agent 3 gets to be smarter for free by building on Agent 2's work instead
   of re-deriving it. This is the single most important idea in this file.
3. Output is split into four fixed categories — technical, behavioral,
   gap-focused, and coding — so an interviewer gets a ready-to-use structure
   instead of an undifferentiated list. gap-focused questions map 1:1 onto
   missing_skills, and coding questions map onto matched_skills (so the
   candidate is asked to actually demonstrate a skill they claim to have).
4. Coding questions are answered as WRITTEN CODE, not speech -- the candidate
   types their solution in a code editor on the interview page. Agent 5
   (Answer Evaluator) already branches its judgment by answer_type ("code"
   vs "speech"), so no changes were needed there -- this agent just needs to
   tag these questions so the frontend renders a code input and the
   submission carries answer_type: "code".
5. Same three-layer JSON reliability pattern as Agents 1 & 2 (schema shown
   inline + response_mime_type + retry), because even a creative agent
   still needs to return machine-readable structure.
"""

import os
import json
import logging
from typing import Optional

from dotenv import load_dotenv
import google.generativeai as genai

# ---------------------------------------------------------------------------
# Setup (identical pattern to jd_parser.py / resume_screener.py — same .env)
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

logger = logging.getLogger("question_generator")
logging.basicConfig(level=logging.INFO)

# ---------------------------------------------------------------------------
# Output schema
# ---------------------------------------------------------------------------

QUESTIONS_SCHEMA_EXAMPLE = {
    "candidate_name": "Jane Doe",
    "technical_questions": [
        "Walk me through how you'd design a PostgreSQL schema for a high-write billing system.",
        "You mentioned deploying on AWS — how did you handle zero-downtime deploys?",
        "What's a tricky Python performance bug you've debugged in production?",
    ],
    "behavioral_questions": [
        "Tell me about a time you led a small team through a rewrite under a tight deadline.",
        "Describe a disagreement you had with a teammate about a technical decision.",
        "What's a project you're proud of, and what would you do differently now?",
    ],
    "gap_focused_questions": [
        "You haven't worked hands-on with Kubernetes — how would you approach ramping up on it in your first 90 days?",
        "This role uses Kafka for event streaming — have you worked with any similar messaging systems, even indirectly?",
    ],
    "coding_questions": [
        "Write a function that takes a list of integers and returns the two numbers that sum to a given target (classic two-sum), in Python.",
        "Write a function that checks whether a string of brackets ( { [ is balanced, in Python.",
    ],
    "total_questions": 10,
}

SYSTEM_PROMPT = f"""You are an expert technical interviewer who writes sharp, specific
interview questions tailored to one individual candidate.

You will be given, by the user:
1. The job description context (title, required_skills, nice_to_have_skills).
2. Agent 2's screening analysis for this specific candidate: matched_skills,
   missing_skills, experience_assessment, and reasoning.

Your task: write interview questions for THIS candidate, split into four categories:

- 3 "technical_questions": Grounded in the candidate's MATCHED skills. Ask them
  to go deep on something they claim to know, not textbook trivia. These are
  answered verbally/in writing -- no code required.
- 3 "behavioral_questions": About teamwork, ownership, conflict, growth — tied
  to seniority level and responsibilities in the JD where possible.
- 2 "gap_focused_questions": Each one should directly probe ONE of the
  candidate's missing_skills or a concern raised in the reasoning. These
  should never be accusatory — frame them as "how would you approach..."
  rather than "why don't you know...".
- 2 "coding_questions": Self-contained coding problems the candidate will
  SOLVE BY WRITING ACTUAL CODE (not describing an approach in words). Pick a
  programming language from the candidate's matched_skills if one appears
  there (e.g. if "Python" or "JavaScript" is a matched skill, write the
  problem for that language); if no programming language appears in
  matched_skills, default to Python and say so in the question text. Each
  question must be fully self-contained (state the function signature/inputs/
  outputs clearly) so the candidate can solve it without asking follow-up
  questions. Keep problems solvable in a few minutes -- classic, well-scoped
  problems (e.g. two-sum, reversing a string, balanced brackets, FizzBuzz
  variants, simple array/string manipulation) are appropriate; avoid multi-hour
  system design problems here.

Vary phrasing and specific angles between candidates — do not reuse the same
question wording for different people even if they're missing the same skill.
Be concrete and reference the candidate's actual background where possible;
avoid generic questions that could apply to anyone.

Return ONLY valid JSON. No markdown formatting, no code fences, no explanations,
no preamble. Your entire response must be a single JSON object that can be passed
directly to json.loads().

The JSON object MUST follow this exact schema and key names (types shown by example):

{json.dumps(QUESTIONS_SCHEMA_EXAMPLE, indent=2)}

Rules:
- "technical_questions" must have exactly 3 items.
- "behavioral_questions" must have exactly 3 items.
- "gap_focused_questions" must have exactly 2 items (one per missing skill if
  there are 2+ missing skills; if there's only 1 missing skill, make the second
  question probe the weakest point mentioned in the reasoning instead).
- "coding_questions" must have exactly 2 items, per the rules above.
- "total_questions" must always be 10.
- Never omit a key.
"""


# ---------------------------------------------------------------------------
# Core function
# ---------------------------------------------------------------------------

def generate_interview_questions(
    candidate_name: str,
    jd_json: dict,
    screening_result: dict,
    max_retries: int = 1,
) -> Optional[dict]:
    """
    Generates personalized interview questions using the JD context and
    Agent 2's screening_result (NOT the raw resume — that's the chaining idea).
    Returns a dict matching QUESTIONS_SCHEMA_EXAMPLE, or None if parsing fails.
    """
    if not candidate_name:
        raise ValueError("candidate_name is required.")
    if not jd_json:
        raise ValueError("jd_json is empty — Agent 3 needs job context.")
    if not screening_result:
        raise ValueError("screening_result is empty — Agent 3 needs Agent 2's output.")

    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.7,           # HIGH on purpose — this agent wants variety
            response_mime_type="application/json",
        ),
    )

    user_message = (
        f"CANDIDATE NAME: {candidate_name}\n\n"
        "JOB DESCRIPTION CONTEXT:\n"
        f"{json.dumps({k: jd_json.get(k) for k in ('title', 'required_skills', 'nice_to_have_skills', 'seniority')}, indent=2)}\n\n"
        "AGENT 2 SCREENING ANALYSIS FOR THIS CANDIDATE:\n"
        f"{json.dumps(screening_result, indent=2)}"
    )

    attempt = 0
    last_error = None

    while attempt <= max_retries:
        try:
            response = model.generate_content(user_message)
            raw_output = response.text.strip()

            parsed = json.loads(raw_output)

            for key in QUESTIONS_SCHEMA_EXAMPLE.keys():
                parsed.setdefault(key, None)

            logger.info(
                "Generated questions successfully on attempt %d for %s",
                attempt + 1,
                candidate_name,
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

    logger.error("Question generation failed after %d attempts: %s", max_retries + 1, last_error)
    return None


# ---------------------------------------------------------------------------
# Manual test — run `python question_generator.py` directly.
# Uses fake JD + Agent 2 output so you can test without the earlier agents wired up.
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    sample_jd = {
        "title": "Data Analyst",
    "seniority": "Mid-level",
    "required_skills": ["SQL", "Excel", "Tableau"],
    "nice_to_have_skills": ["Python"],
    "min_experience_years": 2,
    }

    sample_screening_result = {
        "match_score": 35,
    "score_band": "Weak match",
    "matched_skills": ["Python"],
    "missing_skills": ["SQL", "Excel", "Tableau"],
    "experience_assessment": "Candidate has 4 years of experience, which meets the minimum requirement, but the experience is in Backend Engineering rather than Data Analysis.",
    "reasoning": "The candidate's background is exclusively in backend engineering and infrastructure, lacking the core data analysis skills (SQL, Excel, Tableau) required for this role.",
    "recommendation": "Reject",
    }

    result = generate_interview_questions(
        candidate_name="Jane Doe",
        jd_json=sample_jd,
        screening_result=sample_screening_result,
    )
    print(json.dumps(result, indent=2))