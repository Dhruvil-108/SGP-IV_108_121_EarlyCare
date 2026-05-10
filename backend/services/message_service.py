"""
Message Service
"""
from models.message_model import Message


class MessageService:
    """Service for managing user-admin messaging."""
    
    def __init__(self, db):
        self.db = db
    
    def send_message(self, sender_id, receiver_id, message_text, role='user'):
        """
        Send a message.
        
        Args:
            sender_id: Sender's user ID
            receiver_id: Receiver's user ID
            message_text: Message content
            role: Sender role ('user' or 'admin')
        
        Returns:
            ObjectId: Message ID
        """
        return Message.create_message(
            self.db,
            sender_id,
            receiver_id,
            message_text,
            role=role
        )
    
    def get_conversation(self, user_id1, user_id2, page=1, page_size=50):
        """
        Get conversation between two users.
        
        Args:
            user_id1: First user ID
            user_id2: Second user ID
            page: Page number
            page_size: Messages per page
        
        Returns:
            dict: Conversation data with pagination info
        """
        return Message.get_conversation(self.db, user_id1, user_id2, page, page_size)
    
    def get_user_conversations(self, user_id, limit=20):
        """Get list of conversations for a user."""
        return Message.get_user_conversations(self.db, user_id, limit)
    
    def mark_message_as_read(self, message_id):
        """Mark a single message as read."""
        return Message.mark_as_read(self.db, message_id)
    
    def mark_conversation_as_read(self, user_id, partner_id):
        """Mark all unread messages in a conversation as read."""
        return Message.mark_conversation_as_read(self.db, user_id, partner_id)
    
    def get_unread_count(self, user_id):
        """Get total unread message count for a user."""
        return Message.get_unread_count(self.db, user_id)
    
    def get_unread_conversations(self, user_id):
        """Get conversations with unread messages."""
        return Message.get_unread_conversations(self.db, user_id)
    
    def search_conversations_for_admin(self, query=None, page=1, page_size=20):
        """
        Get list of all users who have had conversations with admins.
        
        Args:
            query: Optional search query for user names/emails
            page: Page number
            page_size: Users per page
        
        Returns:
            dict: List of users with conversation info
        """
        # Find all unique senders (users who sent messages to anyone)
        pipeline = [
            {
                '$group': {
                    '_id': '$sender_id',
                    'last_message_time': {'$max': '$timestamp'},
                    'message_count': {'$sum': 1},
                    'unread_count': {
                        '$sum': {
                            '$cond': [{'$eq': ['$read', False]}, 1, 0]
                        }
                    }
                }
            },
            {
                '$sort': {'last_message_time': -1}
            }
        ]
        
        users = list(self.db.messages.aggregate(pipeline))
        
        skip = (page - 1) * page_size
        paginated_users = users[skip:skip + page_size]
        
        # Fetch user details
        from bson.objectid import ObjectId
        result = []
        for user_data in paginated_users:
            user_id = user_data['_id']
            try:
                user = self.db.users.find_one({'_id': ObjectId(user_id)})
                if user:
                    result.append({
                        'user_id': user_id,
                        'name': user.get('name', 'Unknown'),
                        'email': user.get('email', 'N/A'),
                        'last_message_time': user_data['last_message_time'].isoformat(),
                        'message_count': user_data['message_count'],
                        'unread_count': user_data['unread_count']
                    })
            except:
                pass
        
        total = len(users)
        pages = (total + page_size - 1) // page_size
        
        return {
            'users': result,
            'total': total,
            'pages': pages,
            'page': page
        }
