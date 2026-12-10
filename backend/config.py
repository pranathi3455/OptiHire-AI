"""
config.py
-----------
Single source of truth for environment variables used across the backend.

Why this file exists (per the database setup guide): instead of scattering
os.getenv("SOME_KEY") calls across every agent and route, every file imports
this one Config class and reads Config.MONGODB_URI, Config.DB_NAME, etc.
One place to look if a value is wrong; one place to add a new setting later.

This reuses the SAME .env variable names you already have working
(MONGODB_URI, MONGODB_DB_NAME) rather than introducing new ones — no need
to touch your .env file for this step.
"""

import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # --- Database ---
    MONGODB_URI = os.getenv("MONGODB_URI")
    DB_NAME = os.getenv("MONGODB_DB_NAME", "optihire")

    # --- Gemini (already used by your 7 agents) ---
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")

    # --- Email delivery ---
    RESEND_API_KEY = os.getenv("RESEND_API_KEY")
    DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL")
    GMAIL_ADDRESS = os.getenv("GMAIL_ADDRESS")
    GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD")


# Fail loudly and early if the one non-negotiable value is missing —
# every route and agent depends on this, so better to know at startup
# than to hit a confusing error deep inside a request later.
if not Config.MONGODB_URI:
    raise EnvironmentError("MONGODB_URI is missing from your .env file.")
