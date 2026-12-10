"""
Agent 5: Answer Evaluator
--------------------------
Job: Evaluate a candidate's interview answers -- whether they came from a
human-led interview, an AI-led interview (Agent 6's transcription), or a
submitted coding exercise -- and produce a final hiring recommendation.

Design decisions (same philosophy as Agent 2's screening rubric):
1. Temperature = 0.2 -> evaluation needs to be fair and consistent across
   candidates, similar reasoning to Agent 2's scoring.
2. This agent is agent-chained: it receives the job's structured JD AND the
   candidate's Agent 2 screening result (matched/missing skills), not just
   the raw question/answer pairs -- so it can weigh answers against the
   specific gaps Agent 2 already flagged, the same way Agent 3 does.
3. Each answer can carry its own "answer_type" ("speech" or "code"). The
   prompt branches internally: code answers are judged on correctness,
   complexity, and style; speech answers are judged on clarity, depth, and
   technical accuracy. Both branches return the SAME output shape, so
   Agent 7 (Scheduler) downstream never needs to know which type it was.
4. Same three-layer reliability pattern as every other agent here: exact
   schema shown in the prompt + response_mime_type="application/json" +
   try/except retry.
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
    raise EnvironmentError(
        "GEMINI_API_KEY is missing. Add it to your .env file. "
        "See the .env guidance provided alongside this file."
    )

genai.configure(api_key=GEMINI_API_KEY)

logger = logging.getLogger("answer_evaluator")
logging.basicConfig(level=logging.INFO)

# ---------------------------------------------------------------------------
# Output schema
# ---------------------------------------------------------------------------

EVALUATION_SCHEMA_EXAMPLE = {
    "overall_score": 82,
    "score_band": "Good",
    "recommendation": "Recommend",
    "summary": "Candidate demonstrated solid technical depth on core skills and communicated clearly, with one notable gap on system design.",
    "strengths": ["Clear explanation of REST API design tradeoffs", "Confident on Python fundamentals"],
    "concerns": ["Limited hands-on experience with multi-tenant data isolation"],
    "communication_clarity": 4,
    "technical_clarity": 4,
    "per_question_feedback": [
        {"question": "How would you design a REST API for X?", "score": 85, "feedback": "Strong, structured answer covering endpoints and error handling."}
    ],
}

RUBRIC = """
Score the overall interview from 0-100 using this exact rubric:

- 85-100 = score_band "Excellent", recommendation "Strongly Recommend": consistently strong,
  specific, technically accurate answers across nearly all questions.
- 70-84  = score_band "Good", recommendation "Recommend": mostly strong answers with minor gaps.
- 50-69  = score_band "Fair", recommendation "Recommend with Reservations": mixed quality,
  some answers vague or partially correct.
- 0-49   = score_band "Poor", recommendation "Do Not Recommend": answers are largely incorrect,
  evasive, or show a fundamental gap versus the role's requirements.

"recommendation" must be one of exactly: "Strongly Recommend", "Recommend",
"Recommend with Reservations", "Do Not Recommend" -- matching the score band above exactly.

Additionally, rate these two dimensions 1-5 (whole numbers only), based ONLY on the text of
the candidate's answers -- never invent signal you don't have:
- "communication_clarity": how clearly and coherently the candidate expressed their ideas in
  writing/transcript -- structure, directness, absence of rambling or vagueness.
- "technical_clarity": how precise and technically well-reasoned their answers were.
These are judgments about the TEXT ONLY. Do not reference tone of voice, confidence, nervousness,
eye contact, or anything else you cannot actually observe from the transcript.
"""

SYSTEM_PROMPT = f"""You are a fair, consistent interview evaluator for a recruiting pipeline.

You will be given, by the user:
1. A structured job description (JSON) -- its required_skills and seniority are the
   ground truth for what "good" looks like in this role.
2. The candidate's earlier resume-screening result (matched_skills, missing_skills,
   reasoning) -- use this to weigh answers against gaps that were already flagged.
3. A list of interview question/answer pairs. Each pair has a "category"
   (technical, behavioral, or gap_focused) and an "answer_type" ("speech" or "code").

Branch your judgment by answer_type:
- For "code" answers: assess correctness, time/space complexity, and code style.
- For "speech" answers (including typed transcripts): assess clarity, depth, and
  technical accuracy.
Both branches must still produce per-question feedback in the exact same shape.

{RUBRIC}

Return ONLY valid JSON. No markdown formatting, no code fences, no explanations,
no preamble. Your entire response must be a single JSON object that can be passed
directly to json.loads().

The JSON object MUST follow this exact schema and key names (types shown by example):

{json.dumps(EVALUATION_SCHEMA_EXAMPLE, indent=2)}

Rules:
- "overall_score" must be an integer 0-100, chosen strictly according to the rubric above.
- "score_band" and "recommendation" must be the exact matching pair from the rubric.
- "per_question_feedback" must have exactly one entry per question/answer pair given,
  in the same order, each with its own 0-100 "score".
- "strengths" and "concerns" should be short, specific bullet points -- not generic filler.
- "summary" should be 1-3 sentences.
- Never omit a key, even if a value must be an empty string, empty list, or null.
"""


def evaluate_answers(
    candidate_name: str,
    jd_json: dict,
    screening_result: dict,
    qa_pairs: list,
    max_retries: int = 1,
) -> Optional[dict]:
    """
    qa_pairs: list of dicts like
        {"question": "...", "answer": "...", "category": "technical", "answer_type": "speech"}
    Returns a dict matching EVALUATION_SCHEMA_EXAMPLE, or None if parsing fails
    after retries.
    """
    if not qa_pairs:
        raise ValueError("qa_pairs is empty -- nothing to evaluate.")
    if not jd_json:
        raise ValueError("jd_json is empty -- Agent 5 needs Agent 1's output to compare against.")

    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.2,
            response_mime_type="application/json",
        ),
    )

    user_message = (
        f"CANDIDATE: {candidate_name}\n\n"
        "JOB DESCRIPTION (structured):\n"
        f"{json.dumps(jd_json, indent=2)}\n\n"
        "RESUME SCREENING RESULT (Agent 2's earlier analysis):\n"
        f"{json.dumps(screening_result, indent=2)}\n\n"
        "INTERVIEW QUESTION/ANSWER PAIRS:\n"
        f"{json.dumps(qa_pairs, indent=2)}"
    )

    attempt = 0
    last_error = None

    while attempt <= max_retries:
        try:
            response = model.generate_content(user_message)
            raw_output = response.text.strip()

            parsed = json.loads(raw_output)

            for key in EVALUATION_SCHEMA_EXAMPLE.keys():
                parsed.setdefault(key, None)

            logger.info(
                "Answers evaluated successfully on attempt %d (score=%s)",
                attempt + 1,
                parsed.get("overall_score"),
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

    logger.error("Answer evaluation failed after %d attempts: %s", max_retries + 1, last_error)
    return None


if __name__ == "__main__":
    sample_jd = {
        "title": "Backend Software Engineer",
        "seniority": "Mid-level",
        "required_skills": ["Python", "Flask", "MongoDB"],
        "nice_to_have_skills": ["React"],
        "min_experience_years": 3,
    }
    sample_screening = {
        "match_score": 78,
        "matched_skills": ["Python", "Flask"],
        "missing_skills": ["MongoDB"],
        "reasoning": "Strong Python/Flask background but limited NoSQL experience.",
    }
    sample_qa = [
        {"question": "How would you design a multi-tenant schema in MongoDB?",
         "answer": "I'd add a company_id field to every document and filter every query by it.",
         "category": "technical", "answer_type": "speech"},
        {"question": "Tell me about a time you disagreed with a teammate.",
         "answer": "We disagreed on a database choice, I proposed a quick spike to compare both options.",
         "category": "behavioral", "answer_type": "speech"},
    ]
    result = evaluate_answers("Jane Doe", sample_jd, sample_screening, sample_qa)
    print(json.dumps(result, indent=2))
