"""
app.py
--------
Entry point for the OptiHire backend. Creates the Flask app, wires up
JWT authentication, and registers every route blueprint.

Run with: python app.py
"""

import os
from flask import Flask
from flask_jwt_extended import JWTManager
from dotenv import load_dotenv

from routes.auth import auth_bp
from routes.settings import settings_bp
from routes.jobs import jobs_bp
from routes.candidates import candidates_bp
from routes.pipeline import pipeline_bp
from routes.public import public_bp
from routes.copilot import copilot_bp
from routes.analytics import analytics_bp
from routes.recommendations import recommendations_bp
from routes.question_library import question_library_bp


load_dotenv()

from flask_cors import CORS

app = Flask(__name__)
CORS(app)  

app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY")
if not app.config["JWT_SECRET_KEY"]:
    raise EnvironmentError("JWT_SECRET_KEY is missing from your .env file.")

jwt = JWTManager(app)

app.register_blueprint(auth_bp, url_prefix="/api/auth")
app.register_blueprint(settings_bp, url_prefix="/api/settings")
app.register_blueprint(jobs_bp, url_prefix="/api/jobs")
app.register_blueprint(candidates_bp, url_prefix="/api/candidates")
app.register_blueprint(pipeline_bp, url_prefix="/api/pipeline")
app.register_blueprint(public_bp, url_prefix="/api/public")
app.register_blueprint(copilot_bp, url_prefix="/api/copilot")
app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
app.register_blueprint(recommendations_bp, url_prefix="/api/recommendations")
app.register_blueprint(question_library_bp, url_prefix="/api/question-library")
# pipeline_bp is added in a later step, once routes/pipeline.py is in place


@app.route("/")
def health_check():
    return {"status": "OptiHire backend is running"}, 200


if __name__ == "__main__":
    app.run(debug=True, port=5000, use_reloader=False)
