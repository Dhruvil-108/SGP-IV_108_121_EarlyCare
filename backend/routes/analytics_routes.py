"""
Analytics and Health Trends Routes
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from datetime import datetime, timedelta
from utils.auth_utils import token_required
from bson.objectid import ObjectId

analytics_bp = Blueprint('analytics', __name__)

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
            'last_report_date': None
        }
        
        # Get latest report info
        if reports:
            latest_report = reports[0]
            summary['last_report_date'] = latest_report['upload_date']
            
            # Calculate overall risk
            if 'risk_predictions' in latest_report:
                risks = latest_report['risk_predictions']
                high_count = sum(1 for r in risks.values() if r.get('level') == 'High')
                medium_count = sum(1 for r in risks.values() if r.get('level') == 'Medium')
                
                if high_count > 0:
                    summary['overall_risk_level'] = 'High'
                elif medium_count > 0:
                    summary['overall_risk_level'] = 'Medium'
                else:
                    summary['overall_risk_level'] = 'Low'
        
        # Prepare risk breakdown
        risks = {}
        if reports and 'risk_predictions' in reports[-1]:  # Latest report
            latest_predictions = reports[-1]['risk_predictions']
            for disease, prediction in latest_predictions.items():
                risks[disease] = {
                    'level': prediction.get('level', 'Unknown'),
                    'score': prediction.get('score', 0)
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
