"""
Messaging Routes (User-Admin Communication)
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from utils.auth_utils import token_required
from utils.admin_utils import admin_required
from services.message_service import MessageService

messages_bp = Blueprint('messages', __name__)


def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare


@messages_bp.route('/send', methods=['POST'])
@token_required
def send_message():
    """
    Send a message to another user or admin.
    
    Body:
    {
        "receiver_id": "admin_user_id",
        "message": "Message content"
    }
    """
    try:
        data = request.get_json()
        
        if not data.get('receiver_id') or not data.get('message'):
            return jsonify({'error': 'receiver_id and message are required'}), 400
        
        receiver_id = data['receiver_id']
        message_text = data['message'].strip()
        
        if not message_text:
            return jsonify({'error': 'Message cannot be empty'}), 400
        
        # Determine sender role
        db = get_db()
        sender = db.users.find_one({'_id': request.user_id})
        role = sender.get('role', 'user') if sender else 'user'
        
        # Create message
        message_service = MessageService(db)
        message_id = message_service.send_message(
            request.user_id,
            receiver_id,
            message_text,
            role=role
        )
        
        return jsonify({
            'message': 'Message sent successfully',
            'message_id': str(message_id),
            'timestamp': __import__('datetime').datetime.utcnow().isoformat()
        }), 201
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@messages_bp.route('/<user_id>', methods=['GET'])
@token_required
def get_conversation(user_id):
    """
    Get conversation with a specific user.
    
    Query Parameters:
    - page: Page number (default: 1)
    - page_size: Messages per page (default: 50)
    """
    try:
        # Check authorization - user can only view their own conversations
        from bson.objectid import ObjectId
        
        db = get_db()
        message_service = MessageService(db)
        
        page = request.args.get('page', 1, type=int)
        page_size = request.args.get('page_size', 50, type=int)
        page_size = min(page_size, 100)
        
        # Get conversation
        result = message_service.get_conversation(
            request.user_id,
            user_id,
            page,
            page_size
        )
        
        # Mark all messages to current user as read
        message_service.mark_conversation_as_read(request.user_id, user_id)
        
        return jsonify({
            'message': 'Conversation retrieved',
            'messages': result['messages'],
            'total': result['total'],
            'pages': result['pages'],
            'page': result['page']
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@messages_bp.route('/conversations/list', methods=['GET'])
@token_required
def get_user_conversations():
    """Get list of all conversations for current user."""
    try:
        db = get_db()
        message_service = MessageService(db)
        
        limit = request.args.get('limit', 20, type=int)
        limit = min(limit, 100)
        
        conversations = message_service.get_user_conversations(request.user_id, limit)
        
        return jsonify({
            'message': 'Conversations retrieved',
            'conversations': conversations,
            'count': len(conversations)
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@messages_bp.route('/<message_id>/read', methods=['PATCH'])
@token_required
def mark_message_read(message_id):
    """Mark a specific message as read."""
    try:
        db = get_db()
        message_service = MessageService(db)
        
        success = message_service.mark_message_as_read(message_id)
        
        if not success:
            return jsonify({'error': 'Message not found'}), 404
        
        return jsonify({
            'message': 'Message marked as read'
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@messages_bp.route('/unread/count', methods=['GET'])
@token_required
def get_unread_count():
    """Get count of unread messages."""
    try:
        db = get_db()
        message_service = MessageService(db)
        
        count = message_service.get_unread_count(request.user_id)
        
        return jsonify({
            'unread_count': count
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@messages_bp.route('/unread/conversations', methods=['GET'])
@token_required
def get_unread_conversations():
    """Get conversations with unread messages."""
    try:
        db = get_db()
        message_service = MessageService(db)
        
        conversations = message_service.get_unread_conversations(request.user_id)
        
        return jsonify({
            'message': 'Unread conversations retrieved',
            'conversations': conversations,
            'total_unread': sum(c['unread_count'] for c in conversations)
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# Admin endpoints for messaging
@messages_bp.route('/admin/conversations', methods=['GET'])
@admin_required
def admin_get_all_conversations():
    """
    [ADMIN] Get list of all users with conversations.
    
    Query Parameters:
    - page: Page number (default: 1)
    - page_size: Users per page (default: 20)
    """
    try:
        db = get_db()
        message_service = MessageService(db)
        
        page = request.args.get('page', 1, type=int)
        page_size = request.args.get('page_size', 20, type=int)
        page_size = min(page_size, 100)
        
        result = message_service.search_conversations_for_admin(None, page, page_size)
        
        return jsonify({
            'message': 'Conversations retrieved',
            'users': result['users'],
            'total': result['total'],
            'pages': result['pages'],
            'page': result['page']
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@messages_bp.route('/admin/<user_id>/conversation', methods=['GET'])
@admin_required
def admin_get_user_conversation(user_id):
    """
    [ADMIN] Get conversation with a specific user.
    
    Query Parameters:
    - page: Page number (default: 1)
    - page_size: Messages per page (default: 50)
    """
    try:
        db = get_db()
        message_service = MessageService(db)
        
        page = request.args.get('page', 1, type=int)
        page_size = request.args.get('page_size', 50, type=int)
        page_size = min(page_size, 100)
        
        result = message_service.get_conversation(
            request.user_id,  # Admin ID
            user_id,
            page,
            page_size
        )
        
        # Mark messages to admin as read
        message_service.mark_conversation_as_read(request.user_id, user_id)
        
        # Get user details
        from bson.objectid import ObjectId
        user = db.users.find_one({'_id': ObjectId(user_id)})
        
        user_info = {
            'user_id': user_id,
            'name': user.get('name', 'Unknown') if user else 'Unknown',
            'email': user.get('email', 'N/A') if user else 'N/A'
        }
        
        return jsonify({
            'message': 'Conversation retrieved',
            'user': user_info,
            'messages': result['messages'],
            'total': result['total'],
            'pages': result['pages'],
            'page': result['page']
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500
