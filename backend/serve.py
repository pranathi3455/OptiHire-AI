"""
serve.py
----------
Runs the OptiHire backend using Waitress instead of Flask's built-in
development server.

Why this file exists: Flask's "python app.py" workflow prints a warning
every time ("This is a development server. Do not use it in a production
deployment.") because its built-in server is single-threaded, has no
proper request queueing, and isn't hardened for real traffic. Waitress is
a lightweight, pure-Python production-grade WSGI server — no warning, no
extra infrastructure (like nginx/gunicorn) required, and it still runs
with one simple command, which fits a college project perfectly.

Use this for demos, screen recordings, or anything you want to look
polished. Keep using "python app.py" for day-to-day development, since
Flask's debug mode gives you interactive error pages that Waitress does
not.

Run with: python serve.py
"""

import os
from waitress import serve
from dotenv import load_dotenv

from app import app

load_dotenv()

if __name__ == "__main__":
    host = "127.0.0.1"
    port = int(os.getenv("PORT", 5000))

    print(f"Serving OptiHire backend (production mode) on http://{host}:{port}")
    serve(app, host=host, port=port)
