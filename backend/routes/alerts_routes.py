"""
Health Alerts Routes for Admin
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from utils.admin_utils import admin_required
from services.health_alert_service import HealthAlertService
from models.alert_model import HealthAlert

alerts_bp = Blueprint('alerts', __name__)


def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare


@alerts_bp.route('/health-alerts', methods=['GET'])
@admin_required
def get_health_alerts():
    """
    Get all health alerts with pagination and filtering.
    
    Query Parameters:
    - page: Page number (default: 1)
    - page_size: Items per page (default: 20)
    - status: Filter by status ('active', 'acknowledged', 'resolved')
    """
    try:
        db = get_db()
        alert_service = HealthAlertService(db)
        
        page = request.args.get('page', 1, type=int)
        page_size = request.args.get('page_size', 20, type=int)
        status = request.args.get('status', None, type=str)

        # Default to show Active and Acknowledged alerts in admin panel
        if not status:
            status_filter = ['active', 'acknowledged']
        else:
            status_filter = status
        
        # Validate page_size
        page_size = min(page_size, 100)
        
        result = alert_service.get_all_alerts_paginated(page, page_size, status_filter)
        
        return jsonify({
            'message': 'Health alerts retrieved',
            'alerts': result['alerts'],
            'total': result['total'],
            'pages': result['pages'],
            'page': result['page'],
            'page_size': page_size
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@alerts_bp.route('/health-alerts/<alert_id>', methods=['GET'])
@admin_required
def get_alert_details(alert_id):
    """Get detailed information about a specific alert."""
    try:
        db = get_db()
        alert_service = HealthAlertService(db)
        
        alert = alert_service.get_alert_by_id(alert_id)
        
        if not alert:
            return jsonify({'error': 'Alert not found'}), 404
        
        # Fetch user information
        from bson.objectid import ObjectId
        user = db.users.find_one({'_id': ObjectId(alert['user_id'])})
        
        user_info = {
            'user_id': alert['user_id'],
            'name': user.get('name', 'Unknown') if user else 'Unknown',
            'email': user.get('email', 'N/A') if user else 'N/A',
            'age': user.get('age') if user else None,
            'gender': user.get('gender') if user else None
        }
        
        return jsonify({
            'message': 'Alert details retrieved',
            'alert': alert,
            'user': user_info
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@alerts_bp.route('/health-alerts/<alert_id>/acknowledge', methods=['PATCH'])
@admin_required
def acknowledge_alert(alert_id):
    """Acknowledge an alert."""
    try:
        db = get_db()
        alert_service = HealthAlertService(db)
        
        success = alert_service.acknowledge_alert(alert_id, request.user_id)
        
        if not success:
            return jsonify({'error': 'Failed to acknowledge alert'}), 400
        
        alert = alert_service.get_alert_by_id(alert_id)
        
        return jsonify({
            'message': 'Alert acknowledged successfully',
            'alert': alert
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@alerts_bp.route('/health-alerts/<alert_id>/resolve', methods=['PATCH'])
@admin_required
def resolve_alert(alert_id):
    """Resolve an alert."""
    try:
        data = request.get_json() or {}
        notes = data.get('notes', None)
        
        db = get_db()
        alert_service = HealthAlertService(db)
        
        success = alert_service.resolve_alert(alert_id, request.user_id, notes)
        
        if not success:
            return jsonify({'error': 'Failed to resolve alert'}), 400
        
        alert = alert_service.get_alert_by_id(alert_id)
        
        return jsonify({
            'message': 'Alert resolved successfully',
            'alert': alert
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@alerts_bp.route('/health-alerts/dashboard/stats', methods=['GET'])
@admin_required
def get_alerts_dashboard_stats():
    """Get dashboard statistics for health alerts."""
    try:
        db = get_db()
        alert_service = HealthAlertService(db)
        
        stats = alert_service.get_dashboard_stats()
        
        return jsonify({
            'message': 'Dashboard statistics retrieved',
            'stats': stats
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@alerts_bp.route('/health-alerts/user/<user_id>', methods=['GET'])
@admin_required
def get_user_alerts(user_id):
    """Get all active alerts for a specific user."""
    try:
        db = get_db()
        alert_service = HealthAlertService(db)
        
        alerts = alert_service.get_user_alerts(user_id)
        
        return jsonify({
            'message': 'User alerts retrieved',
            'alerts': alerts,
            'count': len(alerts)
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500
