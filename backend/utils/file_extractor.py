"""
utils/file_extractor.py
---------------------------
Extracts plain text from an uploaded file (PDF, DOCX, or TXT) so it can
be fed into Agent 1 (JD Parser) or Agent 2 (Resume Screener) exactly
like any pasted text would be — the agents themselves never need to
know whether the text came from a text box or an uploaded file.
"""

import os
import pdfplumber
import docx


def extract_text_from_file(file) -> dict:
    """
    file: a werkzeug FileStorage object — what Flask's request.files gives you.
    Returns {"success": True, "text": "..."} or {"success": False, "error": "..."}.
    """
    filename = file.filename or ""
    ext = os.path.splitext(filename)[1].lower()

    try:
        if ext == ".pdf":
            text_parts = []
            with pdfplumber.open(file) as pdf:
                for page in pdf.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text_parts.append(page_text)
            text = "\n".join(text_parts)

        elif ext == ".docx":
            document = docx.Document(file)
            text = "\n".join(paragraph.text for paragraph in document.paragraphs)

        elif ext == ".txt":
            text = file.read().decode("utf-8", errors="ignore")

        else:
            return {
                "success": False,
                "error": f"Unsupported file type: {ext or 'unknown'}. Use PDF, DOCX, or TXT.",
            }

        text = text.strip()
        if not text:
            return {"success": False, "error": "No readable text found in the uploaded file."}

        return {"success": True, "text": text}

    except Exception as e:
        return {"success": False, "error": f"Failed to read file: {e}"}
