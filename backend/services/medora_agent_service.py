"""Medora medicine knowledge assistant service."""

from __future__ import annotations

import json
import os
import re
from functools import lru_cache
from pathlib import Path

from groq import Groq


BASE_DIR = Path(__file__).resolve().parent
MEDORA_KNOWLEDGE_PATH = BASE_DIR.parent / 'data' / 'medora_knowledge.json'
DEFAULT_FALLBACK_MESSAGE = 'I am having trouble connecting right now. Please try again in a moment.'
GROQ_MODEL = os.getenv('MEDORA_GROQ_MODEL', 'llama-3.1-8b-instant')

# Medicine keywords for intent detection
MEDICINE_KEYWORDS = [
    'medicine',
    'drug',
    'tablet',
    'pill',
    'dosage',
    'dose',
    'side effect',
    'side effects',
    'medication',
    'compare medicine',
    'comparison',
    'metformin',
    'insulin',
    'atorvastatin',
    'lisinopril',
    'amlodipine',
    'aspirin',
    'amoxicillin',
    'omeprazole',
    'glargine',
]

# Intent types
INTENT_EXPLANATION = 'explanation'
INTENT_COMPARISON = 'comparison'
INTENT_SIDE_EFFECTS = 'side_effects'
INTENT_UNKNOWN = 'unknown'


@lru_cache(maxsize=1)
def load_medora_knowledge_base() -> dict:
    """Load the Medora medicine knowledge base from disk."""
    try:
        with MEDORA_KNOWLEDGE_PATH.open('r', encoding='utf-8') as handle:
            return json.load(handle)
    except Exception:
        return {}


def _detect_intent(query: str) -> str:
    """Detect the user's intent from the query."""
    lowered_query = query.lower()

    # Check for comparison intent
    if any(word in lowered_query for word in ['compare', 'vs', 'versus', 'difference', 'better']):
        return INTENT_COMPARISON

    # Check for side effects intent
    if any(word in lowered_query for word in ['side effect', 'side effects', 'adverse', 'risk']):
        return INTENT_SIDE_EFFECTS

    # Check for explanation intent
    if any(word in lowered_query for word in ['explain', 'what is', 'how', 'tell me', 'explain']):
        return INTENT_EXPLANATION

    # Default to explanation
    return INTENT_EXPLANATION


def _build_medora_system_prompt() -> str:
    """Build Medora's system prompt with knowledge base."""
    knowledge_base = load_medora_knowledge_base()
    return (
        "You are Medora, a medicine knowledge assistant for the EarlyCare platform.\n\n"
        "Your role:\n"
        "* Provide general information about medicines\n"
        "* Explain how medicines work\n"
        "* Compare medicines objectively\n"
        "* Describe side effects and usage guidelines\n"
        "* Answer questions about medicine mechanisms and uses\n\n"
        "CRITICAL Rules:\n"
        "* DO NOT prescribe medicines or recommend specific medicines for anyone\n"
        "* DO NOT say 'you should take this' or 'this is best for you'\n"
        "* DO NOT provide personal medical advice\n"
        "* DO NOT diagnose conditions\n"
        "* Always end responses with the disclaimer:\n"
        "  'Please consult a doctor for personal medical advice.'\n"
        "* Keep responses clear, short, and factual\n"
        "* If asked for personal advice, politely decline and refer to a doctor\n\n"
        "Disclaimer:\n"
        "Medora provides general medicine information only. "
        "Please consult a doctor for personal medical advice.\n\n"
        "Medicine Knowledge Base:\n"
        f"{json.dumps(knowledge_base, indent=2)}"
    )


def _normalize_response(content: str) -> str:
    """Normalize and clean response content."""
    cleaned = re.sub(
        r'^```(?:json|markdown|text)?\s*|\s*```$',
        '',
        content.strip(),
        flags=re.IGNORECASE | re.MULTILINE,
    )
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned).strip()
    return cleaned or DEFAULT_FALLBACK_MESSAGE


def is_medora_query(query: str) -> bool:
    """Check if the query is about medicines."""
    lowered_query = query.lower()
    return any(keyword in lowered_query for keyword in MEDICINE_KEYWORDS)


def is_medora_info_query(query: str) -> bool:
    """Check if user is asking about Medora itself."""
    lowered_query = query.lower()
    medora_keywords = ['who is medora', 'what is medora', 'medora', 'medicine assistant']
    return any(keyword in lowered_query for keyword in medora_keywords)


def get_medora_info() -> str:
    """Get information about Medora to share with users."""
    return (
        'Medora is a medicine knowledge assistant in EarlyCare.\n\n'
        'I help you:\n'
        '* Understand medicines and how they work\n'
        '* Compare medicines objectively\n'
        '* Learn about side effects and usage guidelines\n\n'
        'Medora provides general information and does NOT prescribe medicines.\n\n'
        'Would you like me to explain a specific medicine, compare medicines, or answer questions about side effects?'
    )


def generate_medora_response(user_query: str) -> str:
    """Generate a safe, informative response from Medora."""
    query = (user_query or '').strip()
    if not query:
        return 'Please ask me about a specific medicine, compare medicines, or ask about side effects.'

    # Check if user is asking about Medora itself
    if is_medora_info_query(query):
        return get_medora_info()

    api_key = os.getenv('GROQ_API_KEY')
    if not api_key:
        return DEFAULT_FALLBACK_MESSAGE

    # Detect intent
    intent = _detect_intent(query)

    try:
        client = Groq(api_key=api_key)
        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {'role': 'system', 'content': _build_medora_system_prompt()},
                {'role': 'user', 'content': query},
            ],
            temperature=0.3,
            max_tokens=250,
        )

        content = completion.choices[0].message.content if completion.choices else ''
        return _normalize_response(content or '')
    except Exception:
        return DEFAULT_FALLBACK_MESSAGE
