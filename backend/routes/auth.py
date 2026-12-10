"""
routes/auth.py
------------------
Company signup, email verification (OTP), and login.

Flow:
  POST /signup       -> creates an unverified company, emails a 6-digit OTP
  POST /verify-otp   -> confirms the OTP, marks the company verified
  POST /resend-otp   -> issues a fresh OTP if the old one expired
  POST /login        -> issues a JWT for a verified company

The JWT's identity is set to the company's MongoDB _id as a string —
that's the exact value utils/auth_helper.py expects to find later.
"""

import os
import random
import smtplib
from datetime import datetime, timedelta, timezone
from email.mime.text import MIMEText
from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests
import bcrypt
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required

from utils.db import companies_collection, otp_collection
from utils.auth_helper import get_current_company
from bson import ObjectId

auth_bp = Blueprint("auth", __name__)

GMAIL_ADDRESS = os.getenv("GMAIL_ADDRESS")
GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD")

# The database guide's example used a 1-minute OTP window — too short for
# a real person to check their inbox and type a code. 10 minutes keeps the
# same TTL-index pattern (expires_at + expireAfterSeconds=0) but is usable.
OTP_VALID_MINUTES = 10


def _generate_otp() -> str:
    return f"{random.randint(0, 999999):06d}"


def _send_otp_email(to_email: str, otp: str) -> bool:
    """Sends a plain OTP email via Gmail SMTP. Returns True/False, never raises."""
    try:
        msg = MIMEText(
            f"Your OptiHire verification code is: {otp}\n\n"
            f"This code expires in {OTP_VALID_MINUTES} minutes."
        )
        msg["Subject"] = "Verify your OptiHire account"
        msg["From"] = f"OptiHire <{GMAIL_ADDRESS}>"
        msg["To"] = to_email

        with smtplib.SMTP("smtp.gmail.com", 587) as server:
            server.starttls()
            server.login(GMAIL_ADDRESS, GMAIL_APP_PASSWORD)
            server.sendmail(GMAIL_ADDRESS, [to_email], msg.as_string())
        return True
    except Exception as e:
        print(f"Failed to send OTP email: {e}")
        return False
    
def _send_reset_email(to_email: str, otp: str) -> bool:
    """Sends a password reset code via Gmail SMTP. Returns True/False, never raises."""
    try:
        msg = MIMEText(
            f"Your OptiHire password reset code is: {otp}\n\n"
            f"This code expires in {OTP_VALID_MINUTES} minutes. "
            f"If you didn't request this, you can ignore this email."
        )
        msg["Subject"] = "Reset your OptiHire password"
        msg["From"] = f"OptiHire <{GMAIL_ADDRESS}>"
        msg["To"] = to_email

        with smtplib.SMTP("smtp.gmail.com", 587) as server:
            server.starttls()
            server.login(GMAIL_ADDRESS, GMAIL_APP_PASSWORD)
            server.sendmail(GMAIL_ADDRESS, [to_email], msg.as_string())
        return True
    except Exception as e:
        print(f"Failed to send reset email: {e}")
        return False


@auth_bp.route("/signup", methods=["POST"])
def signup():
    body = request.get_json(silent=True) or {}
    company_name = (body.get("company_name") or "").strip()
    full_name = (body.get("full_name") or "").strip()
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    if not all([company_name, full_name, email, password]):
        return jsonify({"error": "company_name, full_name, email, and password are all required."}), 400

    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    if companies_collection.find_one({"email": email}):
        return jsonify({"error": "An account with this email already exists."}), 409

    hashed_password = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    company_doc = {
        "email": email,
        "password": hashed_password,
        "company_name": company_name,
        "full_name": full_name,
        "is_verified": False,
        "company_logo_url": None,
        "created_at": datetime.now(timezone.utc),
    }
    inserted = companies_collection.insert_one(company_doc)
    company_id = str(inserted.inserted_id)

    otp = _generate_otp()
    otp_collection.insert_one({
        "email": email,
        "otp": otp,
        "company_id": company_id,
        "purpose": "signup",
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=OTP_VALID_MINUTES),
    })

    email_sent = _send_otp_email(email, otp)

    return jsonify({
        "message": (
            "Account created. Check your email for a verification code."
            if email_sent else
            "Account created, but the verification email failed to send. Use /resend-otp to try again."
        ),
        "company_id": company_id,
    }), 201


@auth_bp.route("/verify-otp", methods=["POST"])
def verify_otp():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    otp = (body.get("otp") or "").strip()

    if not email or not otp:
        return jsonify({"error": "email and otp are both required."}), 400

    record = otp_collection.find_one({"email": email, "otp": otp, "purpose": {"$ne": "password_reset"}})
    if not record:
        return jsonify({"error": "Invalid or expired code."}), 400

    if record["expires_at"] < datetime.now(timezone.utc):
        otp_collection.delete_one({"_id": record["_id"]})
        return jsonify({"error": "This code has expired. Request a new one."}), 400

    companies_collection.update_one({"email": email}, {"$set": {"is_verified": True}})
    otp_collection.delete_one({"_id": record["_id"]})

    return jsonify({"message": "Email verified. You can now log in."}), 200


@auth_bp.route("/resend-otp", methods=["POST"])
def resend_otp():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()

    if not email:
        return jsonify({"error": "email is required."}), 400

    company = companies_collection.find_one({"email": email})
    if not company:
        return jsonify({"error": "No account found for this email."}), 404
    if company.get("is_verified"):
        return jsonify({"error": "This account is already verified."}), 400

    otp_collection.delete_many({"email": email})  # clear any stale codes first

    otp = _generate_otp()
    otp_collection.insert_one({
        "email": email,
        "otp": otp,
        "company_id": str(company["_id"]),
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=OTP_VALID_MINUTES),
    })
    _send_otp_email(email, otp)

    return jsonify({"message": "A new verification code has been sent."}), 200


@auth_bp.route("/login", methods=["POST"])
def login():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    if not email or not password:
        return jsonify({"error": "email and password are both required."}), 400

    company = companies_collection.find_one({"email": email})
    if not company:
        return jsonify({"error": "Invalid email or password."}), 401
    
    if not company.get("password"):
        return jsonify({"error": "This account uses Google sign-in. Please use the Google button."}), 400

    if not bcrypt.checkpw(password.encode("utf-8"), company["password"].encode("utf-8")):
        return jsonify({"error": "Invalid email or password."}), 401

    if not company.get("is_verified"):
        return jsonify({"error": "Please verify your email before logging in."}), 403

    access_token = create_access_token(identity=str(company["_id"]))

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "company": {
            "company_id": str(company["_id"]),
            "company_name": company["company_name"],
            "full_name": company["full_name"],
            "email": company["email"],
        },
    }), 200

    
    
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")


@auth_bp.route("/google-login", methods=["POST"])
def google_login():
    body = request.get_json(silent=True) or {}
    token = body.get("id_token")

    if not token:
        return jsonify({"error": "id_token is required."}), 400
    if not GOOGLE_CLIENT_ID:
        return jsonify({"error": "Google sign-in isn't configured on this server yet."}), 500

    try:
        payload = google_id_token.verify_oauth2_token(
            token, google_requests.Request(), GOOGLE_CLIENT_ID
        )
    except ValueError as e:
        print(f"Google token verification failed: {e}")  # TEMPORARY — remove once fixed
        return jsonify({"error": "Invalid Google credential."}), 401
    
    email = (payload.get("email") or "").strip().lower()
    full_name = payload.get("name") or email.split("@")[0]

    if not email:
        return jsonify({"error": "Could not read an email from your Google account."}), 400

    company = companies_collection.find_one({"email": email})

    if not company:
        company_doc = {
            "email": email,
            "password": None,
            "company_name": full_name,
            "full_name": full_name,
            "is_verified": True,
            "company_logo_url": None,
            "auth_provider": "google",
            "created_at": datetime.now(timezone.utc),
        }
        inserted = companies_collection.insert_one(company_doc)
        company = company_doc
        company["_id"] = inserted.inserted_id

    access_token = create_access_token(identity=str(company["_id"]))

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "company": {
            "company_id": str(company["_id"]),
            "company_name": company["company_name"],
            "full_name": company.get("full_name"),
            "email": company["email"],
        },
    }), 200
@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()

    if not email:
        return jsonify({"error": "email is required."}), 400

    company = companies_collection.find_one({"email": email})
    # Always return 200 even if no account exists, so this endpoint can't be used
    # to check which emails are registered.
    if not company:
        return jsonify({"message": "If an account exists for this email, a reset code has been sent."}), 200

    otp_collection.delete_many({"email": email, "purpose": "password_reset"})

    otp = _generate_otp()
    otp_collection.insert_one({
        "email": email,
        "otp": otp,
        "company_id": str(company["_id"]),
        "purpose": "password_reset",
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=OTP_VALID_MINUTES),
    })
    _send_reset_email(email, otp)

    return jsonify({"message": "If an account exists for this email, a reset code has been sent."}), 200


@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    otp = (body.get("otp") or "").strip()
    new_password = body.get("new_password") or ""

    if not all([email, otp, new_password]):
        return jsonify({"error": "email, otp, and new_password are all required."}), 400

    if len(new_password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    record = otp_collection.find_one({"email": email, "otp": otp, "purpose": "password_reset"})
    if not record:
        return jsonify({"error": "Invalid or expired code."}), 400

    if record["expires_at"] < datetime.now(timezone.utc):
        otp_collection.delete_one({"_id": record["_id"]})
        return jsonify({"error": "This code has expired. Request a new one."}), 400

    hashed_password = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    companies_collection.update_one({"email": email}, {"$set": {"password": hashed_password}})
    otp_collection.delete_one({"_id": record["_id"]})

    return jsonify({"message": "Password reset. You can now log in with your new password."}), 200


def _serialize_company(company: dict) -> dict:
    return {
        "company_id": str(company["_id"]),
        "company_name": company.get("company_name"),
        "full_name": company.get("full_name"),
        "email": company.get("email"),
        "phone_number": company.get("phone_number"),
        "company_logo_url": company.get("company_logo_url"),
    }


@auth_bp.route("/profile", methods=["PATCH"])
@jwt_required()
def update_profile():
    """Updates the logged-in company's own full_name / company_name."""
    company = get_current_company()
    body = request.get_json(silent=True) or {}

    updates = {}
    if "full_name" in body:
        full_name = (body.get("full_name") or "").strip()
        if not full_name:
            return jsonify({"error": "full_name cannot be empty."}), 400
        updates["full_name"] = full_name
    if "company_name" in body:
        company_name = (body.get("company_name") or "").strip()
        if not company_name:
            return jsonify({"error": "company_name cannot be empty."}), 400
        updates["company_name"] = company_name

    if "phone_number" in body:
        phone_number = (body.get("phone_number") or "").strip()
        updates["phone_number"] = phone_number


    if not updates:
        return jsonify({"error": "Provide at least one of full_name or company_name."}), 400

    companies_collection.update_one({"_id": ObjectId(company["company_id"])}, {"$set": updates})
    updated = companies_collection.find_one({"_id": ObjectId(company["company_id"])})

    return jsonify({"message": "Profile updated", "company": _serialize_company(updated)}), 200


def _send_change_password_otp_email(to_email: str, otp: str) -> bool:
    """Sends the 2-step-verification code for a password change. Returns True/False, never raises."""
    try:
        msg = MIMEText(
            f"Your OptiHire verification code to change your password is: {otp}\n\n"
            f"This code expires in {OTP_VALID_MINUTES} minutes. "
            f"If you didn't request this, you can ignore this email and your password will stay unchanged."
        )
        msg["Subject"] = "Verify your password change — OptiHire"
        msg["From"] = f"OptiHire <{GMAIL_ADDRESS}>"
        msg["To"] = to_email

        with smtplib.SMTP("smtp.gmail.com", 587) as server:
            server.starttls()
            server.login(GMAIL_ADDRESS, GMAIL_APP_PASSWORD)
            server.sendmail(GMAIL_ADDRESS, [to_email], msg.as_string())
        return True
    except Exception as e:
        print(f"Failed to send change-password OTP email: {e}")
        return False


@auth_bp.route("/change-password/request-otp", methods=["POST"])
@jwt_required()
def request_change_password_otp():
    """Step 1 of 2: verifies the current password is correct, then emails
    a fresh OTP. The password itself is NOT changed yet -- that only
    happens once the OTP is confirmed in step 2."""
    company = get_current_company()
    body = request.get_json(silent=True) or {}

    current_password = body.get("current_password") or ""
    new_password = body.get("new_password") or ""

    if not current_password or not new_password:
        return jsonify({"error": "current_password and new_password are both required."}), 400
    if len(new_password) < 8:
        return jsonify({"error": "New password must be at least 8 characters."}), 400

    full_company = companies_collection.find_one({"_id": ObjectId(company["company_id"])})
    if not full_company.get("password"):
        return jsonify({"error": "This account uses Google sign-in and has no password to change."}), 400

    if not bcrypt.checkpw(current_password.encode("utf-8"), full_company["password"].encode("utf-8")):
        return jsonify({"error": "Current password is incorrect."}), 401

    email = full_company["email"]
    otp_collection.delete_many({"email": email, "purpose": "change_password"})  # clear stale codes

    otp = _generate_otp()
    otp_collection.insert_one({
        "email": email,
        "otp": otp,
        "company_id": company["company_id"],
        "purpose": "change_password",
        "new_password": new_password,  # held only until OTP confirm/expiry, never returned to the client
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=OTP_VALID_MINUTES),
    })

    email_sent = _send_change_password_otp_email(email, otp)

    return jsonify({
        "message": (
            "We sent a verification code to your email. Enter it to confirm the password change."
            if email_sent else
            "Password verified, but the code email failed to send. Please try again."
        ),
    }), 200


@auth_bp.route("/change-password/confirm-otp", methods=["POST"])
@jwt_required()
def confirm_change_password_otp():
    """Step 2 of 2: verifies the OTP and only then actually changes the password."""
    company = get_current_company()
    body = request.get_json(silent=True) or {}
    otp = (body.get("otp") or "").strip()

    if not otp:
        return jsonify({"error": "otp is required."}), 400

    full_company = companies_collection.find_one({"_id": ObjectId(company["company_id"])})
    email = full_company["email"]

    record = otp_collection.find_one({"email": email, "otp": otp, "purpose": "change_password"})
    if not record:
        return jsonify({"error": "Invalid or expired code."}), 400

    if record["expires_at"] < datetime.now(timezone.utc):
        otp_collection.delete_one({"_id": record["_id"]})
        return jsonify({"error": "This code has expired. Please start again."}), 400

    hashed_password = bcrypt.hashpw(record["new_password"].encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    companies_collection.update_one(
        {"_id": ObjectId(company["company_id"])}, {"$set": {"password": hashed_password}}
    )
    otp_collection.delete_one({"_id": record["_id"]})

    return jsonify({"message": "Password changed successfully."}), 200


@auth_bp.route("/logo", methods=["POST"])
@jwt_required()
def upload_logo():
    """Stores the company logo as a data URL directly on the company
    document -- simple and sufficient at this project's scale, no separate
    file storage/CDN needed."""
    company = get_current_company()
    body = request.get_json(silent=True) or {}
    logo_data_url = body.get("logo_data_url")

    if not logo_data_url or not isinstance(logo_data_url, str) or not logo_data_url.startswith("data:image/"):
        return jsonify({"error": "logo_data_url must be a valid image data URL."}), 400

    # ~300KB of raw bytes becomes ~400KB once base64-encoded -- reject anything
    # wildly larger so a giant image doesn't bloat the database document.
    if len(logo_data_url) > 600_000:
        return jsonify({"error": "Image is too large. Please use a file under ~300KB."}), 400

    companies_collection.update_one(
        {"_id": ObjectId(company["company_id"])}, {"$set": {"company_logo_url": logo_data_url}}
    )

    return jsonify({"message": "Logo updated", "company_logo_url": logo_data_url}), 200


@auth_bp.route("/logo", methods=["DELETE"])
@jwt_required()
def delete_logo():
    company = get_current_company()
    companies_collection.update_one(
        {"_id": ObjectId(company["company_id"])}, {"$set": {"company_logo_url": None}}
    )
    return jsonify({"message": "Logo removed"}), 200
