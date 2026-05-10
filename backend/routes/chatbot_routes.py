"""Routes for the Elita chatbot."""

from flask import Blueprint, jsonify, request

from services.chatbot_service import generate_elita_response
from services.medora_agent_service import generate_medora_response


chatbot_bp = Blueprint('chatbot', __name__)


@chatbot_bp.route('/elita', methods=['POST'])
def elita_chatbot():
    """Generate a privacy-safe Elita response."""
    data = request.get_json(silent=True) or {}
    user_query = (data.get('query') or '').strip()

    if not user_query:
        return jsonify({'error': 'query is required'}), 400

    response = generate_elita_response(user_query)
    return jsonify({'response': response}), 200


@chatbot_bp.route('/medora', methods=['POST'])
def medora_chatbot():
    """Generate a Medora medicine knowledge response."""
    data = request.get_json(silent=True) or {}
    user_query = (data.get('query') or '').strip()

    if not user_query:
        return jsonify({'error': 'query is required'}), 400

    response = generate_medora_response(user_query)
    return jsonify({'response': response}), 200