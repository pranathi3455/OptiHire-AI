"""
utils/auth_helper.py
------------------------
Small helper used by every protected route: reads the company's _id out
of the current request's JWT, then loads that company's document from
MongoDB — so routes get company_id / company_name without repeating this
lookup logic in every single file.

Assumes: when a company logs in, the JWT's identity is set to the
STRING form of their MongoDB _id (see routes/auth.py's login endpoint).
"""

from flask_jwt_extended import get_jwt_identity
from bson import ObjectId
from bson.errors import InvalidId

from utils.db import companies_collection


def get_current_company() -> dict:
    """
    Returns {"company_id": ..., "company_name": ..., "email": ...} based
    on the identity stored in the current request's JWT.

    Raises ValueError if the token doesn't correspond to a real company
    (e.g. the account was deleted after the token was issued) — routes
    should let this propagate as a 401, not silently continue.
    """
    company_id = get_jwt_identity()
    if not company_id:
        raise ValueError("No company identity found in token.")

    try:
        object_id = ObjectId(company_id)
    except InvalidId:
        raise ValueError(f"Malformed company id in token: {company_id}")

    company = companies_collection.find_one({"_id": object_id})
    if not company:
        raise ValueError(f"No company found for id: {company_id}")

    return {
        "company_id": str(company["_id"]),
        "company_name": company.get("company_name"),
        "email": company.get("email"),
    }
