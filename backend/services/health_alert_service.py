"""
Health Alert Service
"""
from datetime import datetime
from models.alert_model import HealthAlert


class HealthAlertService:
    """Service for managing health alerts."""
    
    def __init__(self, db):
        self.db = db
    
    def create_alert_if_high_risk(self, user_id, disease, risk_score, parameters):
        """
        Create an alert if risk score exceeds threshold.
        
        Args:
            user_id: User's ObjectId
            disease: Disease name
            risk_score: Risk score percentage (0-100)
            parameters: Medical parameters
        
        Returns:
            ObjectId or None: Alert ID if created, None if not high-risk
        """
        # Normalize score: accept decimal (0.7) or percent (70)
        try:
            score = float(risk_score)
        except (TypeError, ValueError):
            score = 0.0

        if score <= 1.0:
            score = score * 100.0

        score = max(0.0, min(100.0, score))

        # Debug log
        print("Risk score normalized for alert check:", disease, score)

        # Only create alert if meets threshold (70% as per requirements)
        if score < HealthAlert.HIGH_RISK_THRESHOLD:
            return None

        # Prevent duplicate active alerts for same user+disease
        try:
            from bson.objectid import ObjectId
            user_id_str = str(user_id)
        except Exception:
            user_id_str = str(user_id)

        exists = self.db.health_alerts.find_one({
            'user_id': user_id_str,
            'disease': disease,
            'status': 'active'
        })

        if exists:
            print(f"Active alert already exists for user {user_id_str}, disease {disease}")
            return None

        # Fetch user name if available
        user_name = None
        try:
            from bson.objectid import ObjectId
            user_doc = self.db.users.find_one({'_id': ObjectId(user_id)})
            if user_doc:
                user_name = user_doc.get('name') or user_doc.get('full_name') or None
        except Exception:
            # If user_id is not an ObjectId or lookup fails, try string match
            user_doc = self.db.users.find_one({'_id': user_id_str})
            if user_doc:
                user_name = user_doc.get('name') or user_doc.get('full_name') or None

        severity = 'Critical' if score >= 80.0 else 'Moderate'

        now_dt = datetime.utcnow()
        alert = {
            'user_id': user_id_str,
            'user_name': user_name,
            'disease': disease,
            'risk_score': float(score),
            'severity': severity,
            'status': 'active',
            'parameters': parameters if isinstance(parameters, dict) else {},
            'created_at': now_dt,
            'created_at_iso': now_dt.isoformat(),
            'updated_at': now_dt
        }

        print("Creating Alert for:", disease, score)

        result = self.db.health_alerts.insert_one(alert)
        return result.inserted_id
    
    def get_all_alerts_paginated(self, page=1, page_size=20, status=None):
        """Get paginated alerts for admin dashboard."""
        return HealthAlert.get_all_alerts(self.db, page, page_size, status)
    
    def get_user_alerts(self, user_id):
        """Get all active alerts for a user."""
        return HealthAlert.get_user_active_alerts(self.db, user_id)
    
    def acknowledge_alert(self, alert_id, admin_id):
        """Acknowledge an alert."""
        return HealthAlert.update_alert_status(
            self.db,
            alert_id,
            'acknowledged',
            admin_id=admin_id,
            notes=f"Acknowledged by admin {admin_id}"
        )
    
    def resolve_alert(self, alert_id, admin_id, notes=None):
        """Resolve an alert."""
        return HealthAlert.update_alert_status(
            self.db,
            alert_id,
            'resolved',
            admin_id=admin_id,
            notes=notes
        )
    
    def get_dashboard_stats(self):
        """Get health alerts dashboard statistics."""
        active_count = HealthAlert.get_active_alerts_count(self.db)
        
        all_alerts = list(self.db.health_alerts.find().sort('created_at', -1).limit(100))
        
        # Count by status
        statuses = {}
        for alert in all_alerts:
            status = alert['status']
            statuses[status] = statuses.get(status, 0) + 1
        
        # Count by disease
        diseases = {}
        for alert in all_alerts:
            disease = alert['disease']
            diseases[disease] = diseases.get(disease, 0) + 1
        
        # High-risk count (70-80 and 80+)
        moderate_high = sum(1 for a in all_alerts if 70 <= a['risk_score'] < 80)
        critical = sum(1 for a in all_alerts if a['risk_score'] >= 80)
        
        return {
            'active_alerts': active_count,
            'status_breakdown': statuses,
            'disease_breakdown': diseases,
            'moderate_high': moderate_high,
            'critical': critical
        }
    
    def get_alert_by_id(self, alert_id):
        """Get specific alert details."""
        return HealthAlert.get_alert_by_id(self.db, alert_id)
