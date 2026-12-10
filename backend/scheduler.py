"""
Agent 7: Scheduler
--------------------
Job: Based on Agent 5's recommendation and the seniority of the role,
decide what happens next -- schedule an L2 technical round, schedule an
HR round, or close out the candidate respectfully -- then notify them.

Design decisions (per the project guide's own framing of this agent):
1. This agent is MOSTLY rule-based logic with a thin AI layer on top. The
   "smart" part isn't the decision -- it's writing the natural-language
   notification email once the decision is made. That mirrors Agent 4's
   pattern: content generation is a separate concern from delivery.
2. Temperature = 0.6 for the email -- same reasoning as Agent 4, natural
   human-sounding writing benefits from some creative variation, while the
   decision logic itself stays fully deterministic (no LLM call at all).
3. For a college project, "scheduled slot" is just a next_step label + a
   notification email, not a real calendar integration -- exactly what the
   guide calls out as acceptable scope.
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

logger = logging.getLogger("scheduler")
logging.basicConfig(level=logging.INFO)

VALID_NEXT_STEPS = ("HR Round", "L2 Technical", "Reject")

SENIOR_KEYWORDS = ("senior", "lead", "principal", "staff")

# ---------------------------------------------------------------------------
# Step 1 -- pure rule-based decision. No AI call here at all.
# ---------------------------------------------------------------------------

def decide_next_step(overall_score: int, seniority: str) -> dict:
    """
    Deterministic decision: score + role seniority -> next_step.
    Senior/lead/principal/staff roles use a higher bar, since a strong score
    on a senior req should carry more weight before skipping straight to HR.
    """
    seniority_l = (seniority or "").lower()
    is_senior_role = any(k in seniority_l for k in SENIOR_KEYWORDS)

    hr_threshold = 75 if is_senior_role else 65
    l2_threshold = 45 if is_senior_role else 40

    if overall_score >= hr_threshold:
        next_step = "HR Round"
        reasoning = (
            f"Score of {overall_score} clears the {hr_threshold}+ bar for "
            f"{'a senior' if is_senior_role else 'this'} role -- moving straight to the HR round."
        )
    elif overall_score >= l2_threshold:
        next_step = "L2 Technical"
        reasoning = (
            f"Score of {overall_score} shows promise but falls short of the {hr_threshold} "
            "bar for HR -- one more technical round to confirm depth before deciding."
        )
    else:
        next_step = "Reject"
        reasoning = f"Score of {overall_score} falls below the {l2_threshold} minimum bar for this role."

    return {"next_step": next_step, "reasoning": reasoning}


# ---------------------------------------------------------------------------
# Step 2 -- thin AI layer: write the notification email for whatever
# decision was made above. Same content/delivery split as Agent 4.
# ---------------------------------------------------------------------------

EMAIL_SCHEMA_EXAMPLE = {
    "subject": "Update on your application -- Backend Software Engineer",
    "body": "Hi Jane,\n\nThank you for taking the time to interview with us...",
}

EMAIL_SYSTEM_PROMPT = f"""You write short, warm, professional recruiting notification emails
on behalf of a hiring company, addressed directly to a candidate.

You will be told the candidate's name, the job title, the company name, and which of
three outcomes applies: "HR Round" (moving forward to an HR conversation), "L2 Technical"
(moving forward to one more technical round), or "Reject" (not moving forward).

Write accordingly:
- "HR Round" or "L2 Technical": congratulate them briefly, tell them clearly what the next
  step is, and say the team will follow up shortly with scheduling -- do not invent a
  specific date/time.
- "Reject": be respectful, brief, and warm. Thank them for their time. Do not give detailed
  reasons for the rejection, and do not use discouraging language. Wish them well.

Never reveal internal scoring, rubric details, or interview questions.

Return ONLY valid JSON, no markdown, no preamble, matching exactly this schema:

{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""


def generate_notification_email(
    candidate_name: str, job_title: str, company_name: str, next_step: str
) -> Optional[dict]:
    if next_step not in VALID_NEXT_STEPS:
        raise ValueError(f"next_step must be one of {VALID_NEXT_STEPS}, got {next_step!r}")

    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=EMAIL_SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.6,
            response_mime_type="application/json",
        ),
    )

    user_message = (
        f"Candidate name: {candidate_name}\n"
        f"Job title: {job_title}\n"
        f"Company name: {company_name}\n"
        f"Outcome: {next_step}"
    )

    try:
        response = model.generate_content(user_message)
        raw_output = response.text.strip()
        parsed = json.loads(raw_output)
        parsed.setdefault("subject", f"Update on your application -- {job_title}")
        parsed.setdefault("body", "")
        return parsed
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Failed to generate notification email: %s", e)
        return None


if __name__ == "__main__":
    decision = decide_next_step(overall_score=82, seniority="Mid-level")
    print(json.dumps(decision, indent=2))

    email = generate_notification_email("Jane Doe", "Backend Software Engineer", "Acme Fintech", decision["next_step"])
    print(json.dumps(email, indent=2))
