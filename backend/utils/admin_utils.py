"""
Admin Utilities
===============
This module provides utility functions for admin authentication and authorization.
Includes decorators for protecting admin-only routes and audit logging helpers.

Security Features:
- Role-based access control (RBAC)
- JWT token validation with admin role verification
- Audit logging for admin actions
- IP address tracking for security monitoring
"""
import jwt
from functools import wraps
from flask import request, jsonify, current_app
from datetime import datetime
from bson.objectid import ObjectId
from pymongo import MongoClient


def get_db():
    """Get MongoDB connection."""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare


def admin_required(f):
    """
    Decorator to protect admin-only routes.
    
    This decorator:
    1. Validates the JWT token
    2. Verifies the user has admin role
    3. Logs the admin action for audit trail
    
    Usage:
        @app.route('/admin/users')
        @admin_required
        def get_users():
            # admin_id is available via request.admin_id
            pass
    
    Returns:
        401: If token is missing or invalid
        403: If user is not an admin
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        print(f"\n{'='*60}")
        print(f"Admin Authorization Check: {request.path}")
        print(f"{'='*60}")
        
        # Extract token from Authorization header
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            try:
                token = auth_header.split(" ")[1]
                print(f"✓ Token extracted from header")
            except IndexError:
                print(f"✗ Invalid authorization header format")
                return jsonify({'error': 'Invalid authorization header'}), 401
        
        if not token:
            print(f"✗ No authorization token provided")
            return jsonify({'error': 'Authorization token is missing'}), 401
        
        # Verify token
        try:
            payload = jwt.decode(
                token,
                current_app.config['JWT_SECRET_KEY'],
                algorithms=['HS256']
            )
            user_id = payload['user_id']
            print(f"✓ Token valid for user: {user_id}")
        except jwt.ExpiredSignatureError:
            print(f"✗ Token has expired")
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            print(f"✗ Invalid token")
            return jsonify({'error': 'Invalid token'}), 401
        
        # Check if user has admin role
        db = get_db()
        user = db.users.find_one({'_id': ObjectId(user_id)})
        
        if not user:
            print(f"✗ User not found: {user_id}")
            return jsonify({'error': 'User not found'}), 404
        
        # Check for admin role
        user_role = user.get('role', 'user')
        if user_role != 'admin':
            print(f"✗ Access denied - User role: {user_role}")
            return jsonify({'error': 'Admin access required'}), 403
        
        print(f"✓ Admin access granted for: {user.get('name', 'Unknown')}")
        
        # Attach admin info to request
        request.admin_id = user_id
        request.admin_name = user.get('name', 'Unknown')
        request.admin_email = user.get('email', 'Unknown')
        
        return f(*args, **kwargs)
    
    return decorated


def log_admin_action(action, target_type, target_id=None, details=None):
    """
    Log an admin action for audit purposes.
    
    This function should be called after any admin action that modifies
    data or accesses sensitive information.
    
    Args:
        action (str): Type of action performed (e.g., 'user_deactivate', 'view_reports')
        target_type (str): Entity type affected (e.g., 'user', 'report', 'system')
        target_id (str): ID of the affected entity (optional)
        details (dict): Additional details about the action (optional)
    
    Example:
        log_admin_action(
            action='user_deactivate',
            target_type='user',
            target_id='user123',
            details={'reason': 'Inactive account'}
        )
    """
    try:
        db = get_db()
        
        # Get admin ID from request context
        admin_id = getattr(request, 'admin_id', None)
        if not admin_id:
            print("Warning: log_admin_action called without admin context")
            return
        
        # Get client IP address
        ip_address = request.remote_addr
        if request.headers.get('X-Forwarded-For'):
            ip_address = request.headers.get('X-Forwarded-For').split(',')[0].strip()
        
        log_entry = {
            'admin_id': ObjectId(admin_id),
            'action': action,
            'target_type': target_type,
            'target_id': ObjectId(target_id) if target_id else None,
            'details': details or {},
            'ip_address': ip_address,
            'user_agent': request.headers.get('User-Agent', 'Unknown'),
            'timestamp': datetime.utcnow()
        }
        
        db.admin_logs.insert_one(log_entry)
        print(f"✓ Admin action logged: {action} on {target_type}")
        
    except Exception as e:
        print(f"✗ Error logging admin action: {str(e)}")


def create_admin_user(db, name, email, password_hash, created_by=None):
    """
    Create a new admin user.
    
    Admin users have elevated privileges and can access the admin dashboard.
    This function should only be called by existing admins or during initial setup.
    
    Args:
        db: MongoDB database connection
        name (str): Admin's full name
        email (str): Admin's email address
        password_hash (str): Hashed password
        created_by (str): ID of the admin who created this account (optional)
    
    Returns:
        ObjectId: ID of the created admin user
    """
    admin_data = {
        'name': name,
        'email': email,
        'password': password_hash,
        'role': 'admin',  # Key difference from regular users
        'status': 'active',
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow(),
        'created_by': ObjectId(created_by) if created_by else None,
        'last_login': None,
        'login_count': 0
    }
    
    result = db.users.insert_one(admin_data)
    print(f"✓ Admin user created: {email}")
    return result.inserted_id


def mask_sensitive_data(data, fields_to_mask=None):
    """
    Mask sensitive fields in data for admin views.
    
    This ensures HIPAA/data privacy compliance by hiding sensitive
    medical information from admin views unless specifically required.
    
    Args:
        data (dict): Data dictionary containing potentially sensitive fields
        fields_to_mask (list): List of field names to mask (optional)
    
    Returns:
        dict: Data with sensitive fields masked
    
    Example:
        masked = mask_sensitive_data(user_data, ['ssn', 'medical_notes'])
        # Returns data with those fields replaced by '****'
    """
    if not data:
        return data
    
    default_sensitive_fields = [
        'password', 'ssn', 'social_security',
        'medical_notes', 'diagnosis_details', 'treatment_details',
        'lab_values', 'medications', 'allergies',
        'phone', 'address', 'date_of_birth'
    ]
    
    fields = fields_to_mask or default_sensitive_fields
    masked_data = data.copy() if isinstance(data, dict) else data
    
    if isinstance(masked_data, dict):
        for field in fields:
            if field in masked_data and masked_data[field]:
                # Mask the field value
                if isinstance(masked_data[field], str):
                    masked_data[field] = '****'
                elif isinstance(masked_data[field], dict):
                    masked_data[field] = {'masked': True}
                elif isinstance(masked_data[field], list):
                    masked_data[field] = ['****' for _ in masked_data[field]]
    
    return masked_data


def get_user_status_display(status):
    """
    Get human-readable status display for user accounts.
    
    Args:
        status (str): User status code
    
    Returns:
        dict: Status information with label and color for UI
    """
    status_map = {
        'active': {'label': 'Active', 'color': 'green', 'icon': 'check-circle'},
        'inactive': {'label': 'Inactive', 'color': 'gray', 'icon': 'minus-circle'},
        'suspended': {'label': 'Suspended', 'color': 'yellow', 'icon': 'pause-circle'},
        'deactivated': {'label': 'Deactivated', 'color': 'red', 'icon': 'x-circle'},
        'pending': {'label': 'Pending', 'color': 'blue', 'icon': 'clock'}
    }
    
    return status_map.get(status, {'label': status.title(), 'color': 'gray', 'icon': 'question-mark-circle'})
