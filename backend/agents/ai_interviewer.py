"""
Agent 6: AI Interviewer (Stretch Goal)
-----------------------------------------
Job: When "AI Take" is selected, conduct the interview by speaking Agent 3's
questions aloud and capturing the candidate's spoken answers as text.

IMPORTANT — read this before you look at the code:
This agent is fundamentally different from Agents 1, 2, 3, and 5. Those are
LLM-reasoning agents: text goes in, Gemini thinks, structured text comes out.
Agent 6 is NOT a reasoning agent — it's a DELIVERY MECHANISM. The actual
text-to-speech and speech-to-text work happens in the CANDIDATE'S BROWSER,
using two free, built-in Web APIs:

  - TTS: window.speechSynthesis   (SpeechSynthesis Web API)
  - STT: window.SpeechRecognition (SpeechRecognition Web API — Chrome)

Both run entirely client-side, cost $0, and need ZERO backend API keys.
That's why this Python file has no genai.configure(), no API key checks,
and no temperature setting — there is no model call in this agent at all.

So what does ai_interviewer.py actually DO, if the speech happens in the
browser? It's the SESSION ORCHESTRATOR sitting between the browser and the
rest of the pipeline:
  1. Holds the ordered list of questions from Agent 3.
  2. Tracks which question the candidate is currently on.
  3. Receives the transcribed answer text the browser sends back (after its
     SpeechRecognition API converts speech -> text) and stores it against
     the right question.
  4. Once every question has an answer, hands the whole transcript off —
     each Q/A pair is exactly the shape Agent 5 (Answer Evaluator) expects:
     answer_type="speech".

Why this is correctly its own agent and not folded into Agent 3 or 5:
Agent 3 decides WHAT to ask. Agent 5 decides HOW GOOD the answer was.
Agent 6 is only the plumbing in between — sequencing and state management.
Mixing "decide what to ask" or "judge answer quality" into this file would
make all three harder to test independently. Keep the boundary.

A minimal companion frontend snippet is included at the bottom of this file
as a comment, purely for reference — it is NOT executed by Python. You'll
wire the real version into your React dashboard later.
"""

import logging
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger("ai_interviewer")
logging.basicConfig(level=logging.INFO)


# ---------------------------------------------------------------------------
# Data shapes
# ---------------------------------------------------------------------------

@dataclass
class QAPair:
    question: str
    category: str                      # "technical" | "behavioral" | "gap_focused"
    answer_text: Optional[str] = None
    answered_at: Optional[str] = None


@dataclass
class InterviewSession:
    session_id: str
    candidate_name: str
    qa_pairs: list[QAPair] = field(default_factory=list)
    current_index: int = 0
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    completed: bool = False


# ---------------------------------------------------------------------------
# In-memory session store.
# NOTE: this is intentionally simple for the student-project stage. Once you
# add a real database (Postgres, etc.), swap this dict for actual persistence
# so a session survives a server restart. The interface below (start_session,
# get_current_question, submit_answer, get_transcript) is what you'll keep —
# only the storage underneath changes.
# ---------------------------------------------------------------------------

_SESSIONS: dict[str, InterviewSession] = {}


# ---------------------------------------------------------------------------
# Core orchestration functions
# ---------------------------------------------------------------------------

def start_session(candidate_name: str, questions_payload: dict) -> InterviewSession:
    """
    Starts a new AI interview session from Agent 3's output shape:
    {
        "technical_questions": [...3...],
        "behavioral_questions": [...3...],
        "gap_focused_questions": [...2...],
    }
    Flattens all 8 questions into an ordered list, tagged with their category.
    """
    if not candidate_name:
        raise ValueError("candidate_name is required.")
    if not questions_payload:
        raise ValueError("questions_payload (Agent 3's output) is required.")

    qa_pairs: list[QAPair] = []
    for category_key, category_label in (
        ("technical_questions", "technical"),
        ("behavioral_questions", "behavioral"),
        ("gap_focused_questions", "gap_focused"),
    ):
        for question in questions_payload.get(category_key) or []:
            qa_pairs.append(QAPair(question=question, category=category_label))

    if not qa_pairs:
        raise ValueError("questions_payload contained no questions to ask.")

    session = InterviewSession(
        session_id=str(uuid.uuid4()),
        candidate_name=candidate_name,
        qa_pairs=qa_pairs,
    )
    _SESSIONS[session.session_id] = session

    logger.info("Started interview session %s for %s (%d questions)",
                session.session_id, candidate_name, len(qa_pairs))
    return session


def get_current_question(session_id: str) -> Optional[dict]:
    """
    Returns the next question the browser should speak via SpeechSynthesis,
    or None if the interview is already complete.
    """
    session = _get_session_or_raise(session_id)

    if session.completed or session.current_index >= len(session.qa_pairs):
        session.completed = True
        return None

    qa = session.qa_pairs[session.current_index]
    return {
        "question_index": session.current_index,
        "total_questions": len(session.qa_pairs),
        "category": qa.category,
        "question": qa.question,
    }


def submit_answer(session_id: str, answer_text: str) -> dict:
    """
    Called after the browser's SpeechRecognition API has transcribed the
    candidate's spoken answer to text. Stores the answer against the CURRENT
    question, then advances the session forward.

    Returns a status dict telling the frontend whether to fetch the next
    question or the interview is done.
    """
    if not answer_text or not answer_text.strip():
        raise ValueError("answer_text is empty — did SpeechRecognition fail to capture audio?")

    session = _get_session_or_raise(session_id)

    if session.completed or session.current_index >= len(session.qa_pairs):
        raise ValueError("This interview session is already complete.")

    qa = session.qa_pairs[session.current_index]
    qa.answer_text = answer_text.strip()
    qa.answered_at = datetime.now(timezone.utc).isoformat()

    session.current_index += 1
    is_done = session.current_index >= len(session.qa_pairs)
    session.completed = is_done

    logger.info(
        "Session %s: answer recorded for question %d/%d (%s)",
        session_id, session.current_index, len(session.qa_pairs),
        "COMPLETE" if is_done else "in progress",
    )

    return {"session_id": session_id, "completed": is_done, "next_index": session.current_index}


def get_transcript(session_id: str) -> list[dict]:
    """
    Returns the full Q/A transcript in the exact shape Agent 5 expects for
    each item: {"question": ..., "candidate_answer": ..., "answer_type": "speech"}.
    Call this once completed=True to hand off to Agent 5 for evaluation.
    """
    session = _get_session_or_raise(session_id)

    return [
        {
            "question": qa.question,
            "category": qa.category,
            "candidate_answer": qa.answer_text,
            "answer_type": "speech",   # matches Agent 5's answer_type param exactly
        }
        for qa in session.qa_pairs
    ]


def _get_session_or_raise(session_id: str) -> InterviewSession:
    session = _SESSIONS.get(session_id)
    if session is None:
        raise ValueError(f"No interview session found with id: {session_id}")
    return session


# ---------------------------------------------------------------------------
# Manual test — run `python ai_interviewer.py` directly.
# Simulates a full interview: start -> ask each question -> submit a fake
# transcribed answer -> confirm completion -> print the transcript that
# would be handed to Agent 5.
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    sample_questions_payload = {
        "technical_questions": [
        "You have a strong background in Python; describe how you have used Python libraries like Pandas or NumPy to automate data transformation tasks that might otherwise be done in Excel.",
        "In your backend work, how have you architected systems to ensure data integrity during API-to-database write operations?",
        "Can you walk me through a complex script you wrote to extract or process data, and explain how you optimized its execution time?",
    ],
    "behavioral_questions": [
        "Transitioning from a backend engineering role to a data analysis role is a significant pivot; what specific aspects of data storytelling or business intelligence draw you to this change?",
        "Tell me about a time when you had to explain a highly technical backend issue to a non-technical stakeholder; how did you ensure they understood the business impact?",
        "Describe a situation where you identified a bottleneck in a system that wasn't immediately obvious to the rest of the team. How did you advocate for the necessary changes?",
    ],
    "gap_focused_questions": [
        "While your experience is in backend systems, this role relies heavily on SQL for data retrieval; how would you bridge the gap between your knowledge of ORMs and writing optimized analytical SQL queries?",
        "Since you haven't used Tableau or similar BI tools, how would you approach learning to translate raw datasets into actionable executive dashboards in your first month?",
    ],
    }

    session = start_session("Jane Doe", sample_questions_payload)

    while True:
        current = get_current_question(session.session_id)
        if current is None:
            break
        print(f"\n[Q{current['question_index'] + 1}/{current['total_questions']}] "
              f"({current['category']}) {current['question']}")

        fake_transcribed_answer = "This is a placeholder answer standing in for real speech-to-text output."
        submit_answer(session.session_id, fake_transcribed_answer)

    print("\n--- Interview complete. Transcript for Agent 5: ---")
    import json
    print(json.dumps(get_transcript(session.session_id), indent=2))


# ---------------------------------------------------------------------------
# Reference only — NOT executed by Python. This is the minimal browser-side
# counterpart you'll eventually build into React. It calls this file's
# endpoints (once you wrap start_session/get_current_question/submit_answer
# in FastAPI/Flask routes) and does the actual TTS + STT.
# ---------------------------------------------------------------------------
"""
// --- Frontend reference snippet (JavaScript, runs in the browser) ---
//
// function speakQuestion(questionText) {
//   const utterance = new SpeechSynthesisUtterance(questionText);
//   window.speechSynthesis.speak(utterance);
// }
//
// function listenForAnswer(onResult) {
//   const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
//   recognition.lang = "en-US";
//   recognition.onresult = (event) => onResult(event.results[0][0].transcript);
//   recognition.start();
// }
//
// Flow: fetch current question from backend -> speakQuestion(question) ->
// listenForAnswer(transcript => POST transcript to /submit_answer) -> repeat.
"""
