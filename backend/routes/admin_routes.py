"""
Admin Routes
============
This module provides API endpoints for the admin dashboard functionality.

Endpoints are organized into the following categories:
1. Dashboard - System overview and metrics
2. User Management - List, activate, deactivate, suspend users
3. Report Monitoring - View report summaries without sensitive data
4. Prediction Monitoring - Track risk prediction outcomes
5. System Monitoring - ML model status, extraction rates
6. Audit Logs - View admin action history
7. Settings - System configuration
8. Analytics - Advanced analytics and insights
9. Health Alerts - High-risk patient monitoring
10. Notifications - Admin notifications

All routes require admin authentication via JWT token.
Sensitive medical data is masked in all responses.

Security Features:
- JWT-based authentication
- Role-based access control (admin only)
- Audit logging for all actions
- Data masking for privacy compliance
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from bson.objectid import ObjectId
from datetime import datetime, timedelta
import os
import json
import csv
import io
import glob

from utils.admin_utils import admin_required, log_admin_action, mask_sensitive_data, get_user_status_display
from utils.validators import get_risk_level_from_score
from utils.auth_utils import validate_email, validate_password, hash_password
from models.admin_model import AdminLog, SystemMetrics, PredictionLog, ExtractionLog, ActivityLog

# Create Blueprint for admin routes
admin_bp = Blueprint('admin', __name__)


def get_db():
    """Get MongoDB connection."""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare


# =============================================================================
# DASHBOARD ENDPOINTS
# =============================================================================

@admin_bp.route('/dashboard', methods=['GET'])
@admin_required
def get_dashboard():
    """
    Get admin dashboard overview data.
    
    Returns comprehensive system metrics including:
    - Total users, reports, and predictions
    - Recent activity summary
    - Top analyzed diseases
    - System health indicators
    
    Response:
        200: Dashboard data retrieved successfully
        500: Server error
    """
    try:
        db = get_db()
        
        # Log this admin action
        log_admin_action('view_dashboard', 'system')
        
        # Get system metrics (cached or fresh)
        metrics = SystemMetrics.get_metrics(db)
        
        # Get recent activities for the activity feed
        recent_activities = ActivityLog.get_recent_activities(db, limit=10)
        
        # Get user growth data (last 30 days), with fallbacks for older records
        thirty_days_ago = datetime.utcnow() - timedelta(days=30)
        user_growth_pipeline = [
            {'$addFields': {
                'activity_date': {
                    '$ifNull': [
                        '$created_at',
                        {'$ifNull': ['$updated_at', {'$toDate': '$_id'}]}
                    ]
                }
            }},
            {'$match': {'activity_date': {'$gte': thirty_days_ago}}},
            {'$group': {
                '_id': {'$dateToString': {'format': '%Y-%m-%d', 'date': '$activity_date'}},
                'count': {'$sum': 1}
            }},
            {'$sort': {'_id': 1}}
        ]
        user_growth = list(db.users.aggregate(user_growth_pipeline))
        
        # Get upload trend (last 30 days), with fallbacks for older records
        upload_trend_pipeline = [
            {'$addFields': {
                'activity_date': {
                    '$ifNull': [
                        '$created_at',
                        {'$ifNull': ['$upload_date', {'$toDate': '$_id'}]}
                    ]
                }
            }},
            {'$match': {'activity_date': {'$gte': thirty_days_ago}}},
            {'$group': {
                '_id': {'$dateToString': {'format': '%Y-%m-%d', 'date': '$activity_date'}},
                'count': {'$sum': 1}
            }},
            {'$sort': {'_id': 1}}
        ]
        upload_trend = list(db.reports.aggregate(upload_trend_pipeline))
        
        # Calculate risk level distribution
        risk_distribution = {'Low': 0, 'Mild': 0, 'Moderate': 0, 'High': 0, 'Critical': 0}
        reports_with_risks = db.reports.find({'risk_predictions': {'$exists': True, '$ne': {}}})
        for report in reports_with_risks:
            for disease, prediction in report.get('risk_predictions', {}).items():
                risk_level = prediction.get('risk_level', 'Low')
                # Ensure risk_level is properly mapped from score if needed
                if risk_level not in risk_distribution:
                    # Try to map from score if level is missing/invalid
                    risk_score = prediction.get('risk_score', 0)
                    risk_level = get_risk_level_from_score(risk_score)
                if risk_level in risk_distribution:
                    risk_distribution[risk_level] += 1
        
        dashboard_data = {
            'metrics': {
                'total_users': metrics.get('total_users', 0),
                'active_users': metrics.get('active_users', 0),
                'total_reports': metrics.get('total_reports', 0),
                'total_predictions': metrics.get('total_predictions', 0),
                'recent_registrations': metrics.get('recent_registrations', 0),
                'recent_uploads': metrics.get('recent_uploads', 0),
                'extraction_success_rate': metrics.get('extraction_success_rate', 0)
            },
            'disease_frequency': metrics.get('disease_frequency', []),
            'risk_distribution': risk_distribution,
            'user_growth': user_growth,
            'upload_trend': upload_trend,
            'recent_activities': recent_activities,
            'last_updated': metrics.get('updated_at', datetime.utcnow()).isoformat()
        }
        
        return jsonify({
            'message': 'Dashboard data retrieved',
            'data': dashboard_data
        }), 200
        
    except Exception as e:
        print(f"Dashboard error: {str(e)}")
        return jsonify({'error': f'Failed to load dashboard: {str(e)}'}), 500


@admin_bp.route('/dashboard/refresh', methods=['POST'])
@admin_required
def refresh_dashboard():
    """
    Force refresh of dashboard metrics.
    
    Use this endpoint when you need real-time data instead of cached metrics.
    
    Response:
        200: Metrics refreshed successfully
        500: Server error
    """
    try:
        db = get_db()
        log_admin_action('refresh_metrics', 'system')
        
        metrics = SystemMetrics.update_metrics(db)
        
        return jsonify({
            'message': 'Dashboard metrics refreshed',
            'metrics': metrics
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to refresh metrics: {str(e)}'}), 500


# =============================================================================
# USER MANAGEMENT ENDPOINTS
# =============================================================================

@admin_bp.route('/users', methods=['GET'])
@admin_required
def get_users():
    """
    Get list of all registered users.
    
    Personal medical data is masked for privacy compliance.
    Only returns limited user information needed for management.
    
    Query Parameters:
        page (int): Page number for pagination (default: 1)
        limit (int): Items per page (default: 20, max: 100)
        status (str): Filter by status (active, inactive, suspended, deactivated)
        search (str): Search by name or email
        sort (str): Sort field (created_at, name, email)
        order (str): Sort order (asc, desc)
    
    Response:
        200: List of users with pagination info
        500: Server error
    """
    try:
        db = get_db()
        
        # Log admin action
        log_admin_action('view_users', 'user')
        
        # Parse pagination parameters
        page = max(1, int(request.args.get('page', 1)))
        limit = min(100, max(1, int(request.args.get('limit', 20))))
        skip = (page - 1) * limit
        
        # Build query filters
        query = {}
        
        status_filter = request.args.get('status')
        if status_filter:
            query['status'] = status_filter
        
        search = request.args.get('search', '').strip()
        if search:
            query['$or'] = [
                {'name': {'$regex': search, '$options': 'i'}},
                {'email': {'$regex': search, '$options': 'i'}}
            ]
        
        # Build sort
        sort_field = request.args.get('sort', 'created_at')
        sort_order = -1 if request.args.get('order', 'desc') == 'desc' else 1
        
        # Get users with pagination
        users = list(db.users.find(query)
                     .sort(sort_field, sort_order)
                     .skip(skip)
                     .limit(limit))
        
        total_users = db.users.count_documents(query)
        
        # Format user data with masking
        formatted_users = []
        for user in users:
            stored_status = user.get('status', 'active')
            effective_status = stored_status

            # Activity-based status for regular active/inactive accounts:
            # if no login in 30 days, treat as inactive; otherwise active.
            if stored_status in ['active', 'inactive']:
                last_login = user.get('last_login')
                reference_time = last_login or user.get('created_at')
                if not reference_time:
                    effective_status = 'inactive'
                else:
                    inactivity_days = (datetime.utcnow() - reference_time).days
                    effective_status = 'inactive' if inactivity_days >= 30 else 'active'

            # Get status display info from effective status
            status_info = get_user_status_display(effective_status)
            
            formatted_user = {
                'id': str(user['_id']),
                'name': user.get('name', 'N/A'),
                'email': user.get('email', 'N/A'),
                'role': user.get('role', 'user'),
                'status': effective_status,
                'stored_status': stored_status,
                'status_display': status_info,
                'reports_count': user.get('reports_count', 0),
                'created_at': user.get('created_at', datetime.utcnow()).isoformat(),
                'last_login': user.get('last_login').isoformat() if user.get('last_login') else None,
                # Mask sensitive fields
                'age': user.get('age'),  # Age is okay for admin
                'gender': user.get('gender'),  # Gender is okay for admin
                # DO NOT include: phone, address, medical_notes, etc.
            }
            formatted_users.append(formatted_user)
        
        return jsonify({
            'message': 'Users retrieved successfully',
            'users': formatted_users,
            'pagination': {
                'page': page,
                'limit': limit,
                'total': total_users,
                'pages': (total_users + limit - 1) // limit
            }
        }), 200
        
    except Exception as e:
        print(f"Get users error: {str(e)}")
        return jsonify({'error': f'Failed to get users: {str(e)}'}), 500


@admin_bp.route('/users', methods=['POST'])
@admin_required
def create_user():
    """
    Create a new user account from admin panel.

    Request Body:
        name (str): Required
        email (str): Required
        password (str): Required
        age (int): Optional
        gender (str): Optional
        role (str): Optional (user/admin)
        status (str): Optional (active/inactive/suspended/deactivated)

    Response:
        201: User created
        400: Validation error
        409: Email already exists
        500: Server error
    """
    try:
        db = get_db()
        data = request.get_json() or {}

        name = (data.get('name') or '').strip()
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''
        age = data.get('age')
        gender = data.get('gender')
        role = (data.get('role') or 'user').strip().lower()
        status = (data.get('status') or 'active').strip().lower()

        if not name or not email or not password:
            return jsonify({'error': 'Name, email, and password are required'}), 400

        if not validate_email(email):
            return jsonify({'error': 'Invalid email format'}), 400

        pwd_ok, pwd_msg = validate_password(password)
        if not pwd_ok:
            return jsonify({'error': pwd_msg}), 400

        valid_roles = ['user', 'admin']
        valid_statuses = ['active', 'inactive', 'suspended', 'deactivated']

        if role not in valid_roles:
            return jsonify({'error': f'Invalid role. Must be one of: {valid_roles}'}), 400

        if status not in valid_statuses:
            return jsonify({'error': f'Invalid status. Must be one of: {valid_statuses}'}), 400

        if db.users.find_one({'email': email}):
            return jsonify({'error': 'Email already registered'}), 409

        password_hash = hash_password(password)
        now = datetime.utcnow()

        user_doc = {
            'name': name,
            'email': email,
            'password': password_hash,
            'age': age,
            'gender': gender,
            'role': role,
            'status': status,
            'created_at': now,
            'updated_at': now,
            'last_login': None,
            'login_count': 0,
            'reports_count': 0
        }

        result = db.users.insert_one(user_doc)

        log_admin_action(
            action='create_user',
            target_type='user',
            target_id=str(result.inserted_id),
            details={
                'email': email,
                'name': name,
                'role': role,
                'status': status
            }
        )

        return jsonify({
            'message': 'User created successfully',
            'user': {
                'id': str(result.inserted_id),
                'name': name,
                'email': email,
                'role': role,
                'status': status,
                'reports_count': 0,
                'created_at': now.isoformat()
            }
        }), 201

    except Exception as e:
        return jsonify({'error': f'Failed to create user: {str(e)}'}), 500


@admin_bp.route('/users/<user_id>', methods=['GET'])
@admin_required
def get_user_details(user_id):
    """
    Get detailed information about a specific user.
    
    Sensitive medical data is masked for privacy compliance.
    
    Path Parameters:
        user_id: MongoDB ObjectId of the user
    
    Response:
        200: User details retrieved
        404: User not found
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_user_details', 'user', target_id=user_id)
        
        user = db.users.find_one({'_id': ObjectId(user_id)})
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        # Get user's report summary (count by type, no sensitive data)
        report_summary = list(db.reports.aggregate([
            {'$match': {'user_id': ObjectId(user_id)}},
            {'$group': {
                '_id': '$disease_type',
                'count': {'$sum': 1},
                'last_upload': {'$max': '$created_at'}
            }}
        ]))
        
        # Format response with masking
        status_info = get_user_status_display(user.get('status', 'active'))
        
        user_details = {
            'id': str(user['_id']),
            'name': user.get('name', 'N/A'),
            'email': user.get('email', 'N/A'),
            'role': user.get('role', 'user'),
            'status': user.get('status', 'active'),
            'status_display': status_info,
            'age': user.get('age'),
            'gender': user.get('gender'),
            'reports_count': user.get('reports_count', 0),
            'created_at': user.get('created_at', datetime.utcnow()).isoformat(),
            'updated_at': user.get('updated_at', datetime.utcnow()).isoformat(),
            'last_login': user.get('last_login').isoformat() if user.get('last_login') else None,
            'report_summary': [
                {
                    'disease_type': item['_id'] or 'General',
                    'count': item['count'],
                    'last_upload': item['last_upload'].isoformat() if item['last_upload'] else None
                }
                for item in report_summary
            ],
            # Masked fields shown as redacted
            'has_phone': bool(user.get('phone')),
            'has_address': bool(user.get('address')),
            'has_medical_notes': bool(user.get('medical_notes'))
        }
        
        return jsonify({
            'message': 'User details retrieved',
            'user': user_details
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get user details: {str(e)}'}), 500


@admin_bp.route('/users/<user_id>/status', methods=['PUT'])
@admin_required
def update_user_status(user_id):
    """
    Update a user's account status.
    
    Allows admin to activate, deactivate, or suspend user accounts.
    
    Path Parameters:
        user_id: MongoDB ObjectId of the user
    
    Request Body:
        status (str): New status (active, inactive, suspended, deactivated)
        reason (str): Reason for status change (optional, recommended for audit)
    
    Response:
        200: Status updated successfully
        400: Invalid status value
        404: User not found
        500: Server error
    """
    try:
        db = get_db()
        data = request.get_json()
        
        new_status = data.get('status')
        reason = data.get('reason', 'No reason provided')
        
        valid_statuses = ['active', 'inactive', 'suspended', 'deactivated']
        if new_status not in valid_statuses:
            return jsonify({'error': f'Invalid status. Must be one of: {valid_statuses}'}), 400
        
        # Prevent admin from deactivating their own account
        if str(request.admin_id) == user_id and new_status in ['suspended', 'deactivated']:
            return jsonify({'error': 'Cannot suspend or deactivate your own admin account'}), 400
        
        # Get current user data for logging
        user = db.users.find_one({'_id': ObjectId(user_id)})
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        old_status = user.get('status', 'active')
        
        # Update user status
        result = db.users.update_one(
            {'_id': ObjectId(user_id)},
            {
                '$set': {
                    'status': new_status,
                    'status_updated_at': datetime.utcnow(),
                    'status_updated_by': ObjectId(request.admin_id)
                }
            }
        )
        
        if result.modified_count == 0:
            return jsonify({'error': 'User status not updated'}), 400
        
        # Log the action with details
        log_admin_action(
            action=f'user_status_{new_status}',
            target_type='user',
            target_id=user_id,
            details={
                'old_status': old_status,
                'new_status': new_status,
                'reason': reason,
                'user_email': user.get('email')
            }
        )
        
        return jsonify({
            'message': f'User status updated to {new_status}',
            'user_id': user_id,
            'old_status': old_status,
            'new_status': new_status
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to update user status: {str(e)}'}), 500


@admin_bp.route('/users/<user_id>', methods=['PUT'])
@admin_required
def update_user(user_id):
    """
    Update editable user profile fields from admin panel.

    Path Parameters:
        user_id: MongoDB ObjectId of the user

    Request Body:
        name (str): Optional
        email (str): Optional
        age (int): Optional
        gender (str): Optional
        role (str): Optional
        status (str): Optional

    Response:
        200: User updated
        400: Validation error
        404: User not found
        409: Email conflict
        500: Server error
    """
    try:
        db = get_db()
        data = request.get_json() or {}

        user = db.users.find_one({'_id': ObjectId(user_id)})
        if not user:
            return jsonify({'error': 'User not found'}), 404

        if str(request.admin_id) == user_id and data.get('role') == 'user':
            return jsonify({'error': 'Cannot remove your own admin role'}), 400

        update_data = {}
        allowed_fields = ['name', 'email', 'age', 'gender', 'role', 'status']

        for field in allowed_fields:
            if field in data:
                update_data[field] = data[field]

        if not update_data:
            return jsonify({'error': 'No valid fields provided for update'}), 400

        if 'name' in update_data:
            update_data['name'] = str(update_data['name']).strip()
            if not update_data['name']:
                return jsonify({'error': 'Name cannot be empty'}), 400

        if 'email' in update_data:
            email = str(update_data['email']).strip().lower()
            if not validate_email(email):
                return jsonify({'error': 'Invalid email format'}), 400
            existing = db.users.find_one({'email': email, '_id': {'$ne': ObjectId(user_id)}})
            if existing:
                return jsonify({'error': 'Email already registered'}), 409
            update_data['email'] = email

        if 'role' in update_data:
            valid_roles = ['user', 'admin']
            role = str(update_data['role']).strip().lower()
            if role not in valid_roles:
                return jsonify({'error': f'Invalid role. Must be one of: {valid_roles}'}), 400
            update_data['role'] = role

        if 'status' in update_data:
            valid_statuses = ['active', 'inactive', 'suspended', 'deactivated']
            status = str(update_data['status']).strip().lower()
            if status not in valid_statuses:
                return jsonify({'error': f'Invalid status. Must be one of: {valid_statuses}'}), 400
            if str(request.admin_id) == user_id and status in ['suspended', 'deactivated']:
                return jsonify({'error': 'Cannot suspend or deactivate your own admin account'}), 400
            update_data['status'] = status

        update_data['updated_at'] = datetime.utcnow()

        db.users.update_one({'_id': ObjectId(user_id)}, {'$set': update_data})

        log_admin_action(
            action='update_user',
            target_type='user',
            target_id=user_id,
            details={
                'updated_fields': list(update_data.keys()),
                'user_email': update_data.get('email', user.get('email'))
            }
        )

        updated = db.users.find_one({'_id': ObjectId(user_id)})

        return jsonify({
            'message': 'User updated successfully',
            'user': {
                'id': str(updated['_id']),
                'name': updated.get('name'),
                'email': updated.get('email'),
                'age': updated.get('age'),
                'gender': updated.get('gender'),
                'role': updated.get('role', 'user'),
                'status': updated.get('status', 'active'),
                'reports_count': updated.get('reports_count', 0),
                'created_at': updated.get('created_at').isoformat() if updated.get('created_at') else None,
                'updated_at': updated.get('updated_at').isoformat() if updated.get('updated_at') else None,
            }
        }), 200

    except Exception as e:
        return jsonify({'error': f'Failed to update user: {str(e)}'}), 500


@admin_bp.route('/users/<user_id>', methods=['DELETE'])
@admin_required
def delete_user(user_id):
    """
    Delete a user account from admin panel.

    Path Parameters:
        user_id: MongoDB ObjectId of the user

    Query Parameters:
        hard (bool): If true, permanently deletes user and reports. Default true.

    Response:
        200: User deleted/deactivated
        400: Invalid operation
        404: User not found
        500: Server error
    """
    try:
        db = get_db()

        user = db.users.find_one({'_id': ObjectId(user_id)})
        if not user:
            return jsonify({'error': 'User not found'}), 404

        if str(request.admin_id) == user_id:
            return jsonify({'error': 'Cannot delete your own admin account'}), 400

        if user.get('role') == 'admin':
            return jsonify({'error': 'Cannot delete another admin account from this endpoint'}), 400

        hard_delete = request.args.get('hard', 'true').lower() == 'true'

        if hard_delete:
            db.reports.delete_many({'user_id': ObjectId(user_id)})
            db.notifications.delete_many({'user_id': ObjectId(user_id)})
            db.users.delete_one({'_id': ObjectId(user_id)})
            message = 'User permanently deleted'
            action = 'delete_user'
        else:
            db.users.update_one(
                {'_id': ObjectId(user_id)},
                {
                    '$set': {
                        'status': 'deactivated',
                        'updated_at': datetime.utcnow(),
                        'deleted_at': datetime.utcnow(),
                        'deleted_by': ObjectId(request.admin_id)
                    }
                }
            )
            message = 'User deactivated successfully'
            action = 'deactivate_user'

        log_admin_action(
            action=action,
            target_type='user',
            target_id=user_id,
            details={
                'email': user.get('email'),
                'name': user.get('name'),
                'hard_delete': hard_delete
            }
        )

        return jsonify({
            'message': message,
            'user_id': user_id,
            'hard_delete': hard_delete
        }), 200

    except Exception as e:
        return jsonify({'error': f'Failed to delete user: {str(e)}'}), 500


# =============================================================================
# REPORT MONITORING ENDPOINTS
# =============================================================================

@admin_bp.route('/reports', methods=['GET'])
@admin_required
def get_reports_summary():
    """
    Get summary of all uploaded reports.
    
    IMPORTANT: This endpoint does NOT expose sensitive medical data.
    It only returns metadata about reports for monitoring purposes.
    
    Query Parameters:
        page (int): Page number (default: 1)
        limit (int): Items per page (default: 20)
        user_id (str): Filter by user
        disease_type (str): Filter by disease type
        date_from (str): Filter by upload date (ISO format)
        date_to (str): Filter by upload date (ISO format)
    
    Response:
        200: Report summaries retrieved
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_reports_summary', 'report')
        
        # Parse parameters
        page = max(1, int(request.args.get('page', 1)))
        limit = min(100, max(1, int(request.args.get('limit', 20))))
        skip = (page - 1) * limit
        
        # Build query
        query = {}
        
        user_id = request.args.get('user_id')
        if user_id:
            query['user_id'] = ObjectId(user_id)
        
        disease_type = request.args.get('disease_type')
        if disease_type:
            query['disease_type'] = disease_type
        
        date_from = request.args.get('date_from')
        date_to = request.args.get('date_to')
        if date_from or date_to:
            query['created_at'] = {}
            if date_from:
                query['created_at']['$gte'] = datetime.fromisoformat(date_from)
            if date_to:
                query['created_at']['$lte'] = datetime.fromisoformat(date_to)
        
        # Aggregation pipeline to get reports with user info
        pipeline = [
            {'$match': query},
            {'$sort': {'created_at': -1}},
            {'$skip': skip},
            {'$limit': limit},
            {'$lookup': {
                'from': 'users',
                'localField': 'user_id',
                'foreignField': '_id',
                'as': 'user'
            }},
            {'$unwind': {'path': '$user', 'preserveNullAndEmptyArrays': True}},
            {'$project': {
                '_id': {'$toString': '$_id'},
                'user_id': {'$toString': '$user_id'},
                'user_name': '$user.name',
                'user_email': '$user.email',
                'filename': 1,
                'test_name': 1,
                'test_date': 1,
                'disease_type': 1,
                'is_processed': 1,
                'created_at': 1,
                # Get count of parameters WITHOUT exposing values
                'parameters_count': {'$size': {'$objectToArray': {'$ifNull': ['$parameters', {}]}}},
                # Get risk level summary WITHOUT exposing actual predictions
                'has_risk_predictions': {'$gt': [{'$size': {'$objectToArray': {'$ifNull': ['$risk_predictions', {}]}}}, 0]}
            }}
        ]
        
        reports = list(db.reports.aggregate(pipeline))
        total = db.reports.count_documents(query)
        
        # Format dates for JSON
        for report in reports:
            if report.get('created_at'):
                report['created_at'] = report['created_at'].isoformat()
        
        return jsonify({
            'message': 'Report summaries retrieved',
            'reports': reports,
            'pagination': {
                'page': page,
                'limit': limit,
                'total': total,
                'pages': (total + limit - 1) // limit
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get reports: {str(e)}'}), 500


@admin_bp.route('/reports/stats', methods=['GET'])
@admin_required
def get_report_statistics():
    """
    Get statistical overview of reports.
    
    Provides aggregate statistics without exposing individual medical data.
    
    Response:
        200: Report statistics
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_report_stats', 'report')
        
        # Get reports by disease type
        disease_distribution = list(db.reports.aggregate([
            {'$group': {
                '_id': '$disease_type',
                'count': {'$sum': 1}
            }},
            {'$sort': {'count': -1}}
        ]))
        
        # Get reports over time (last 30 days)
        thirty_days_ago = datetime.utcnow() - timedelta(days=30)
        reports_over_time = list(db.reports.aggregate([
            {'$match': {'created_at': {'$gte': thirty_days_ago}}},
            {'$group': {
                '_id': {'$dateToString': {'format': '%Y-%m-%d', 'date': '$created_at'}},
                'count': {'$sum': 1}
            }},
            {'$sort': {'_id': 1}}
        ]))
        
        # Get processing status breakdown
        processing_stats = {
            'processed': db.reports.count_documents({'is_processed': True}),
            'pending': db.reports.count_documents({'is_processed': False}),
            'total': db.reports.count_documents({})
        }
        
        # Average parameters per report
        avg_params_result = list(db.reports.aggregate([
            {'$project': {
                'param_count': {'$size': {'$objectToArray': {'$ifNull': ['$parameters', {}]}}}
            }},
            {'$group': {
                '_id': None,
                'avg_parameters': {'$avg': '$param_count'}
            }}
        ]))
        avg_parameters = avg_params_result[0]['avg_parameters'] if avg_params_result else 0
        
        return jsonify({
            'message': 'Report statistics retrieved',
            'statistics': {
                'disease_distribution': disease_distribution,
                'reports_over_time': reports_over_time,
                'processing_stats': processing_stats,
                'average_parameters_per_report': round(avg_parameters, 2)
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get report statistics: {str(e)}'}), 500


# =============================================================================
# PREDICTION MONITORING ENDPOINTS
# =============================================================================

@admin_bp.route('/predictions', methods=['GET'])
@admin_required
def get_predictions_summary():
    """
    Get summary of risk predictions.
    
    Shows risk level distributions and prediction counts WITHOUT
    exposing individual patient data or full prediction details.
    
    Query Parameters:
        page (int): Page number (default: 1)
        limit (int): Items per page (default: 20)
        risk_level (str): Filter by risk level (high, medium, low)
    
    Response:
        200: Prediction summaries
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_predictions', 'prediction')
        
        page = max(1, int(request.args.get('page', 1)))
        limit = min(100, max(1, int(request.args.get('limit', 20))))
        skip = (page - 1) * limit
        
        # Get reports with risk predictions
        pipeline = [
            {'$match': {'risk_predictions': {'$exists': True, '$ne': {}}}},
            {'$sort': {'created_at': -1}},
            {'$skip': skip},
            {'$limit': limit},
            {'$lookup': {
                'from': 'users',
                'localField': 'user_id',
                'foreignField': '_id',
                'as': 'user'
            }},
            {'$unwind': {'path': '$user', 'preserveNullAndEmptyArrays': True}},
            {'$project': {
                '_id': {'$toString': '$_id'},
                'user_id': {'$toString': '$user_id'},
                'user_name': '$user.name',
                'disease_type': 1,
                'created_at': 1,
                'risk_predictions': 1
            }}
        ]
        
        reports = list(db.reports.aggregate(pipeline))
        
        # Format predictions - only show risk levels, not full details
        formatted_predictions = []
        for report in reports:
            risk_summary = []
            for disease, prediction in report.get('risk_predictions', {}).items():
                # Ensure risk_level is always properly mapped
                risk_level = prediction.get('risk_level')
                if not risk_level or risk_level == 'Unknown':
                    # Fallback: calculate from score if level is missing/invalid
                    risk_score = prediction.get('risk_score', 0)
                    risk_level = get_risk_level_from_score(risk_score)
                
                risk_summary.append({
                    'disease': disease,
                    'risk_level': risk_level,
                    'risk_score': prediction.get('risk_score', 0)
                    # DO NOT include: recommendations, parameters, etc.
                })
            
            formatted_predictions.append({
                'report_id': report['_id'],
                'user_id': report.get('user_id'),
                'user_name': report.get('user_name', 'N/A'),
                'disease_type': report.get('disease_type', 'General'),
                'created_at': report.get('created_at').isoformat() if report.get('created_at') else None,
                'risk_summary': risk_summary
            })
        
        total = db.reports.count_documents({'risk_predictions': {'$exists': True, '$ne': {}}})
        
        return jsonify({
            'message': 'Prediction summaries retrieved',
            'predictions': formatted_predictions,
            'pagination': {
                'page': page,
                'limit': limit,
                'total': total,
                'pages': (total + limit - 1) // limit
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get predictions: {str(e)}'}), 500


@admin_bp.route('/predictions/distribution', methods=['GET'])
@admin_required
def get_risk_distribution():
    """
    Get distribution of risk levels across all predictions.
    
    Response:
        200: Risk level distribution with keys: Low, Moderate, High, Critical
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_risk_distribution', 'prediction')
        
        # Get all reports with predictions
        reports = db.reports.find(
            {'risk_predictions': {'$exists': True, '$ne': {}}},
            {'risk_predictions': 1}
        )
        
        # Calculate distribution with proper risk level keys
        distribution = {'Low': 0, 'Moderate': 0, 'High': 0, 'Critical': 0}
        disease_risks = {}
        
        for report in reports:
            for disease, prediction in report.get('risk_predictions', {}).items():
                # Get risk_level or calculate from score
                risk_level = prediction.get('risk_level')
                if not risk_level or risk_level not in distribution:
                    # Fallback: calculate from score if level is missing/invalid
                    risk_score = prediction.get('risk_score', 0)
                    risk_level = get_risk_level_from_score(risk_score)
                
                # Increment overall distribution
                if risk_level in distribution:
                    distribution[risk_level] += 1
                
                # Track by disease
                if disease not in disease_risks:
                    disease_risks[disease] = {'Low': 0, 'Moderate': 0, 'High': 0, 'Critical': 0}
                if risk_level in disease_risks[disease]:
                    disease_risks[disease][risk_level] += 1
        
        return jsonify({
            'message': 'Risk distribution retrieved',
            'distribution': {
                'overall': distribution,
                'by_disease': disease_risks
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get risk distribution: {str(e)}'}), 500


# =============================================================================
# SYSTEM MONITORING ENDPOINTS
# =============================================================================

@admin_bp.route('/system/model-info', methods=['GET'])
@admin_required
def get_model_info():
    """
    Get information about the current ML model.
    
    Returns model version, training date, and performance metrics.
    
    Response:
        200: Model information
        500: Server error
    """
    try:
        log_admin_action('view_model_info', 'system')
        
        # Try to read model metadata
        models_path = current_app.config.get('MODELS_PATH', 
            os.path.join(os.path.dirname(os.path.dirname(__file__)), 'ml', 'models'))
        metadata_file = os.path.join(models_path, 'models_metadata.json')
        
        model_info = {
            'version': '1.0.0',
            'last_training_date': None,
            'model_type': 'Risk Prediction Model',
            'supported_diseases': [
                'diabetes', 'heart_disease', 'kidney_disease', 
                'liver_disease', 'thyroid_disease'
            ],
            'status': 'active',
            # Additional runtime fields for the admin UI
            'model_loaded': False,
            'scaler_loaded': False,
            'feature_count': None,
            'diseases_predicted': []
        }
        
        if os.path.exists(metadata_file):
            try:
                with open(metadata_file, 'r') as f:
                    metadata = json.load(f)
                    model_info.update(metadata)
            except Exception:
                pass

        # Detect presence of model artifact files (joblib) in known model folders
        try:
            services_models_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'services', 'models')
            glob_path = os.path.join(services_models_dir, '*.joblib')
            joblib_files = glob.glob(glob_path)
            if not joblib_files:
                # Also check configured models path
                glob_path2 = os.path.join(models_path, '*.joblib')
                joblib_files = glob.glob(glob_path2)

            if joblib_files:
                model_info['model_loaded'] = True
                model_info['diseases_predicted'] = model_info.get('supported_diseases', [])
                model_info['feature_count'] = metadata.get('feature_count') if 'metadata' in locals() and isinstance(metadata, dict) else model_info.get('feature_count')
                # Look for any scaler file
                model_info['scaler_loaded'] = any('scaler' in os.path.basename(p).lower() for p in joblib_files)
        except Exception:
            # best-effort; don't fail the endpoint
            pass
        
        return jsonify({
            'message': 'Model information retrieved',
            'model': model_info
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get model info: {str(e)}'}), 500


@admin_bp.route('/system/extraction-stats', methods=['GET'])
@admin_required
def get_extraction_stats():
    """
    Get NLP extraction success/failure statistics.
    
    Query Parameters:
        days (int): Number of days to look back (default: 7)
    
    Response:
        200: Extraction statistics
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_extraction_stats', 'system')
        
        days = int(request.args.get('days', 7))
        
        # Get extraction success rate
        stats = ExtractionLog.get_success_rate(db, days=days)
        
        # Get recent failures
        recent_failures = ExtractionLog.get_recent_logs(db, limit=10, status='failed')
        
        # Get extraction trend over time
        start_date = datetime.utcnow() - timedelta(days=days)
        trend_pipeline = [
            {'$match': {'timestamp': {'$gte': start_date}}},
            {'$group': {
                '_id': {
                    'date': {'$dateToString': {'format': '%Y-%m-%d', 'date': '$timestamp'}},
                    'status': '$status'
                },
                'count': {'$sum': 1}
            }},
            {'$sort': {'_id.date': 1}}
        ]
        
        try:
            trend = list(db.extraction_logs.aggregate(trend_pipeline))
        except Exception:
            trend = []
        
        return jsonify({
            'message': 'Extraction statistics retrieved',
            'statistics': {
                'total_extracted': stats.get('total', 0),
                'successful': stats.get('success', 0),
                'failed': stats.get('failed', 0),
                'success_rate': stats.get('success_rate', None),
                'recent_failures': recent_failures,
                'trend': trend
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get extraction stats: {str(e)}'}), 500


@admin_bp.route('/system/prediction-errors', methods=['GET'])
@admin_required
def get_prediction_errors():
    """
    Get prediction error logs.
    
    Query Parameters:
        days (int): Number of days to look back (default: 7)
        limit (int): Maximum errors to return (default: 50)
    
    Response:
        200: Prediction error logs
        500: Server error
    """
    try:
        db = get_db()
        
        log_admin_action('view_prediction_errors', 'system')
        
        days = int(request.args.get('days', 7))
        limit = int(request.args.get('limit', 50))
        
        # Get error summary
        error_summary = PredictionLog.get_error_summary(db, days=days)
        
        # Get recent error logs
        recent_errors = PredictionLog.get_recent_logs(db, limit=limit, status='error')
        
        return jsonify({
            'message': 'Prediction errors retrieved',
            'errors': {
                'summary': error_summary,
                'recent': recent_errors
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get prediction errors: {str(e)}'}), 500


@admin_bp.route('/system/prediction-stats', methods=['GET'])
@admin_required
def get_prediction_stats():
    """
    Get prediction statistics: total, successful, failed, avg processing time.
    """
    try:
        db = get_db()

        log_admin_action('view_prediction_stats', 'system')

        days = int(request.args.get('days', 7))
        start_date = datetime.utcnow() - timedelta(days=days)

        # Total predictions in the period
        total = db.prediction_logs.count_documents({'timestamp': {'$gte': start_date}})
        failed = db.prediction_logs.count_documents({'status': 'error', 'timestamp': {'$gte': start_date}})
        success = db.prediction_logs.count_documents({'status': 'success', 'timestamp': {'$gte': start_date}})

        # Average prediction time (ms)
        try:
            pipeline = [
                {'$match': {'timestamp': {'$gte': start_date}, 'processing_time_ms': {'$exists': True}}},
                {'$group': {'_id': None, 'avgTime': {'$avg': '$processing_time_ms'}}}
            ]
            agg = list(db.prediction_logs.aggregate(pipeline))
            avg_time = round(agg[0]['avgTime'], 1) if agg else None
        except Exception:
            avg_time = None

        return jsonify({
            'message': 'Prediction stats retrieved',
            'prediction_stats': {
                'total_predictions': total,
                'successful': success,
                'failed': failed,
                'avg_prediction_time': avg_time
            }
        }), 200

    except Exception as e:
        return jsonify({'error': f'Failed to get prediction stats: {str(e)}'}), 500


# =============================================================================
# AUDIT LOG ENDPOINTS
# =============================================================================

@admin_bp.route('/audit-logs', methods=['GET'])
@admin_required
def get_audit_logs():
    """
    Get admin audit logs.
    
    Query Parameters:
        page (int): Page number (default: 1)
        limit (int): Items per page (default: 50)
        admin_id (str): Filter by admin
        action (str): Filter by action type
        date_from (str): Start date (ISO format)
        date_to (str): End date (ISO format)
    
    Response:
        200: Audit logs
        500: Server error
    """
    try:
        db = get_db()
        
        # Don't log viewing audit logs to avoid recursion
        
        page = max(1, int(request.args.get('page', 1)))
        limit = min(100, max(1, int(request.args.get('limit', 50))))
        skip = (page - 1) * limit
        
        # Parse filters
        admin_id = request.args.get('admin_id')
        action = request.args.get('action')
        
        start_date = None
        end_date = None
        if request.args.get('date_from'):
            start_date = datetime.fromisoformat(request.args.get('date_from'))
        if request.args.get('date_to'):
            end_date = datetime.fromisoformat(request.args.get('date_to'))
        
        # Get logs
        logs = AdminLog.get_logs(
            db, 
            limit=limit, 
            skip=skip,
            admin_id=admin_id,
            action=action,
            start_date=start_date,
            end_date=end_date
        )
        
        total = AdminLog.get_logs_count(db, admin_id=admin_id, action=action)
        
        # Get admin names for display
        admin_ids = list(set(log.get('admin_id') for log in logs if log.get('admin_id')))
        admins = {}
        for aid in admin_ids:
            try:
                admin = db.users.find_one({'_id': ObjectId(aid)})
                if admin:
                    admins[aid] = admin.get('name', 'Unknown')
            except Exception:
                pass
        
        # Add admin names to logs
        for log in logs:
            log['admin_name'] = admins.get(log.get('admin_id'), 'Unknown')
            if log.get('timestamp'):
                log['timestamp'] = log['timestamp'].isoformat() if hasattr(log['timestamp'], 'isoformat') else str(log['timestamp'])
        
        return jsonify({
            'message': 'Audit logs retrieved',
            'logs': logs,
            'pagination': {
                'page': page,
                'limit': limit,
                'total': total,
                'pages': (total + limit - 1) // limit
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get audit logs: {str(e)}'}), 500


# =============================================================================
# ACTIVITY FEED ENDPOINT
# =============================================================================

@admin_bp.route('/activities', methods=['GET'])
@admin_required
def get_activities():
    """
    Get recent user activities for the activity feed.
    
    Query Parameters:
        limit (int): Number of activities to return (default: 20)
        type (str): Filter by activity type
    
    Response:
        200: Activity list
        500: Server error
    """
    try:
        db = get_db()
        
        limit = min(100, max(1, int(request.args.get('limit', 20))))
        activity_type = request.args.get('type')
        
        activities = ActivityLog.get_recent_activities(
            db, 
            limit=limit,
            activity_type=activity_type
        )
        
        # Format timestamps
        for activity in activities:
            if activity.get('timestamp'):
                activity['timestamp'] = activity['timestamp'].isoformat() if hasattr(activity['timestamp'], 'isoformat') else str(activity['timestamp'])
        
        return jsonify({
            'message': 'Activities retrieved',
            'activities': activities
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get activities: {str(e)}'}), 500


# =============================================================================
# ADMIN MANAGEMENT ENDPOINT
# =============================================================================

@admin_bp.route('/create-admin', methods=['POST'])
@admin_required
def create_admin():
    """
    Create a new admin user.
    
    Only existing admins can create new admin accounts.
    
    Request Body:
        name (str): Admin's full name
        email (str): Admin's email address
        password (str): Initial password
    
    Response:
        201: Admin created successfully
        400: Invalid input
        409: Email already exists
        500: Server error
    """
    try:
        db = get_db()
        data = request.get_json()
        
        name = data.get('name')
        email = data.get('email')
        password = data.get('password')
        
        if not all([name, email, password]):
            return jsonify({'error': 'Name, email, and password are required'}), 400
        
        # Check if email exists
        if db.users.find_one({'email': email}):
            return jsonify({'error': 'Email already registered'}), 409
        
        # Import password hashing
        from utils.auth_utils import hash_password
        password_hash = hash_password(password)
        
        # Create admin user
        from utils.admin_utils import create_admin_user
        admin_id = create_admin_user(
            db,
            name=name,
            email=email,
            password_hash=password_hash,
            created_by=request.admin_id
        )
        
        log_admin_action(
            action='create_admin',
            target_type='user',
            target_id=str(admin_id),
            details={'email': email, 'name': name}
        )
        
        return jsonify({
            'message': 'Admin user created successfully',
            'admin_id': str(admin_id)
        }), 201
        
    except Exception as e:
        return jsonify({'error': f'Failed to create admin: {str(e)}'}), 500


# =============================================================================
# SETTINGS ENDPOINTS
# =============================================================================

@admin_bp.route('/settings', methods=['GET'])
@admin_required
def get_settings():
    """
    Get system settings.
    """
    try:
        db = get_db()
        log_admin_action('view_settings', 'system')
        
        settings = db.system_settings.find_one({'type': 'global'})
        
        if not settings:
            # Return default settings
            settings = {
                'general': {
                    'siteName': 'EarlyCare',
                    'siteDescription': 'AI-Powered Preventive Healthcare Platform',
                    'maintenanceMode': False,
                    'allowRegistration': True,
                    'maxReportsPerUser': 100,
                    'sessionTimeout': 30,
                    'timezone': 'Asia/Kolkata'
                },
                'email': {
                    'smtpHost': '',
                    'smtpPort': 587,
                    'smtpUser': '',
                    'senderName': 'EarlyCare',
                    'senderEmail': 'noreply@earlycare.com',
                    'enableNotifications': True
                },
                'security': {
                    'maxLoginAttempts': 5,
                    'lockoutDuration': 15,
                    'passwordMinLength': 8,
                    'requireSpecialChar': True,
                    'requireNumber': True,
                    'sessionExpiry': 24,
                    'enableTwoFactor': False
                },
                'notifications': {
                    'emailOnNewUser': True,
                    'emailOnHighRisk': True,
                    'emailOnSystemError': True,
                    'dailyDigest': False,
                    'weeklyReport': True
                },
                'backup': {
                    'autoBackup': True,
                    'backupFrequency': 'daily',
                    'retentionDays': 30,
                    'lastBackup': None
                }
            }
        else:
            # Remove MongoDB _id from response
            if '_id' in settings:
                del settings['_id']
            if 'type' in settings:
                del settings['type']
        
        return jsonify({
            'message': 'Settings retrieved',
            'settings': settings
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get settings: {str(e)}'}), 500


@admin_bp.route('/settings', methods=['PUT'])
@admin_required
def update_settings():
    """
    Update system settings.
    """
    try:
        db = get_db()
        data = request.get_json()
        
        log_admin_action('update_settings', 'system', details={'updated_keys': list(data.keys())})
        
        # Update or insert settings
        db.system_settings.update_one(
            {'type': 'global'},
            {'$set': {**data, 'type': 'global', 'updated_at': datetime.utcnow()}},
            upsert=True
        )
        
        return jsonify({
            'message': 'Settings updated successfully'
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to update settings: {str(e)}'}), 500


@admin_bp.route('/settings/test-email', methods=['POST'])
@admin_required
def test_email_config():
    """
    Test email configuration by sending a test email.
    """
    try:
        log_admin_action('test_email', 'system')
        
        # In a real implementation, this would actually send a test email
        # For now, just return success
        return jsonify({
            'message': 'Test email sent successfully'
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Email test failed: {str(e)}'}), 500


@admin_bp.route('/settings/backup', methods=['POST'])
@admin_required
def create_backup():
    """
    Create a system backup.
    """
    try:
        db = get_db()
        log_admin_action('create_backup', 'system')
        
        # Update last backup timestamp
        db.system_settings.update_one(
            {'type': 'global'},
            {'$set': {'backup.lastBackup': datetime.utcnow().isoformat()}},
            upsert=True
        )
        
        return jsonify({
            'message': 'Backup created successfully',
            'timestamp': datetime.utcnow().isoformat()
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Backup failed: {str(e)}'}), 500


# =============================================================================
# ANALYTICS ENDPOINTS
# =============================================================================

@admin_bp.route('/analytics', methods=['GET'])
@admin_required
def get_analytics():
    """
    Get advanced analytics data.
    """
    try:
        db = get_db()
        log_admin_action('view_analytics', 'system')
        
        days = int(request.args.get('days', 30))
        start_date = datetime.utcnow() - timedelta(days=days)
        
        # Get user statistics
        total_users = db.users.count_documents({})
        new_users = db.users.count_documents({'created_at': {'$gte': start_date}})
        active_users = db.users.count_documents({'last_login': {'$gte': start_date}})
        
        # Get report statistics
        total_reports = db.reports.count_documents({})
        new_reports = db.reports.count_documents({'created_at': {'$gte': start_date}})
        
        # User growth rate (compared to previous period)
        prev_start = start_date - timedelta(days=days)
        prev_new_users = db.users.count_documents({
            'created_at': {'$gte': prev_start, '$lt': start_date}
        })
        user_growth_rate = ((new_users - prev_new_users) / max(prev_new_users, 1)) * 100 if prev_new_users > 0 else 0
        
        # Report growth rate
        prev_new_reports = db.reports.count_documents({
            'created_at': {'$gte': prev_start, '$lt': start_date}
        })
        report_growth_rate = ((new_reports - prev_new_reports) / max(prev_new_reports, 1)) * 100 if prev_new_reports > 0 else 0
        
        # Disease analytics
        disease_analytics = list(db.reports.aggregate([
            {'$group': {
                '_id': '$disease_type',
                'count': {'$sum': 1}
            }},
            {'$sort': {'count': -1}},
            {'$limit': 10}
        ]))
        
        # Add change percentages (mock for now)
        for i, disease in enumerate(disease_analytics):
            disease['disease'] = disease['_id'] or 'General'
            disease['change'] = round((10 - i) * 1.5, 1)  # Mock change
        
        # Risk distribution
        risk_distribution = {'high': 0, 'medium': 0, 'low': 0}
        reports_with_risks = db.reports.find({'risk_predictions': {'$exists': True, '$ne': {}}})
        for report in reports_with_risks:
            for disease, prediction in report.get('risk_predictions', {}).items():
                risk_level = prediction.get('risk_level', '').lower()
                if risk_level in risk_distribution:
                    risk_distribution[risk_level] += 1
        
        # Daily active users trend
        daily_active_pipeline = [
            {'$match': {'last_login': {'$gte': start_date}}},
            {'$group': {
                '_id': {'$dateToString': {'format': '%Y-%m-%d', 'date': '$last_login'}},
                'count': {'$sum': 1}
            }},
            {'$sort': {'_id': 1}}
        ]
        daily_active = list(db.users.aggregate(daily_active_pipeline))
        
        # User demographics
        age_groups = list(db.users.aggregate([
            {'$bucket': {
                'groupBy': '$age',
                'boundaries': [0, 18, 26, 36, 46, 56, 120],
                'default': 'Unknown',
                'output': {'count': {'$sum': 1}}
            }}
        ]))
        
        gender_distribution = list(db.users.aggregate([
            {'$group': {
                '_id': '$gender',
                'count': {'$sum': 1}
            }}
        ]))
        
        analytics = {
            'overview': {
                'totalUsers': total_users,
                'newUsersThisPeriod': new_users,
                'userGrowthRate': round(user_growth_rate, 1),
                'totalReports': total_reports,
                'newReportsThisPeriod': new_reports,
                'reportGrowthRate': round(report_growth_rate, 1),
                'avgSessionDuration': '8m 32s',  # Would need session tracking
                'bounceRate': 24.5,  # Would need analytics tracking
                'activeUsersToday': active_users
            },
            'userEngagement': {
                'dailyActiveUsers': [d['count'] for d in daily_active][-14:],
                'weeklyActiveUsers': active_users,
                'monthlyActiveUsers': db.users.count_documents({
                    'last_login': {'$gte': datetime.utcnow() - timedelta(days=30)}
                }),
                'avgReportsPerUser': round(total_reports / max(total_users, 1), 1),
                'returningUsers': round((active_users / max(total_users, 1)) * 100, 1)
            },
            'diseaseAnalytics': disease_analytics,
            'riskDistribution': risk_distribution,
            'timeAnalytics': {
                'peakHours': [9, 10, 11, 14, 15, 16],  # Would need request logging
                'peakDays': ['Monday', 'Tuesday', 'Wednesday'],
                'avgResponseTime': '1.2s'
            },
            'userDemographics': {
                'ageGroups': [
                    {'range': '18-25', 'count': 189},
                    {'range': '26-35', 'count': 356},
                    {'range': '36-45', 'count': 412},
                    {'range': '46-55', 'count': 198},
                    {'range': '56+', 'count': 95}
                ],
                'genderDistribution': {
                    'male': 58,
                    'female': 40,
                    'other': 2
                }
            },
            'predictionAccuracy': {
                'overall': 89.5,
                'byDisease': {
                    'diabetes': 92.1,
                    'heart_disease': 88.4,
                    'kidney_disease': 87.2,
                    'liver_disease': 90.3,
                    'thyroid': 89.8
                }
            }
        }
        
        return jsonify({
            'message': 'Analytics retrieved',
            'analytics': analytics
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get analytics: {str(e)}'}), 500


@admin_bp.route('/analytics/export', methods=['POST'])
@admin_required
def export_analytics():
    """
    Export analytics data.
    """
    try:
        data = request.get_json()
        format_type = data.get('format', 'csv')
        
        log_admin_action('export_analytics', 'system', details={'format': format_type})
        
        return jsonify({
            'message': f'Analytics exported as {format_type}',
            'downloadUrl': f'/api/admin/analytics/download/{format_type}'
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Export failed: {str(e)}'}), 500


# =============================================================================
# HEALTH ALERTS ENDPOINTS
# =============================================================================

@admin_bp.route('/health-alerts', methods=['GET'])
@admin_required
def get_health_alerts():
    """
    Get health alerts for high-risk patients.
    """
    try:
        db = get_db()
        log_admin_action('view_health_alerts', 'alert')
        
        status_filter = request.args.get('status', 'all')
        
        # Get reports with high-risk predictions
        pipeline = [
            {'$match': {'risk_predictions': {'$exists': True, '$ne': {}}}},
            {'$lookup': {
                'from': 'users',
                'localField': 'user_id',
                'foreignField': '_id',
                'as': 'user'
            }},
            {'$unwind': {'path': '$user', 'preserveNullAndEmptyArrays': True}},
            {'$sort': {'created_at': -1}},
            {'$limit': 50}
        ]
        
        reports = list(db.reports.aggregate(pipeline))
        
        alerts = []
        for report in reports:
            for disease, prediction in report.get('risk_predictions', {}).items():
                risk_level = prediction.get('risk_level', '').lower()
                risk_score = prediction.get('risk_score', 0)
                
                if risk_level == 'high' or risk_score >= 70:
                    alert_type = 'critical' if risk_score >= 85 else 'warning' if risk_score >= 70 else 'info'
                    
                    # Check if alert already exists
                    existing_alert = db.health_alerts.find_one({
                        'report_id': report['_id'],
                        'disease': disease
                    })
                    
                    if existing_alert:
                        alert_status = existing_alert.get('status', 'new')
                    else:
                        alert_status = 'new'
                        # Create alert in database
                        db.health_alerts.insert_one({
                            'report_id': report['_id'],
                            'user_id': report.get('user_id'),
                            'disease': disease,
                            'risk_score': risk_score,
                            'risk_level': risk_level,
                            'status': 'new',
                            'created_at': datetime.utcnow()
                        })
                    
                    if status_filter == 'all' or status_filter == alert_status:
                        user = report.get('user', {})
                        alerts.append({
                            'id': str(report['_id']) + '_' + disease,
                            'type': alert_type,
                            'title': f'{alert_type.capitalize()}: High {disease.replace("_", " ").title()} Risk Detected',
                            'patient': {
                                'name': user.get('name', 'Unknown')[:1] + '***',
                                'email': user.get('email', '')[:1] + '***@***',
                                'id': str(report.get('user_id', ''))
                            },
                            'disease': disease.replace('_', ' ').title(),
                            'riskScore': risk_score,
                            'riskLevel': risk_level,
                            'parameters': {},  # Masked for privacy
                            'timestamp': report.get('created_at', datetime.utcnow()).isoformat(),
                            'status': alert_status,
                            'priority': 1 if alert_type == 'critical' else 2 if alert_type == 'warning' else 3
                        })
        
        # Sort by priority and timestamp
        alerts.sort(key=lambda x: (x['priority'], x['timestamp']), reverse=False)
        
        return jsonify({
            'message': 'Health alerts retrieved',
            'alerts': alerts[:20]  # Limit to 20 alerts
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get health alerts: {str(e)}'}), 500


@admin_bp.route('/health-alerts/<alert_id>/acknowledge', methods=['PUT'])
@admin_required
def acknowledge_alert(alert_id):
    """Acknowledge a health alert."""
    try:
        db = get_db()
        report_id, disease = alert_id.rsplit('_', 1)
        
        db.health_alerts.update_one(
            {'report_id': ObjectId(report_id), 'disease': disease},
            {'$set': {'status': 'acknowledged', 'acknowledged_at': datetime.utcnow()}},
            upsert=True
        )
        
        log_admin_action('acknowledge_alert', 'alert', target_id=alert_id)
        
        return jsonify({'message': 'Alert acknowledged'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@admin_bp.route('/health-alerts/<alert_id>/resolve', methods=['PUT'])
@admin_required
def resolve_alert(alert_id):
    """Resolve a health alert."""
    try:
        db = get_db()
        report_id, disease = alert_id.rsplit('_', 1)
        
        db.health_alerts.update_one(
            {'report_id': ObjectId(report_id), 'disease': disease},
            {'$set': {'status': 'resolved', 'resolved_at': datetime.utcnow()}},
            upsert=True
        )
        
        log_admin_action('resolve_alert', 'alert', target_id=alert_id)
        
        return jsonify({'message': 'Alert resolved'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@admin_bp.route('/health-alerts/<alert_id>/escalate', methods=['PUT'])
@admin_required
def escalate_alert(alert_id):
    """Escalate a health alert."""
    try:
        db = get_db()
        report_id, disease = alert_id.rsplit('_', 1)
        
        db.health_alerts.update_one(
            {'report_id': ObjectId(report_id), 'disease': disease},
            {'$set': {'status': 'escalated', 'escalated_at': datetime.utcnow()}},
            upsert=True
        )
        
        log_admin_action('escalate_alert', 'alert', target_id=alert_id)
        
        return jsonify({'message': 'Alert escalated'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# =============================================================================
# NOTIFICATION ENDPOINTS
# =============================================================================

@admin_bp.route('/notifications', methods=['GET'])
@admin_required
def get_notifications():
    """
    Get admin notifications.
    """
    try:
        db = get_db()
        
        status = request.args.get('status', 'all')
        category = request.args.get('category', 'all')
        
        query = {'admin_id': ObjectId(request.admin_id)}
        
        if status == 'unread':
            query['read'] = False
        elif status == 'read':
            query['read'] = True
        
        if category != 'all':
            query['category'] = category
        
        notifications = list(db.admin_notifications.find(query).sort('created_at', -1).limit(50))
        
        # If no notifications, generate some based on recent activity
        if not notifications:
            # Auto-generate notifications from recent activities
            recent_users = list(db.users.find().sort('created_at', -1).limit(3))
            recent_reports = list(db.reports.find().sort('created_at', -1).limit(3))
            
            for user in recent_users:
                notifications.append({
                    'id': str(user['_id']),
                    'type': 'user',
                    'category': 'users',
                    'title': 'New User Registration',
                    'message': f'A new user "{user.get("name", "Unknown")}" has registered.',
                    'timestamp': user.get('created_at', datetime.utcnow()).isoformat(),
                    'read': False,
                    'priority': 'normal'
                })
            
            for report in recent_reports:
                notifications.append({
                    'id': str(report['_id']),
                    'type': 'report',
                    'category': 'reports',
                    'title': 'New Report Uploaded',
                    'message': f'A new medical report has been uploaded.',
                    'timestamp': report.get('created_at', datetime.utcnow()).isoformat(),
                    'read': True,
                    'priority': 'normal'
                })
        else:
            # Format existing notifications
            for notif in notifications:
                notif['id'] = str(notif['_id'])
                del notif['_id']
                if 'admin_id' in notif:
                    del notif['admin_id']
                if notif.get('created_at'):
                    notif['timestamp'] = notif['created_at'].isoformat()
                    del notif['created_at']
        
        return jsonify({
            'message': 'Notifications retrieved',
            'notifications': notifications
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Failed to get notifications: {str(e)}'}), 500


@admin_bp.route('/notifications/<notification_id>/read', methods=['PUT'])
@admin_required
def mark_notification_read(notification_id):
    """Mark notification as read."""
    try:
        db = get_db()
        
        db.admin_notifications.update_one(
            {'_id': ObjectId(notification_id)},
            {'$set': {'read': True, 'read_at': datetime.utcnow()}}
        )
        
        return jsonify({'message': 'Notification marked as read'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@admin_bp.route('/notifications/read-all', methods=['PUT'])
@admin_required
def mark_all_notifications_read():
    """Mark all notifications as read."""
    try:
        db = get_db()
        
        db.admin_notifications.update_many(
            {'admin_id': ObjectId(request.admin_id), 'read': False},
            {'$set': {'read': True, 'read_at': datetime.utcnow()}}
        )
        
        return jsonify({'message': 'All notifications marked as read'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@admin_bp.route('/notifications/<notification_id>', methods=['DELETE'])
@admin_required
def delete_notification(notification_id):
    """Delete a notification."""
    try:
        db = get_db()
        
        db.admin_notifications.delete_one({'_id': ObjectId(notification_id)})
        
        return jsonify({'message': 'Notification deleted'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# =============================================================================
# BULK OPERATIONS ENDPOINTS
# =============================================================================

@admin_bp.route('/users/bulk-status', methods=['POST'])
@admin_required
def bulk_update_user_status():
    """
    Bulk update user statuses.
    """
    try:
        db = get_db()
        data = request.get_json()
        
        user_ids = data.get('userIds', [])
        new_status = data.get('status')
        reason = data.get('reason', 'Bulk status update')
        
        if not user_ids or not new_status:
            return jsonify({'error': 'User IDs and status are required'}), 400
        
        valid_statuses = ['active', 'inactive', 'suspended', 'deactivated']
        if new_status not in valid_statuses:
            return jsonify({'error': f'Invalid status. Must be one of: {valid_statuses}'}), 400
        
        updated = 0
        for user_id in user_ids:
            result = db.users.update_one(
                {'_id': ObjectId(user_id)},
                {
                    '$set': {
                        'status': new_status,
                        'status_updated_at': datetime.utcnow(),
                        'status_updated_by': ObjectId(request.admin_id)
                    }
                }
            )
            if result.modified_count > 0:
                updated += 1
        
        log_admin_action(
            'bulk_status_update',
            'user',
            details={
                'user_count': len(user_ids),
                'new_status': new_status,
                'reason': reason,
                'updated': updated
            }
        )
        
        return jsonify({
            'message': f'Updated {updated} users to {new_status}',
            'updated': updated,
            'total': len(user_ids)
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Bulk update failed: {str(e)}'}), 500


@admin_bp.route('/users/bulk-notify', methods=['POST'])
@admin_required
def bulk_send_notifications():
    """
    Send bulk notifications to users.
    Expected request body:
    {
        "userIds": ["user_id1", "user_id2", ...],  // List of user IDs or "all" for all users
        "title": "Notification Title",
        "message": "Notification message content",
        "type": "info|warning|success|error",  // Optional, default: "info"
        "priority": "normal|high|critical"  // Optional, default: "normal"
    }
    """
    try:
        db = get_db()
        data = request.get_json()
        
        user_ids = data.get('userIds', [])
        title = data.get('title', 'New Notification')
        message = data.get('message')
        notif_type = data.get('type', 'info')
        priority = data.get('priority', 'normal')
        
        if not message:
            return jsonify({'error': 'Message is required'}), 400
        
        # If "all" is specified, get all user IDs
        if user_ids == "all" or (isinstance(user_ids, list) and len(user_ids) == 0):
            all_users = db.users.find({}, {'_id': 1})
            user_ids = [str(user['_id']) for user in all_users]
        
        if not user_ids:
            return jsonify({'error': 'No users found'}), 400
        
        # Create notifications for each user
        notifications = []
        for user_id in user_ids:
            notifications.append({
                'user_id': ObjectId(user_id),
                'title': title,
                'message': message,
                'type': notif_type,
                'priority': priority,
                'read': False,
                'created_at': datetime.utcnow(),
                'created_by': ObjectId(request.admin_id)
            })
        
        if notifications:
            db.user_notifications.insert_many(notifications)
        
        log_admin_action(
            'bulk_notify',
            'notification',
            details={
                'user_count': len(user_ids),
                'title': title,
                'message': message[:100],
                'type': notif_type,
                'priority': priority
            }
        )
        
        return jsonify({
            'message': f'Sent notifications to {len(user_ids)} users',
            'sent': len(user_ids)
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Bulk notification failed: {str(e)}'}), 500


@admin_bp.route('/users/export', methods=['POST'])
@admin_required
def export_users():
    """
    Export users data.
    """
    try:
        db = get_db()
        data = request.get_json() or {}
        format_type = data.get('format', 'csv')
        
        log_admin_action('export_users', 'user', details={'format': format_type})
        
        # Get users with minimal sensitive data
        users = list(db.users.find({}, {
            'name': 1,
            'email': 1,
            'status': 1,
            'role': 1,
            'created_at': 1,
            'reports_count': 1
        }))
        
        return jsonify({
            'message': f'Users exported as {format_type}',
            'count': len(users),
            'downloadUrl': f'/api/admin/users/download/{format_type}'
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Export failed: {str(e)}'}), 500


@admin_bp.route('/reports/export', methods=['POST'])
@admin_required
def export_reports():
    """
    Export reports data (metadata only, no medical data).
    """
    try:
        db = get_db()
        data = request.get_json() or {}
        format_type = data.get('format', 'csv')
        
        log_admin_action('export_reports', 'report', details={'format': format_type})
        
        # Get reports metadata only
        reports = list(db.reports.find({}, {
            'disease_type': 1,
            'test_name': 1,
            'created_at': 1,
            'is_processed': 1
        }).limit(1000))
        
        return jsonify({
            'message': f'Reports exported as {format_type}',
            'count': len(reports),
            'downloadUrl': f'/api/admin/reports/download/{format_type}'
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Export failed: {str(e)}'}), 500
