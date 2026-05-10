"""
Authentication Routes
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from models.user_model import User
from utils.auth_utils import (
    validate_password, validate_email, hash_password, verify_password,
    generate_tokens, token_required, verify_token,
    generate_otp, store_otp, verify_otp, send_otp_email
)

auth_bp = Blueprint('auth', __name__)

# MongoDB connection
def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare


def get_public_site_settings(db):
    """Get the public settings needed by login and signup screens."""
    settings = db.system_settings.find_one({'type': 'global'}) or {}
    general = settings.get('general', {}) if isinstance(settings, dict) else {}

    return {
        'siteName': general.get('siteName', 'EarlyCare'),
        'siteDescription': general.get('siteDescription', 'AI-Powered Preventive Healthcare Platform'),
        'maintenanceMode': general.get('maintenanceMode', False),
        'allowRegistrations': general.get('allowRegistrations', general.get('allowRegistration', True)),
    }


@auth_bp.route('/site-settings', methods=['GET'])
def site_settings():
    """Get public site settings for auth pages."""
    try:
        db = get_db()
        return jsonify({
            'message': 'Site settings retrieved',
            'settings': get_public_site_settings(db)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/signup', methods=['POST'])
def signup():
    """User signup endpoint"""
    try:
        data = request.get_json()
        
        # Validation
        if not data.get('name') or not data.get('email') or not data.get('password'):
            return jsonify({'error': 'Missing required fields'}), 400
        
        # Validate email
        if not validate_email(data['email']):
            return jsonify({'error': 'Invalid email format'}), 400
        
        # Validate password
        is_valid, message = validate_password(data['password'])
        if not is_valid:
            return jsonify({'error': message}), 400
        
        db = get_db()

        site_settings = get_public_site_settings(db)
        if site_settings.get('maintenanceMode'):
            return jsonify({'error': 'Maintenance Break'}), 503
        if not site_settings.get('allowRegistrations', True):
            return jsonify({'error': 'New registrations are currently disabled'}), 403
        
        # Check if user exists
        if User.email_exists(db, data['email']):
            return jsonify({'error': 'Email already registered'}), 409
        
        # Create user
        password_hash = hash_password(data['password'])
        user_id = User.create_user(
            db,
            name=data['name'],
            email=data['email'],
            password_hash=password_hash,
            age=data.get('age'),
            gender=data.get('gender')
        )
        
        # Generate tokens
        access_token, refresh_token = generate_tokens(user_id)
        
        user = User.get_user_by_id(db, user_id)
        user['_id'] = str(user['_id'])
        
        return jsonify({
            'message': 'Signup successful',
            'token': access_token,
            'user': {
                'id': user['_id'],
                'name': user['name'],
                'email': user['email']
            }
        }), 201
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    """
    User login endpoint.
    
    Validates credentials and returns JWT token if successful.
    Also checks if account is active (not suspended/deactivated).
    
    Request Body:
        email (str): User's email address
        password (str): User's password
    
    Response:
        200: Login successful with token and user info (including role)
        400: Missing email or password
        401: Invalid credentials
        403: Account suspended or deactivated
    """
    try:
        data = request.get_json()
        
        if not data.get('email') or not data.get('password'):
            return jsonify({'error': 'Email and password required'}), 400
        
        db = get_db()

        site_settings = get_public_site_settings(db)
        if site_settings.get('maintenanceMode'):
            return jsonify({'error': 'Maintenance Break'}), 503

        user = User.get_user_by_email(db, data['email'])
        
        if not user or not verify_password(data['password'], user['password']):
            return jsonify({'error': 'Invalid email or password'}), 401
        
        # Check if account can login (not suspended/deactivated)
        can_login, message = User.can_login(db, user['_id'])
        if not can_login:
            return jsonify({'error': message}), 403
        
        # Update last login timestamp
        User.update_last_login(db, user['_id'])
        
        # Generate tokens
        access_token, refresh_token = generate_tokens(user['_id'])
        
        user['_id'] = str(user['_id'])
        
        # Include role in response for frontend routing
        return jsonify({
            'message': 'Login successful',
            'token': access_token,
            'user': {
                'id': user['_id'],
                'name': user['name'],
                'email': user['email'],
                'role': user.get('role', 'user')  # Include role for admin routing
            }
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/profile', methods=['GET'])
@token_required
def get_profile():
    """Get user profile"""
    try:
        db = get_db()
        user = User.get_user_by_id(db, request.user_id)
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        user['_id'] = str(user['_id'])
        # Don't send password
        user.pop('password', None)
        
        return jsonify({
            'message': 'Profile retrieved',
            'user': user
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/profile', methods=['PUT'])
@token_required
def update_profile():
    """
    Update user profile
    
    Allowed fields: name, email, age, gender, phone, date_of_birth, blood_type,
                   address, city, state, postal_code, emergency_contact,
                   medical_notes, profile_photo
    
    Email validation: Checks for duplicate emails before update
    """
    try:
        data = request.get_json()
        db = get_db()
        
        user_id = request.user_id
        print(f"Updating profile for user {user_id}")
        print(f"Update data: {data}")
        
        # Update allowed fields only
        update_data = {}
        allowed_fields = ['name', 'email', 'age', 'gender', 'phone', 'date_of_birth', 'blood_type', 
                         'address', 'city', 'state', 'postal_code', 'emergency_contact', 
                         'medical_notes', 'profile_photo']
        
        for field in allowed_fields:
            if field in data and data[field]:
                update_data[field] = data[field]
        
        if not update_data:
            return jsonify({'error': 'No fields to update'}), 400
        
        # Special validation for email
        if 'email' in update_data:
            new_email = update_data['email'].lower().strip()
            
            # Validate email format
            if not validate_email(new_email):
                return jsonify({'error': 'Invalid email format'}), 400
            
            # Check if email is already in use by another user
            existing_user = User.get_user_by_email(db, new_email)
            if existing_user and str(existing_user['_id']) != user_id:
                return jsonify({'error': 'This email is already in use by another account'}), 409
            
            # Update with lowercase email
            update_data['email'] = new_email
        
        print(f"Fields to update: {update_data}")
        
        success = User.update_user(db, user_id, update_data)
        
        if success:
            user = User.get_user_by_id(db, user_id)
            user['_id'] = str(user['_id'])
            user.pop('password', None)
            
            print(f"Profile updated successfully")
            
            # Update localStorage email in response for frontend sync
            response_data = {
                'message': 'Profile updated successfully',
                'user': user
            }
            
            # If email was updated, include it in the response
            if 'email' in update_data:
                response_data['email_updated'] = True
            
            return jsonify(response_data), 200
        else:
            print(f"Failed to update profile")
            return jsonify({'error': 'Failed to update profile'}), 500
    
    except Exception as e:
        print(f"Error updating profile: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/logout', methods=['POST'])
@token_required
def logout():
    """User logout (token invalidation handled on client)"""
    return jsonify({'message': 'Logout successful'}), 200


# ==================== FORGOT PASSWORD ROUTES ====================

@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    """
    Request password reset - sends OTP to user's email.
    
    Request Body:
        email (str): User's registered email address
    
    Response:
        200: OTP sent successfully
        400: Missing email
        404: Email not registered
        500: Failed to send email
    """
    try:
        data = request.get_json()
        
        if not data.get('email'):
            return jsonify({'error': 'Email is required'}), 400
        
        email = data['email'].lower().strip()
        
        if not validate_email(email):
            return jsonify({'error': 'Invalid email format'}), 400
        
        db = get_db()
        user = User.get_user_by_email(db, email)
        
        if not user:
            return jsonify({'error': 'No account found with this email'}), 404
        
        # Generate and store OTP
        otp = generate_otp()
        store_otp(db, email, otp)
        
        # Send OTP via email
        email_sent = send_otp_email(email, otp, user.get('name', 'User'))
        
        if email_sent:
            return jsonify({
                'message': 'Verification code sent to your email',
                'email': email
            }), 200
        else:
            # For development, still return success but log the OTP
            print(f"[DEV MODE] OTP for {email}: {otp}")
            return jsonify({
                'message': 'Verification code generated (check console in dev mode)',
                'email': email,
                'dev_otp': otp  # Remove this in production!
            }), 200
    
    except Exception as e:
        print(f"Forgot password error: {str(e)}")
        return jsonify({'error': str(e)}), 500


@auth_bp.route('/verify-reset-otp', methods=['POST'])
def verify_reset_otp():
    """
    Verify OTP for password reset.
    
    Request Body:
        email (str): User's email address
        otp (str): 6-digit OTP code
    
    Response:
        200: OTP verified successfully
        400: Missing fields or invalid OTP
    """
    try:
        data = request.get_json()
        
        if not data.get('email') or not data.get('otp'):
            return jsonify({'error': 'Email and OTP are required'}), 400
        
        email = data['email'].lower().strip()
        otp = data['otp'].strip()
        
        db = get_db()
        
        is_valid, message = verify_otp(db, email, otp)
        
        if is_valid:
            return jsonify({
                'message': 'OTP verified successfully',
                'verified': True
            }), 200
        else:
            return jsonify({'error': message}), 400
    
    except Exception as e:
        print(f"Verify OTP error: {str(e)}")
        return jsonify({'error': str(e)}), 500


@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    """
    Reset password after OTP verification.
    
    Request Body:
        email (str): User's email address
        otp (str): 6-digit OTP code (re-verified for security)
        new_password (str): New password
    
    Response:
        200: Password reset successfully
        400: Missing fields, invalid OTP, or weak password
    """
    try:
        data = request.get_json()
        
        if not data.get('email') or not data.get('otp') or not data.get('new_password'):
            return jsonify({'error': 'Email, OTP, and new password are required'}), 400
        
        email = data['email'].lower().strip()
        otp = data['otp'].strip()
        new_password = data['new_password']
        
        # Validate new password
        is_valid, message = validate_password(new_password)
        if not is_valid:
            return jsonify({'error': message}), 400
        
        db = get_db()
        
        # Re-verify OTP for security
        is_valid, message = verify_otp(db, email, otp)
        if not is_valid:
            return jsonify({'error': message}), 400
        
        # Get user and update password
        user = User.get_user_by_email(db, email)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        # Hash and update password
        new_password_hash = hash_password(new_password)
        success = User.update_user(db, user['_id'], {'password': new_password_hash})
        
        if success:
            # Clear used OTP
            db.password_resets.delete_many({'email': email})
            
            return jsonify({
                'message': 'Password reset successful! You can now login with your new password.'
            }), 200
        else:
            return jsonify({'error': 'Failed to update password'}), 500
    
    except Exception as e:
        print(f"Reset password error: {str(e)}")
        return jsonify({'error': str(e)}), 500


# =============================================================================
# USER NOTIFICATIONS ENDPOINTS
# =============================================================================

@auth_bp.route('/notifications', methods=['GET'])
@token_required
def get_notifications():
    """
    Get user notifications.
    Query parameters:
    - limit: number of notifications to fetch (default 10)
    - offset: offset for pagination (default 0)
    - status: 'read', 'unread', or 'all' (default 'all')
    """
    try:
        from bson import ObjectId
        db = get_db()
        
        limit = request.args.get('limit', 10, type=int)
        offset = request.args.get('offset', 0, type=int)
        status = request.args.get('status', 'all')
        
        # Build query
        query = {'user_id': ObjectId(request.user_id)}
        if status == 'read':
            query['read'] = True
        elif status == 'unread':
            query['read'] = False
        
        # Get total count
        total = db.user_notifications.count_documents(query)
        
        # Get notifications sorted by date (newest first)
        notifications = list(db.user_notifications.find(query)
            .sort('created_at', -1)
            .skip(offset)
            .limit(limit))
        
        # Convert ObjectIds to strings and remove _id
        for notif in notifications:
            notif['id'] = str(notif['_id'])
            notif['user_id'] = str(notif['user_id'])
            if 'created_by' in notif:
                notif['created_by'] = str(notif['created_by'])
            # Remove the _id field to avoid serialization issues
            del notif['_id']
        
        return jsonify({
            'notifications': notifications,
            'total': total,
            'limit': limit,
            'offset': offset
        }), 200
    
    except Exception as e:
        return jsonify({'error': f'Failed to fetch notifications: {str(e)}'}), 500


@auth_bp.route('/notifications/<notification_id>/read', methods=['PUT'])
@token_required
def mark_notification_as_read(notification_id):
    """
    Mark a notification as read.
    """
    try:
        from bson import ObjectId
        
        db = get_db()
        
        notif_obj_id = ObjectId(notification_id)
        
        # Update notification
        result = db.user_notifications.update_one(
            {'_id': notif_obj_id, 'user_id': ObjectId(request.user_id)},
            {'$set': {'read': True}}
        )
        
        if result.matched_count == 0:
            return jsonify({'error': 'Notification not found'}), 404
        
        return jsonify({'message': 'Notification marked as read'}), 200
    
    except Exception as e:
        return jsonify({'error': f'Failed to mark notification as read: {str(e)}'}), 500


@auth_bp.route('/notifications/read-all', methods=['PUT'])
@token_required
def mark_all_notifications_as_read():
    """
    Mark all user notifications as read.
    """
    try:
        from bson import ObjectId
        db = get_db()
        
        result = db.user_notifications.update_many(
            {'user_id': ObjectId(request.user_id), 'read': False},
            {'$set': {'read': True}}
        )
        
        return jsonify({
            'message': f'Marked {result.modified_count} notifications as read',
            'updated': result.modified_count
        }), 200
    
    except Exception as e:
        return jsonify({'error': f'Failed to mark all as read: {str(e)}'}), 500


@auth_bp.route('/notifications/<notification_id>', methods=['DELETE'])
@token_required
def delete_notification(notification_id):
    """
    Delete a notification.
    """
    try:
        from bson import ObjectId
        
        db = get_db()
        
        notif_obj_id = ObjectId(notification_id)
        
        # Delete notification
        result = db.user_notifications.delete_one(
            {'_id': notif_obj_id, 'user_id': ObjectId(request.user_id)}
        )
        
        if result.deleted_count == 0:
            return jsonify({'error': 'Notification not found'}), 404
        
        return jsonify({'message': 'Notification deleted'}), 200
    
    except Exception as e:
        return jsonify({'error': f'Failed to delete notification: {str(e)}'}), 500


@auth_bp.route('/notifications/delete-all', methods=['DELETE'])
@token_required
def delete_all_notifications():
    """
    Delete all user notifications.
    """
    try:
        from bson import ObjectId
        db = get_db()
        
        result = db.user_notifications.delete_many(
            {'user_id': ObjectId(request.user_id)}
        )
        
        return jsonify({
            'message': f'Deleted {result.deleted_count} notifications',
            'deleted': result.deleted_count
        }), 200
    
    except Exception as e:
        return jsonify({'error': f'Failed to delete notifications: {str(e)}'}), 500
