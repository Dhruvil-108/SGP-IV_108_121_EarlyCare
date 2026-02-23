"""
Admin Model for MongoDB
=======================
This module contains MongoDB models for admin-related data including:
- Admin logs (audit trail)
- System metrics
- Prediction logs
- Extraction logs

These models support the admin dashboard functionality for monitoring
system usage, user activity, and ML model performance.
"""
from datetime import datetime
from bson.objectid import ObjectId


class AdminLog:
    """
    AdminLog Model
    --------------
    Stores audit trail of all admin actions for compliance and security.
    
    Actions include:
    - User management (activate, deactivate, suspend)
    - System configuration changes
    - Data access events
    """
    
    @staticmethod
    def create_log(db, admin_id, action, target_type, target_id=None, details=None, ip_address=None):
        """
        Create a new admin audit log entry.
        
        Args:
            db: MongoDB database connection
            admin_id: ID of the admin performing the action
            action: Type of action (e.g., 'user_deactivate', 'view_reports')
            target_type: Entity type affected (e.g., 'user', 'report', 'system')
            target_id: ID of the affected entity (optional)
            details: Additional details about the action (optional)
            ip_address: IP address of the admin (optional)
        
        Returns:
            ObjectId: ID of the created log entry
        """
        log_data = {
            'admin_id': ObjectId(admin_id),
            'action': action,
            'target_type': target_type,
            'target_id': ObjectId(target_id) if target_id else None,
            'details': details or {},
            'ip_address': ip_address,
            'timestamp': datetime.utcnow()
        }
        
        result = db.admin_logs.insert_one(log_data)
        return result.inserted_id
    
    @staticmethod
    def get_logs(db, limit=100, skip=0, admin_id=None, action=None, start_date=None, end_date=None):
        """
        Retrieve admin logs with optional filters.
        
        Args:
            db: MongoDB database connection
            limit: Maximum number of logs to return
            skip: Number of logs to skip (pagination)
            admin_id: Filter by specific admin (optional)
            action: Filter by action type (optional)
            start_date: Filter logs after this date (optional)
            end_date: Filter logs before this date (optional)
        
        Returns:
            list: List of admin log entries
        """
        query = {}
        
        if admin_id:
            query['admin_id'] = ObjectId(admin_id)
        if action:
            query['action'] = action
        if start_date or end_date:
            query['timestamp'] = {}
            if start_date:
                query['timestamp']['$gte'] = start_date
            if end_date:
                query['timestamp']['$lte'] = end_date
        
        logs = list(db.admin_logs.find(query)
                    .sort('timestamp', -1)
                    .skip(skip)
                    .limit(limit))
        
        # Convert ObjectIds to strings for JSON serialization
        for log in logs:
            log['_id'] = str(log['_id'])
            log['admin_id'] = str(log['admin_id'])
            if log.get('target_id'):
                log['target_id'] = str(log['target_id'])
        
        return logs
    
    @staticmethod
    def get_logs_count(db, admin_id=None, action=None):
        """Get total count of admin logs matching filters."""
        query = {}
        if admin_id:
            query['admin_id'] = ObjectId(admin_id)
        if action:
            query['action'] = action
        return db.admin_logs.count_documents(query)


class SystemMetrics:
    """
    SystemMetrics Model
    -------------------
    Stores aggregated system metrics for dashboard display.
    Metrics are computed and cached periodically for performance.
    """
    
    @staticmethod
    def update_metrics(db):
        """
        Compute and store current system metrics.
        
        This method aggregates data from various collections to provide
        a snapshot of system usage for the admin dashboard.
        
        Returns:
            dict: Updated metrics document
        """
        # Count total users
        total_users = db.users.count_documents({})
        active_users = db.users.count_documents({'status': {'$ne': 'deactivated'}})
        
        # Count reports
        total_reports = db.reports.count_documents({})
        processed_reports = db.reports.count_documents({'is_processed': True})
        
        # Count predictions (from reports with risk_predictions)
        total_predictions = db.reports.count_documents({
            'risk_predictions': {'$exists': True, '$ne': {}}
        })
        
        # Get disease frequency from risk predictions
        disease_pipeline = [
            {'$match': {'risk_predictions': {'$exists': True, '$ne': {}}}},
            {'$project': {'diseases': {'$objectToArray': '$risk_predictions'}}},
            {'$unwind': '$diseases'},
            {'$group': {'_id': '$diseases.k', 'count': {'$sum': 1}}},
            {'$sort': {'count': -1}},
            {'$limit': 10}
        ]
        
        try:
            disease_frequency = list(db.reports.aggregate(disease_pipeline))
        except Exception:
            disease_frequency = []
        
        # Get extraction stats
        extraction_success = db.extraction_logs.count_documents({'status': 'success'}) if 'extraction_logs' in db.list_collection_names() else 0
        extraction_failed = db.extraction_logs.count_documents({'status': 'failed'}) if 'extraction_logs' in db.list_collection_names() else 0
        
        # Get prediction error count
        prediction_errors = db.prediction_logs.count_documents({'status': 'error'}) if 'prediction_logs' in db.list_collection_names() else 0
        
        # Get recent user registrations (last 7 days)
        from datetime import timedelta
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        recent_registrations = db.users.count_documents({
            'created_at': {'$gte': seven_days_ago}
        })
        
        # Get recent uploads (last 7 days)
        recent_uploads = db.reports.count_documents({
            'created_at': {'$gte': seven_days_ago}
        })
        
        metrics = {
            'total_users': total_users,
            'active_users': active_users,
            'total_reports': total_reports,
            'processed_reports': processed_reports,
            'total_predictions': total_predictions,
            'disease_frequency': disease_frequency,
            'extraction_success': extraction_success,
            'extraction_failed': extraction_failed,
            'extraction_success_rate': round(extraction_success / max(extraction_success + extraction_failed, 1) * 100, 2),
            'prediction_errors': prediction_errors,
            'recent_registrations': recent_registrations,
            'recent_uploads': recent_uploads,
            'updated_at': datetime.utcnow()
        }
        
        # Upsert metrics document
        db.system_metrics.update_one(
            {'type': 'dashboard_metrics'},
            {'$set': metrics},
            upsert=True
        )
        
        return metrics
    
    @staticmethod
    def get_metrics(db):
        """
        Retrieve current system metrics.
        If metrics are stale (>5 minutes old), refresh them.
        
        Returns:
            dict: Current system metrics
        """
        metrics = db.system_metrics.find_one({'type': 'dashboard_metrics'})
        
        if not metrics:
            return SystemMetrics.update_metrics(db)
        
        # Check if metrics are stale (older than 5 minutes)
        from datetime import timedelta
        if datetime.utcnow() - metrics.get('updated_at', datetime.min) > timedelta(minutes=5):
            return SystemMetrics.update_metrics(db)
        
        if '_id' in metrics:
            metrics['_id'] = str(metrics['_id'])
        
        return metrics


class PredictionLog:
    """
    PredictionLog Model
    -------------------
    Logs individual prediction operations for monitoring and debugging.
    Tracks success, errors, and performance metrics.
    """
    
    @staticmethod
    def create_log(db, user_id, report_id, status, diseases_predicted=None, 
                   error_message=None, processing_time=None):
        """
        Create a prediction log entry.
        
        Args:
            db: MongoDB database connection
            user_id: ID of the user who requested prediction
            report_id: ID of the report being analyzed
            status: 'success' or 'error'
            diseases_predicted: List of diseases analyzed
            error_message: Error details if status is 'error'
            processing_time: Time taken for prediction (ms)
        
        Returns:
            ObjectId: ID of the created log entry
        """
        log_data = {
            'user_id': ObjectId(user_id),
            'report_id': ObjectId(report_id) if report_id else None,
            'status': status,
            'diseases_predicted': diseases_predicted or [],
            'error_message': error_message,
            'processing_time_ms': processing_time,
            'timestamp': datetime.utcnow()
        }
        
        result = db.prediction_logs.insert_one(log_data)
        return result.inserted_id
    
    @staticmethod
    def get_recent_logs(db, limit=50, status=None):
        """
        Get recent prediction logs.
        
        Args:
            db: MongoDB database connection
            limit: Maximum number of logs to return
            status: Filter by status ('success' or 'error')
        
        Returns:
            list: List of prediction log entries
        """
        query = {}
        if status:
            query['status'] = status
        
        logs = list(db.prediction_logs.find(query)
                    .sort('timestamp', -1)
                    .limit(limit))
        
        for log in logs:
            log['_id'] = str(log['_id'])
            log['user_id'] = str(log['user_id'])
            if log.get('report_id'):
                log['report_id'] = str(log['report_id'])
        
        return logs
    
    @staticmethod
    def get_error_summary(db, days=7):
        """
        Get summary of prediction errors over the specified period.
        
        Returns:
            dict: Error statistics
        """
        from datetime import timedelta
        start_date = datetime.utcnow() - timedelta(days=days)
        
        pipeline = [
            {'$match': {
                'status': 'error',
                'timestamp': {'$gte': start_date}
            }},
            {'$group': {
                '_id': '$error_message',
                'count': {'$sum': 1},
                'last_occurrence': {'$max': '$timestamp'}
            }},
            {'$sort': {'count': -1}},
            {'$limit': 10}
        ]
        
        return list(db.prediction_logs.aggregate(pipeline))


class ExtractionLog:
    """
    ExtractionLog Model
    -------------------
    Logs NLP extraction operations for monitoring extraction quality.
    """
    
    @staticmethod
    def create_log(db, user_id, report_id, status, parameters_extracted=0,
                   error_message=None, processing_time=None):
        """
        Create an extraction log entry.
        
        Args:
            db: MongoDB database connection
            user_id: ID of the user
            report_id: ID of the report
            status: 'success' or 'failed'
            parameters_extracted: Number of parameters successfully extracted
            error_message: Error details if failed
            processing_time: Time taken for extraction (ms)
        
        Returns:
            ObjectId: ID of the created log entry
        """
        log_data = {
            'user_id': ObjectId(user_id),
            'report_id': ObjectId(report_id) if report_id else None,
            'status': status,
            'parameters_extracted': parameters_extracted,
            'error_message': error_message,
            'processing_time_ms': processing_time,
            'timestamp': datetime.utcnow()
        }
        
        result = db.extraction_logs.insert_one(log_data)
        return result.inserted_id
    
    @staticmethod
    def get_recent_logs(db, limit=50, status=None):
        """Get recent extraction logs."""
        query = {}
        if status:
            query['status'] = status
        
        logs = list(db.extraction_logs.find(query)
                    .sort('timestamp', -1)
                    .limit(limit))
        
        for log in logs:
            log['_id'] = str(log['_id'])
            log['user_id'] = str(log['user_id'])
            if log.get('report_id'):
                log['report_id'] = str(log['report_id'])
        
        return logs
    
    @staticmethod
    def get_success_rate(db, days=7):
        """
        Calculate extraction success rate over the specified period.
        
        Returns:
            dict: Success rate statistics
        """
        from datetime import timedelta
        start_date = datetime.utcnow() - timedelta(days=days)
        
        total = db.extraction_logs.count_documents({
            'timestamp': {'$gte': start_date}
        })
        
        success = db.extraction_logs.count_documents({
            'status': 'success',
            'timestamp': {'$gte': start_date}
        })
        
        return {
            'total': total,
            'success': success,
            'failed': total - success,
            'success_rate': round(success / max(total, 1) * 100, 2)
        }


class ActivityLog:
    """
    ActivityLog Model
    -----------------
    Stores user activity for the admin activity feed.
    Tracks uploads, logins, predictions, and other user actions.
    """
    
    @staticmethod
    def create_log(db, user_id, activity_type, details=None):
        """
        Create an activity log entry.
        
        Args:
            db: MongoDB database connection
            user_id: ID of the user performing the activity
            activity_type: Type of activity ('upload', 'login', 'prediction', etc.)
            details: Additional details (optional)
        
        Returns:
            ObjectId: ID of the created log entry
        """
        log_data = {
            'user_id': ObjectId(user_id),
            'activity_type': activity_type,
            'details': details or {},
            'timestamp': datetime.utcnow()
        }
        
        result = db.activity_logs.insert_one(log_data)
        return result.inserted_id
    
    @staticmethod
    def get_recent_activities(db, limit=50, activity_type=None):
        """
        Get recent activity logs.
        
        Args:
            db: MongoDB database connection
            limit: Maximum number of activities to return
            activity_type: Filter by activity type (optional)
        
        Returns:
            list: List of activity log entries with user info
        """
        pipeline = [
            {'$sort': {'timestamp': -1}},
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
                'activity_type': 1,
                'details': 1,
                'timestamp': 1,
                'user_name': '$user.name',
                'user_email': '$user.email'
            }}
        ]
        
        if activity_type:
            pipeline.insert(0, {'$match': {'activity_type': activity_type}})
        
        return list(db.activity_logs.aggregate(pipeline))
