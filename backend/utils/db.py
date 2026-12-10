"""
utils/db.py
-------------
Single MongoDB connection for the whole backend. Every agent and route
imports `db` or one of the *_collection variables from this file instead
of creating its own connection — one client, reused everywhere (the
singleton pattern described in the setup guide).

Run directly to test the connection: python utils/db.py
"""

import sys
import os

# This file lives in backend/utils/. config.py lives one folder up, in
# backend/. This line tells Python "also look in the parent folder when
# searching for imports" — without it, `from config import Config` fails
# with ModuleNotFoundError when this file is run directly.
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from pymongo import MongoClient, ASCENDING
import certifi
from config import Config
 # WORKAROUND: force TLS to cap at 1.2. Some networks (observed here on
# both home WiFi and mobile hotspot) break the TLS 1.3 handshake with
# Atlas specifically, even though TLS 1.3 works fine for regular HTTPS.
# Confirmed via a raw socket test that TLS 1.2 succeeds where TLS 1.3
# (the default) fails on this network.
#
# This patches the exact function pymongo itself uses to build its SSL
# context, adjusting the ALREADY-BUILT real context object afterward —
# safer than replacing ssl.SSLContext itself, which breaks its internal
# property machinery.
import ssl
import pymongo.ssl_support as _pymongo_ssl_support

_original_get_ssl_context = _pymongo_ssl_support.get_ssl_context


def _get_ssl_context_capped(*args, **kwargs):
    ctx = _original_get_ssl_context(*args, **kwargs)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    ctx.maximum_version = ssl.TLSVersion.TLSv1_2
    return ctx


# TEMPORARILY DISABLED for testing — see if Atlas now requires TLS 1.3
# _pymongo_ssl_support.get_ssl_context = _get_ssl_context_capped


# --- One connection for the entire app (singleton pattern) ---
client = MongoClient(
    Config.MONGODB_URI,
    tlsCAFile=certifi.where(),
    tz_aware=True,
    tlsDisableOCSPEndpointCheck=True,
)
db = client[Config.DB_NAME]

# --- Collections (created automatically on first insert — no setup needed) ---
companies_collection = db["companies"]
jobs_collection = db["jobs"]
candidates_collection = db["candidates"]
pipeline_collection = db["pipeline"]
otp_collection = db["otps"]
question_library_collection = db["question_library"]
question_sets_collection = db["question_sets"]

# --- Indexes ---
# Safe to run every time the server starts — MongoDB just checks "does
# this index already exist?" and skips it if so. No duplicate-index risk.

# Every company's email must be unique across the whole platform.
companies_collection.create_index([("email", ASCENDING)], unique=True)

# Every jobs/candidates query is scoped to one company — this is the
# multi-tenancy key, so it needs to be fast.
jobs_collection.create_index([("company_id", ASCENDING)])
candidates_collection.create_index([("company_id", ASCENDING)])

# Candidates are always looked up by which job they belong to.
candidates_collection.create_index([("job_id", ASCENDING)])

# Question library: every query is scoped to one company, same
# multi-tenancy rule as everything else.
question_library_collection.create_index([("company_id", ASCENDING)])
question_sets_collection.create_index([("company_id", ASCENDING)])

# TTL index: MongoDB automatically deletes an OTP document once its
# expires_at time has passed — zero cleanup code needed on our side.
otp_collection.create_index(
    [("expires_at", ASCENDING)],
    expireAfterSeconds=0,
)


# --- Test block: only runs when this file is executed directly ---
if __name__ == "__main__":
    try:
        client.admin.command("ping")
        print("✅ MongoDB connected successfully!")
        print(f"   Database    : {Config.DB_NAME}")
        print(f"   Collections : {db.list_collection_names()}")
    except Exception as e:
        print(f"❌ Connection failed: {e}")