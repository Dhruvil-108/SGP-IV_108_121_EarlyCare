"""
Message Model for MongoDB
"""
from datetime import datetime
from bson.objectid import ObjectId


class Message:
    """
    Message Model
    ---------------
    Handles user-admin messaging system.
    
    Message Structure:
    - sender_id: User or admin sending message (str)
    - receiver_id: User or admin receiving message (str)
    - role: Sender role ('user' or 'admin')
    - message: Message content (str)
    - timestamp: When message was sent
    - read: Whether message has been read
    """
    
    VALID_ROLES = ['user', 'admin']
    
    @staticmethod
    def create_message(db, sender_id, receiver_id, message, role='user'):
        """
        Send a new message.
        
        Args:
            db: MongoDB database connection
            sender_id: Sender's user ID (str)
            receiver_id: Receiver's user ID (str)
            message: Message content (str)
            role: Sender role ('user' or 'admin')
        
        Returns:
            ObjectId: ID of the created message
        """
        message_data = {
            'sender_id': str(sender_id),
            'receiver_id': str(receiver_id),
            'message': message,
            'role': role if role in Message.VALID_ROLES else 'user',
            'timestamp': datetime.utcnow(),
            'read': False
        }
        
        result = db.messages.insert_one(message_data)
        return result.inserted_id
    
    @staticmethod
    def get_conversation(db, user_id1, user_id2, page=1, page_size=50):
        """
        Get conversation between two users.
        
        Args:
            db: MongoDB database connection
            user_id1: First user ID (str)
            user_id2: Second user ID (str)
            page: Page number (1-based)
            page_size: Messages per page
        
        Returns:
            dict: {'messages': [...], 'total': int, 'pages': int}
        """
        query = {
            '$or': [
                {'sender_id': str(user_id1), 'receiver_id': str(user_id2)},
                {'sender_id': str(user_id2), 'receiver_id': str(user_id1)}
            ]
        }
        
        skip = (page - 1) * page_size
        messages = list(db.messages.find(query)
                       .sort('timestamp', -1)
                       .skip(skip)
                       .limit(page_size))
        
        total = db.messages.count_documents(query)
        pages = (total + page_size - 1) // page_size
        
        # Reverse to show oldest first on page, but display newest at bottom
        messages.reverse()
        
        # Convert ObjectId to string for JSON serialization
        for msg in messages:
            msg['_id'] = str(msg['_id'])
            msg['timestamp'] = msg['timestamp'].isoformat()
        
        return {
            'messages': messages,
            'total': total,
            'pages': pages,
            'page': page
        }
    
    @staticmethod
    def get_user_conversations(db, user_id, limit=20):
        """
        Get list of unique conversation partners for a user.
        
        Args:
            db: MongoDB database connection
            user_id: User ID (str)
            limit: Max conversations to return
        
        Returns:
            list: Conversation partners with latest message
        """
        user_id = str(user_id)
        
        # Find all unique conversation partners
        pipeline = [
            {
                '$match': {
                    '$or': [
                        {'sender_id': user_id},
                        {'receiver_id': user_id}
                    ]
                }
            },
            {
                '$group': {
                    '_id': {
                        'partner': {
                            '$cond': [
                                {'$eq': ['$sender_id', user_id]},
                                '$receiver_id',
                                '$sender_id'
                            ]
                        }
                    },
                    'last_message_time': {'$max': '$timestamp'},
                    'last_message': {'$last': '$message'},
                    'unread_count': {
                        '$sum': {
                            '$cond': [
                                {
                                    '$and': [
                                        {'$eq': ['$receiver_id', user_id]},
                                        {'$eq': ['$read', False]}
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            {
                '$sort': {'last_message_time': -1}
            },
            {
                '$limit': limit
            }
        ]
        
        conversations = list(db.messages.aggregate(pipeline))
        
        # Convert datetime to ISO format
        for conv in conversations:
            conv['partner_id'] = conv['_id']['partner']
            conv['last_message_time'] = conv['last_message_time'].isoformat()
            del conv['_id']
        
        return conversations
    
    @staticmethod
    def mark_as_read(db, message_id):
        """Mark message as read."""
        result = db.messages.update_one(
            {'_id': ObjectId(message_id)},
            {'$set': {'read': True}}
        )
        return result.modified_count > 0
    
    @staticmethod
    def mark_conversation_as_read(db, user_id, partner_id):
        """
        Mark all unread messages in a conversation as read.
        
        Args:
            db: MongoDB database connection
            user_id: Current user ID (str)
            partner_id: Conversation partner ID (str)
        
        Returns:
            int: Number of messages marked as read
        """
        result = db.messages.update_many(
            {
                'sender_id': str(partner_id),
                'receiver_id': str(user_id),
                'read': False
            },
            {'$set': {'read': True}}
        )
        return result.modified_count
    
    @staticmethod
    def get_unread_count(db, user_id):
        """Get count of unread messages for a user."""
        return db.messages.count_documents({
            'receiver_id': str(user_id),
            'read': False
        })
    
    @staticmethod
    def get_unread_conversations(db, user_id):
        """Get conversations with unread messages."""
        pipeline = [
            {
                '$match': {
                    'receiver_id': str(user_id),
                    'read': False
                }
            },
            {
                '$group': {
                    '_id': '$sender_id',
                    'unread_count': {'$sum': 1},
                    'last_message': {'$last': '$message'},
                    'last_message_time': {'$max': '$timestamp'}
                }
            },
            {
                '$sort': {'last_message_time': -1}
            }
        ]
        
        conversations = list(db.messages.aggregate(pipeline))
        
        for conv in conversations:
            conv['sender_id'] = conv['_id']
            conv['last_message_time'] = conv['last_message_time'].isoformat()
            del conv['_id']
        
        return conversations
