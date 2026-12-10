"""
Agent 1: JD Parser
-------------------
Job: Convert unstructured job description (JD) text into structured JSON.

Design decisions (why this file looks the way it does):
1. Temperature = 0.1 -> we want the SAME JD to produce nearly IDENTICAL output
   every time. Low temperature = low randomness = high consistency.
2. The prompt shows the model the EXACT JSON schema inline, and explicitly
   says "return ONLY JSON". Describing a shape in prose is unreliable;
   showing the shape is reliable. This is the core prompting technique
   for this whole project.
3. We also set response_mime_type="application/json" on the Gemini call.
   This is a model-level constraint (not just a prompt instruction) that
   forces Gemini to emit valid JSON, which makes downstream parsing safer.
4. We still wrap json.loads in a try/except and retry once, because no
   safeguard is 100% guaranteed -> agents that talk to LLMs must always
   assume the response could be malformed.
"""

import os
import json
import logging
from typing import Optional

from dotenv import load_dotenv
import google.generativeai as genai

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

load_dotenv()  # reads the .env file into environment variables

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

if not GEMINI_API_KEY:
    raise EnvironmentError(
        "GEMINI_API_KEY is missing. Add it to your .env file. "
        "See the .env guidance provided alongside this file."
    )

genai.configure(api_key=GEMINI_API_KEY)

logger = logging.getLogger("jd_parser")
logging.basicConfig(level=logging.INFO)

# ---------------------------------------------------------------------------
# The exact schema we want back. Keeping it as a real dict (not just prose)
# lets us both: (a) inject it into the prompt as a literal example, and
# (b) reuse it later for validation if you want to get stricter.
# ---------------------------------------------------------------------------

JD_SCHEMA_EXAMPLE = {
    "title": "Senior Backend Engineer",
    "seniority": "Senior",
    "required_skills": ["Python", "PostgreSQL", "AWS"],
    "nice_to_have_skills": ["Kubernetes", "Kafka"],
    "min_experience_years": 5,
    "responsibilities": [
        "Design and maintain scalable backend services",
        "Mentor junior engineers",
    ],
    "employment_type": "Full-time",
    "location": "Remote",
}

SYSTEM_PROMPT = f"""You are a precise information-extraction engine.

Extract structured information from the job description provided by the user.

Return ONLY valid JSON. No markdown formatting, no code fences, no explanations,
no preamble, no trailing commentary. Your entire response must be a single JSON
object that can be passed directly to json.loads().

The JSON object MUST follow this exact schema and key names (types shown by example):

{json.dumps(JD_SCHEMA_EXAMPLE, indent=2)}

Rules:
- If a field cannot be determined from the text, use an empty string "" for
  strings, an empty list [] for lists, or null for numbers. Never omit a key.
- "min_experience_years" must be an integer (estimate reasonably if a range is given,
  e.g. "3-5 years" -> 3).
- Do not invent skills or responsibilities that are not implied by the text.
"""


# ---------------------------------------------------------------------------
# Core function
# ---------------------------------------------------------------------------

def parse_job_description(jd_text: str, max_retries: int = 1) -> Optional[dict]:
    """
    Sends raw JD text to Gemini and returns a structured dict matching
    JD_SCHEMA_EXAMPLE. Returns None if parsing fails after retries.
    """
    if not jd_text or not jd_text.strip():
        raise ValueError("jd_text is empty — nothing to parse.")

    model = genai.GenerativeModel(
        model_name=GEMINI_MODEL,
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.1,           # low temperature -> consistent extraction
            response_mime_type="application/json",
        ),
    )

    attempt = 0
    last_error = None

    while attempt <= max_retries:
        try:
            response = model.generate_content(jd_text)
            raw_output = response.text.strip()

            parsed = json.loads(raw_output)

            # basic shape check: make sure every expected key exists
            for key in JD_SCHEMA_EXAMPLE.keys():
                parsed.setdefault(key, None)

            logger.info("JD parsed successfully on attempt %d", attempt + 1)
            return parsed

        except (json.JSONDecodeError, ValueError) as e:
            last_error = e
            logger.warning(
                "Attempt %d: failed to parse Gemini output as JSON (%s). Retrying...",
                attempt + 1,
                e,
            )
            attempt += 1

    logger.error("JD parsing failed after %d attempts: %s", max_retries + 1, last_error)
    return None


# ---------------------------------------------------------------------------
# Manual test — run `python jd_parser.py` directly to try it out
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    sample_jd = """
    We're looking for a Data Analyst to join our growing team. The ideal
    candidate has 2-4 years of experience with SQL, Excel, and Tableau.
    Experience with Python is a plus but not required. You will build
    dashboards, analyze customer behavior trends, and present findings
    to stakeholders. Bachelor's degree in a quantitative field preferred.
    This is a hybrid role based in our Austin office.
    """

    result = parse_job_description(sample_jd)
    print(json.dumps(result, indent=2))