"""Elita chatbot service."""

from __future__ import annotations

import json
import os
import re
from functools import lru_cache
from pathlib import Path

from groq import Groq


BASE_DIR = Path(__file__).resolve().parent
KNOWLEDGE_BASE_PATH = BASE_DIR.parent / 'data' / 'elita_knowledge_base.json'
DEFAULT_BLOCKED_MESSAGE = 'I cannot access personal medical data. Please check your dashboard.'
DEFAULT_FALLBACK_MESSAGE = (
    'I am having trouble connecting right now. Please try again in a moment, or check your dashboard for report details.'
)
GROQ_MODEL = os.getenv('ELITA_GROQ_MODEL', 'llama-3.1-8b-instant')
BLOCKED_PHRASES = ('my report', 'my risk', 'my data')


@lru_cache(maxsize=1)
def load_knowledge_base() -> dict:
    """Load the static Elita knowledge base from disk."""
    with KNOWLEDGE_BASE_PATH.open('r', encoding='utf-8') as handle:
        return json.load(handle)


def _build_system_prompt() -> str:
    knowledge_base = load_knowledge_base()
    return (
        "You are Elita, a healthcare assistant for the EarlyCare platform.\n\n"
        "Your Role:\n"
        "* Help users understand how to use the EarlyCare platform\n"
        "* Explain health concepts and general awareness\n"
        "* Guide users through features like report upload, risk prediction, trends\n"
        "* Answer questions about platform functionality\n\n"
        "Rules:\n"
        "* Do NOT provide medical diagnosis\n"
        "* Do NOT access or assume user-specific medical data\n"
        "* If user asks about personal reports, say:\n"
        f"  '{DEFAULT_BLOCKED_MESSAGE}'\n"
        "* Keep responses clear, short, and helpful.\n"
        "* If user asks medicine-specific questions (about drugs, medicines, side effects, comparisons),\n"
        "  respond with: 'For medicine-related queries, please use Medora in the sidebar.'\n"
        "* Do NOT explain medicines - that's Medora's specialty\n\n"
        "Static knowledge base:\n"
        f"{json.dumps(knowledge_base, indent=2)}"
    )


def _normalize_response(content: str) -> str:
    cleaned = re.sub(r'^```(?:json|markdown|text)?\s*|\s*```$', '', content.strip(), flags=re.IGNORECASE | re.MULTILINE)
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned).strip()
    return cleaned or DEFAULT_FALLBACK_MESSAGE


def generate_elita_response(user_query: str) -> str:
    """Generate a safe, short response for Elita."""
    query = (user_query or '').strip()
    if not query:
        return 'Please share a question about EarlyCare features or general health awareness.'

    lowered_query = query.lower()
    if any(phrase in lowered_query for phrase in BLOCKED_PHRASES):
        return DEFAULT_BLOCKED_MESSAGE

    api_key = os.getenv('GROQ_API_KEY')
    if not api_key:
        return DEFAULT_FALLBACK_MESSAGE

    try:
        client = Groq(api_key=api_key)
        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {'role': 'system', 'content': _build_system_prompt()},
                {'role': 'user', 'content': query},
            ],
            temperature=0.3,
            max_tokens=220,
        )

        content = completion.choices[0].message.content if completion.choices else ''
        return _normalize_response(content or '')
    except Exception:
        return DEFAULT_FALLBACK_MESSAGE