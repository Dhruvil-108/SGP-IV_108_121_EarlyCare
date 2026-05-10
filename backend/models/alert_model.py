"""
Health Alert Model for MongoDB
"""
from datetime import datetime
from bson.objectid import ObjectId


class HealthAlert:
    """
    Health Alert Model
    ------------------
    Tracks high-risk health conditions for users (risk_score >= 70%).
    
    Alert Status:
    - 'active': New alert, requires action
    - 'acknowledged': Admin has reviewed the alert
    - 'resolved': Alert has been addressed
    """
    
    VALID_STATUSES = ['active', 'acknowledged', 'resolved']
    HIGH_RISK_THRESHOLD = 70  # Percentage
    
    @staticmethod
    def create_alert(db, user_id, disease, risk_score, parameters):
        """
        Create a new health alert for high-risk condition.
        
        Args:
            db: MongoDB database connection
            user_id: User's ObjectId (str)
            disease: Disease name (e.g., 'diabetes', 'heart_disease')
            risk_score: Risk score percentage (0-100)
            parameters: Medical parameters dict
        
        Returns:
            ObjectId: ID of the created alert
        """
        alert_data = {
            'user_id': str(user_id),
            'disease': disease,
            'risk_score': float(risk_score),
            'parameters': parameters if isinstance(parameters, dict) else {},
            'status': 'active',
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow(),
            'acknowledged_by': None,
            'acknowledged_at': None,
            'resolved_by': None,
            'resolved_at': None,
            'notes': None
        }
        
        result = db.health_alerts.insert_one(alert_data)
        return result.inserted_id
    
    @staticmethod
    def get_all_alerts(db, page=1, page_size=20, status=None):
        """
        Get all health alerts with pagination.
        
        Args:
            db: MongoDB database connection
            page: Page number (1-based)
            page_size: Number of alerts per page
            status: Filter by status ('active', 'acknowledged', 'resolved')
        
        Returns:
            dict: {'alerts': [...], 'total': int, 'pages': int}
        """
        query = {}
        # Allow status to be None, a single status string, or a list of statuses
        if status:
            if isinstance(status, (list, tuple)):
                statuses = [s.lower() for s in status if isinstance(s, str) and s.lower() in HealthAlert.VALID_STATUSES]
                if statuses:
                    query['status'] = {'$in': statuses}
            elif isinstance(status, str) and status.lower() in HealthAlert.VALID_STATUSES:
                query['status'] = status.lower()
        
        skip = (page - 1) * page_size
        alerts = list(db.health_alerts.find(query)
                     .sort('created_at', -1)
                     .skip(skip)
                     .limit(page_size))
        
        total = db.health_alerts.count_documents(query)
        pages = (total + page_size - 1) // page_size
        
        # Convert ObjectId to string for JSON serialization
        for alert in alerts:
            alert['_id'] = str(alert['_id'])
            # Normalize created_at for frontend: prefer ISO string if present
            if 'created_at_iso' in alert and isinstance(alert.get('created_at_iso'), str):
                alert['created_at'] = alert['created_at_iso']
            else:
                ca = alert.get('created_at')
                if isinstance(ca, datetime):
                    alert['created_at'] = ca.isoformat()
        
        return {
            'alerts': alerts,
            'total': total,
            'pages': pages,
            'page': page
        }
    
    @staticmethod
    def get_user_active_alerts(db, user_id):
        """Get all active alerts for a user."""
        alerts = list(db.health_alerts.find({
            'user_id': str(user_id),
            'status': 'active'
        }).sort('created_at', -1))
        
        for alert in alerts:
            alert['_id'] = str(alert['_id'])
        
        return alerts
    
    @staticmethod
    def get_alert_by_id(db, alert_id):
        """Get alert by ID."""
        alert = db.health_alerts.find_one({'_id': ObjectId(alert_id)})
        if alert:
            alert['_id'] = str(alert['_id'])
        return alert
    
    @staticmethod
    def update_alert_status(db, alert_id, new_status, admin_id=None, notes=None):
        """
        Update alert status.
        
        Args:
            db: MongoDB database connection
            alert_id: Alert ObjectId (str)
            new_status: New status ('active', 'acknowledged', 'resolved')
            admin_id: Admin user ID who made the change
            notes: Optional notes
        
        Returns:
            bool: Success status
        """
        if new_status not in HealthAlert.VALID_STATUSES:
            return False
        
        update_data = {
            'status': new_status,
            'updated_at': datetime.utcnow()
        }
        
        if new_status == 'acknowledged':
            update_data['acknowledged_by'] = admin_id
            update_data['acknowledged_at'] = datetime.utcnow()
        elif new_status == 'resolved':
            update_data['resolved_by'] = admin_id
            update_data['resolved_at'] = datetime.utcnow()
        
        if notes:
            update_data['notes'] = notes
        
        result = db.health_alerts.update_one(
            {'_id': ObjectId(alert_id)},
            {'$set': update_data}
        )
        
        return result.modified_count > 0
    
    @staticmethod
    def get_active_alerts_count(db):
        """Get count of active alerts."""
        return db.health_alerts.count_documents({'status': 'active'})
    
    @staticmethod
    def get_high_risk_users(db, disease=None):
        """
        Get users with active high-risk alerts.
        
        Args:
            db: MongoDB database connection
            disease: Filter by specific disease (optional)
        
        Returns:
            list: User IDs with active alerts
        """
        query = {'status': 'active'}
        if disease:
            query['disease'] = disease
        
        alerts = db.health_alerts.find(query)
        user_ids = list(set([alert['user_id'] for alert in alerts]))
        return user_ids
