"""
agents/offer_email.py
-----------------------
Small addition to the pipeline: generates the offer email once a
recruiter decides to extend an offer to a candidate. Delivery still goes
through the existing agents.email_sender.send_email() -- this file only
handles content generation, same content/delivery split as every other
email-generating agent here (Agent 4, Agent 7).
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

logger = logging.getLogger("offer_email")
logging.basicConfig(level=logging.INFO)

EMAIL_SCHEMA_EXAMPLE = {
    "subject": "An offer from Acme Fintech -- Backend Software Engineer",
    "body": "Hi Jane,\n\nWe're delighted to offer you the role of...",
}

SYSTEM_PROMPT = f"""You write warm, professional, genuinely exciting job offer emails
on behalf of a hiring company, addressed directly to a candidate.

You will be told the candidate's name, the job title, and the company name.

Write a short offer email that:
- Congratulates them warmly and clearly states this is a job offer for the named role.
- Says the hiring team will follow up shortly with full details (compensation,
  start date, paperwork) -- do NOT invent specific salary figures, start dates,
  or benefits, since you don't have that information.
- Asks them to reply to confirm their interest in accepting.
- Keeps a genuinely warm, human tone -- this is good news for the candidate.

Return ONLY valid JSON, no markdown, no preamble, matching exactly this schema:

{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""


def generate_offer_email(candidate_name: str, job_title: str, company_name: str) -> Optional[dict]:
    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.6,
            response_mime_type="application/json",
        ),
    )

    user_message = (
        f"Candidate name: {candidate_name}\n"
        f"Job title: {job_title}\n"
        f"Company name: {company_name}"
    )

    try:
        response = model.generate_content(user_message)
        raw_output = response.text.strip()
        parsed = json.loads(raw_output)
        parsed.setdefault("subject", f"An offer from {company_name} -- {job_title}")
        parsed.setdefault("body", "")
        return parsed
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Failed to generate offer email: %s", e)
        return None