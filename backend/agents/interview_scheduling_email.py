"""
agents/interview_scheduling_email.py
--------------------------------------
Smart Interview Planner (scoped for this project, same philosophy as
Agent 7's scheduler.py docstring: "scheduled slot" is a label + a
notification email, not a real calendar integration).

This agent only handles CONTENT generation for four email types:
  1. Proposing time slot options to a candidate
  2. Confirming which slot was picked
  3. Reminding the candidate ahead of a confirmed slot
  4. Notifying them of a reschedule

Delivery goes through the existing agents.email_sender.send_email(),
same content/delivery split as every other email agent in this project.
Conflict-avoidance and the actual slot bookkeeping live in the route
(routes/candidates.py), not here -- this file is content-only.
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

logger = logging.getLogger("interview_scheduling_email")
logging.basicConfig(level=logging.INFO)

EMAIL_SCHEMA_EXAMPLE = {
    "subject": "Interview scheduling -- Backend Software Engineer",
    "body": "Hi Jane,\n\nWe'd love to schedule your interview...",
}


def _model():
    return genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        generation_config=genai.GenerationConfig(
            temperature=0.6,
            response_mime_type="application/json",
        ),
    )


def _generate(system_prompt: str, user_message: str, fallback_subject: str) -> Optional[dict]:
    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=system_prompt,
        generation_config=genai.GenerationConfig(
            temperature=0.6,
            response_mime_type="application/json",
        ),
    )
    try:
        response = model.generate_content(user_message)
        parsed = json.loads(response.text.strip())
        parsed.setdefault("subject", fallback_subject)
        parsed.setdefault("body", "")
        return parsed
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Failed to generate scheduling email: %s", e)
        return None


def generate_slot_proposal_email(candidate_name, job_title, company_name, formatted_slots: list) -> Optional[dict]:
    """formatted_slots: list of human-readable strings, e.g.
    ['Tuesday, July 29 at 2:00 PM UTC', 'Wednesday, July 30 at 10:00 AM UTC']"""
    system_prompt = f"""You write short, warm, professional interview-scheduling emails on
behalf of a hiring company, addressed directly to a candidate.

You will be given the candidate's name, job title, company name, and a list of proposed
interview time slots. Write an email that:
- Congratulates them on reaching the interview stage.
- Clearly lists the proposed time options exactly as given (do not alter the times).
- Asks them to reply confirming which slot works, or to suggest an alternative if none work.
- Stays warm and concise.

Return ONLY valid JSON matching exactly this schema:
{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""
    user_message = (
        f"Candidate name: {candidate_name}\nJob title: {job_title}\nCompany name: {company_name}\n"
        f"Proposed slots:\n" + "\n".join(f"- {s}" for s in formatted_slots)
    )
    return _generate(system_prompt, user_message, f"Interview scheduling -- {job_title}")


def generate_slot_confirmed_email(candidate_name, job_title, company_name, formatted_slot: str) -> Optional[dict]:
    system_prompt = f"""You write short, warm, professional emails confirming a scheduled
interview time, on behalf of a hiring company, addressed directly to a candidate.

You will be given the candidate's name, job title, company name, and the confirmed time.
Write an email that clearly confirms this exact date/time, briefly notes the team looks
forward to speaking with them, and stays warm and concise.

Return ONLY valid JSON matching exactly this schema:
{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""
    user_message = (
        f"Candidate name: {candidate_name}\nJob title: {job_title}\nCompany name: {company_name}\n"
        f"Confirmed slot: {formatted_slot}"
    )
    return _generate(system_prompt, user_message, f"Interview confirmed -- {job_title}")


def generate_reminder_email(candidate_name, job_title, company_name, formatted_slot: str) -> Optional[dict]:
    system_prompt = f"""You write short, friendly reminder emails ahead of a scheduled
interview, on behalf of a hiring company, addressed directly to a candidate.

You will be given the candidate's name, job title, company name, and their confirmed
interview time. Write a brief, friendly reminder of that exact date/time. Stay warm,
brief, and not repetitive of a full re-explanation of the process.

Return ONLY valid JSON matching exactly this schema:
{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""
    user_message = (
        f"Candidate name: {candidate_name}\nJob title: {job_title}\nCompany name: {company_name}\n"
        f"Confirmed slot: {formatted_slot}"
    )
    return _generate(system_prompt, user_message, f"Reminder: your interview -- {job_title}")


def generate_reschedule_email(candidate_name, job_title, company_name) -> Optional[dict]:
    system_prompt = f"""You write short, apologetic-but-professional emails notifying a
candidate that their interview needs to be rescheduled, on behalf of a hiring company.

You will be given the candidate's name, job title, and company name. Write a brief,
sincere note that the previously scheduled time no longer works, apologize for the
inconvenience, and say new time options will follow shortly. Do not invent new times here.

Return ONLY valid JSON matching exactly this schema:
{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""
    user_message = f"Candidate name: {candidate_name}\nJob title: {job_title}\nCompany name: {company_name}"
    return _generate(system_prompt, user_message, f"Rescheduling your interview -- {job_title}")