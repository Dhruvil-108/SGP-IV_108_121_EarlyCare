"""
Analytics and Health Trends Routes
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from datetime import datetime, timedelta
from utils.auth_utils import token_required
from utils.validators import get_risk_level_from_score
from bson.objectid import ObjectId

analytics_bp = Blueprint('analytics', __name__)


def _extract_score_percent(prediction: dict) -> float:
    """Return normalized score in percent [0, 100] from mixed prediction schemas."""
    if not isinstance(prediction, dict):
        return 0.0

    raw = prediction.get('risk_score', prediction.get('score', prediction.get('score_percent', 0)))
    try:
        value = float(raw)
    except (ValueError, TypeError):
        value = 0.0

    if value <= 1.0:
        value *= 100.0
    return max(0.0, min(100.0, value))

def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare

@analytics_bp.route('/summary', methods=['GET'])
@token_required
def get_dashboard_summary():
    """Get dashboard summary for user"""
    try:
        db = get_db()
        
        from models.user_model import Report, User
        
        # Get user info
        user = User.get_user_by_id(db, request.user_id)
        
        # Get reports
        reports = Report.get_user_reports(db, request.user_id)
        
        # Calculate summary
        summary = {
            'total_reports': len(reports),
            'overall_risk_level': 'Low',  # Default
            'last_report_date': None,
            'diseases_analyzed': []
        }
        
        # Build latest available prediction per disease from this user's reports
        latest_predictions_by_disease = {}

        if reports:
            summary['last_report_date'] = reports[0]['upload_date']

            # Reports are already sorted by upload_date desc, so first seen disease is latest
            for report in reports:
                report_predictions = report.get('risk_predictions', {})
                if not isinstance(report_predictions, dict):
                    continue
                for disease, prediction in report_predictions.items():
                    if disease not in latest_predictions_by_disease:
                        latest_predictions_by_disease[disease] = prediction

            # Determine overall risk using score-based levels from latest per-disease predictions
            derived_levels = [
                get_risk_level_from_score(_extract_score_percent(prediction))
                for prediction in latest_predictions_by_disease.values()
            ]

            if 'Critical' in derived_levels:
                summary['overall_risk_level'] = 'Critical'
            elif 'High' in derived_levels:
                summary['overall_risk_level'] = 'High'
            elif 'Moderate' in derived_levels:
                summary['overall_risk_level'] = 'Moderate'
            else:
                summary['overall_risk_level'] = 'Low'

            ranked = sorted(
                latest_predictions_by_disease.items(),
                key=lambda item: _extract_score_percent(item[1]),
                reverse=True
            )
            summary['diseases_analyzed'] = [disease for disease, _ in ranked]
        
        # Prepare risk breakdown
        risks = {}
        for disease, prediction in latest_predictions_by_disease.items():
            score = _extract_score_percent(prediction)
            risk_level = get_risk_level_from_score(score)
            risks[disease] = {
                'level': risk_level,
                'risk_level': risk_level,
                'score': score,
                'risk_score': score
            }
        
        return jsonify({
            'message': 'Summary retrieved',
            'summary': summary,
            'risks': risks
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@analytics_bp.route('/trends', methods=['GET'])
@token_required
def get_health_trends():
    """Get health trends over time"""
    try:
        db = get_db()
        
        from models.user_model import Report
        
        # Get all user reports sorted by date
        reports = Report.get_user_reports(db, request.user_id)
        reports.reverse()  # Ascending order by date
        
        # Extract parameters over time
        trends = []
        
        for report in reports:
            if 'parameters' in report:
                trend_point = {
                    'date': report['upload_date'].isoformat() if hasattr(report['upload_date'], 'isoformat') else str(report['upload_date']),
                    'report_id': str(report['_id'])
                }
                
                # Add available parameters
                for param, value_dict in report['parameters'].items():
                    if isinstance(value_dict, dict):
                        trend_point[param] = value_dict.get('value', value_dict)
                    else:
                        trend_point[param] = value_dict
                
                trends.append(trend_point)
        
        return jsonify({
            'message': 'Trends retrieved',
            'trends': trends,
            'count': len(trends)
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@analytics_bp.route('/parameter/<parameter_name>', methods=['GET'])
@token_required
def get_parameter_trends(parameter_name):
    """Get trends for specific parameter"""
    try:
        db = get_db()
        
        from models.user_model import Report
        
        # Get all user reports
        reports = Report.get_user_reports(db, request.user_id)
        reports.reverse()  # Ascending order
        
        # Extract parameter trends
        trends = []
        
        for report in reports:
            if 'parameters' in report and parameter_name in report['parameters']:
                param_data = report['parameters'][parameter_name]
                
                value = param_data.get('value') if isinstance(param_data, dict) else param_data
                unit = param_data.get('unit', '') if isinstance(param_data, dict) else ''
                
                trends.append({
                    'date': report['upload_date'].isoformat() if hasattr(report['upload_date'], 'isoformat') else str(report['upload_date']),
                    'value': value,
                    'unit': unit,
                    'report_id': str(report['_id'])
                })
        
        return jsonify({
            'message': f'Trends for {parameter_name} retrieved',
            'parameter': parameter_name,
            'trends': trends,
            'count': len(trends)
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@analytics_bp.route('/compare/<report_id1>/<report_id2>', methods=['GET'])
@token_required
def compare_reports(report_id1, report_id2):
    """Compare two reports"""
    try:
        db = get_db()
        
        from models.user_model import Report
        
        # Get both reports
        report1 = Report.get_report_by_id(db, report_id1, request.user_id)
        report2 = Report.get_report_by_id(db, report_id2, request.user_id)
        
        if not report1 or not report2:
            return jsonify({'error': 'One or both reports not found'}), 404
        
        # Compare parameters
        comparison = {
            'report1': {
                'id': str(report1['_id']),
                'date': report1['upload_date'].isoformat() if hasattr(report1['upload_date'], 'isoformat') else str(report1['upload_date']),
                'parameters': report1.get('parameters', {})
            },
            'report2': {
                'id': str(report2['_id']),
                'date': report2['upload_date'].isoformat() if hasattr(report2['upload_date'], 'isoformat') else str(report2['upload_date']),
                'parameters': report2.get('parameters', {})
            },
            'changes': {}
        }
        
        # Calculate changes
        all_params = set(
            list(report1.get('parameters', {}).keys()) + 
            list(report2.get('parameters', {}).keys())
        )
        
        for param in all_params:
            val1 = report1.get('parameters', {}).get(param)
            val2 = report2.get('parameters', {}).get(param)
            
            if val1 and val2:
                v1 = val1.get('value') if isinstance(val1, dict) else val1
                v2 = val2.get('value') if isinstance(val2, dict) else val2
                
                if isinstance(v1, (int, float)) and isinstance(v2, (int, float)):
                    change = v2 - v1
                    percent_change = (change / v1 * 100) if v1 != 0 else 0
                    
                    status = 'improved' if change < 0 else 'worsened' if change > 0 else 'stable'
                    
                    comparison['changes'][param] = {
                        'change': round(change, 2),
                        'percent_change': round(percent_change, 2),
                        'status': status
                    }
        
        return jsonify({
            'message': 'Comparison retrieved',
            'comparison': comparison
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500
