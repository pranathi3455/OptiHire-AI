"""
Interview Invite Email Generator
---------------------------------
Job: Write the email a candidate receives containing their unique AI
interview link, clear instructions, and the rules of the interview
(camera/mic required, no tab-switching, time limit, link expiry).

Same content/delivery split as Agent 4 and Agent 7's notification email --
this only generates the text. Delivery still goes through the existing
agents.email_sender.send_email function.

Temperature 0.6, same reasoning as Agent 4: natural, human-sounding writing
benefits from some variation, but the actual facts (link, deadline, rules)
are injected as plain data, not left to the model to invent.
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

logger = logging.getLogger("interview_invite")
logging.basicConfig(level=logging.INFO)

EMAIL_SCHEMA_EXAMPLE = {
    "subject": "Your AI interview for Backend Software Engineer at Acme Fintech",
    "body": "Hi Jane,\n\nThank you for your application...",
}

SYSTEM_PROMPT = f"""You write a clear, warm, professional email inviting a job candidate to
complete a self-serve AI-led interview.

You will be given: the candidate's name, the job title, the company name, the interview link,
the time limit in minutes, and the exact deadline (date) after which the link stops working.

The email MUST clearly communicate, in plain language:
- Congratulations / thanks for their application, and that this is the next step
- The link is personal to them and should not be shared
- They'll need a working camera and microphone
- The interview has a fixed time limit (state the exact number of minutes given to you)
- They must stay on the interview tab/window for the whole interview -- switching away or
  minimizing will end the interview automatically
- The link expires at the exact deadline given to you, after which it will no longer work
- A brief, encouraging closing line

Do not invent any facts (times, dates, numbers) beyond what you were given. Do not reveal
the actual interview questions.

Return ONLY valid JSON, no markdown, no preamble, matching exactly this schema:

{json.dumps(EMAIL_SCHEMA_EXAMPLE, indent=2)}
"""


def generate_invite_email(
    candidate_name: str,
    job_title: str,
    company_name: str,
    interview_link: str,
    time_limit_minutes: int,
    expires_at_display: str,
) -> Optional[dict]:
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
        f"Company name: {company_name}\n"
        f"Interview link: {interview_link}\n"
        f"Time limit (minutes): {time_limit_minutes}\n"
        f"Link expires at: {expires_at_display}"
    )

    try:
        response = model.generate_content(user_message)
        raw_output = response.text.strip()
        parsed = json.loads(raw_output)
        parsed.setdefault("subject", f"Your AI interview for {job_title}")
        parsed.setdefault("body", "")
        return parsed
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Failed to generate interview invite email: %s", e)
        return None
