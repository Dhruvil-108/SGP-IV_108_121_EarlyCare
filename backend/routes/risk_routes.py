"""
Risk Prediction and Analysis Routes
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from utils.auth_utils import token_required
from services.risk_predictor import RiskPredictor
from services.preventive_engine import PreventiveEngine

risk_bp = Blueprint('risk', __name__)

def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare

@risk_bp.route('/predict', methods=['POST'])
@token_required
def predict_risk():
    """Predict disease risk from parameters"""
    try:
        data = request.get_json()
        
        if not data.get('parameters'):
            return jsonify({'error': 'Medical parameters required'}), 400
        
        # Predict risks
        predictor = RiskPredictor()
        risk_predictions = predictor.predict_all_risks(data['parameters'])
        
        # Get preventive suggestions
        engine = PreventiveEngine()
        suggestions = engine.get_all_suggestions(risk_predictions, data['parameters'])
        
        return jsonify({
            'message': 'Risk prediction completed',
            'risk_predictions': risk_predictions,
            'suggestions': suggestions
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@risk_bp.route('/history', methods=['GET'])
@token_required
def get_risk_history():
    """Get risk history for user"""
    try:
        db = get_db()
        
        # Get all user reports
        from models.user_model import Report
        reports = Report.get_user_reports(db, request.user_id)
        
        # Extract risk history
        risk_history = []
        for report in reports:
            if 'risk_predictions' in report:
                risk_history.append({
                    'report_id': str(report['_id']),
                    'date': report['upload_date'],
                    'risks': report['risk_predictions']
                })
        
        return jsonify({
            'message': 'Risk history retrieved',
            'history': risk_history,
            'count': len(risk_history)
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@risk_bp.route('/suggestions/<report_id>', methods=['GET'])
@token_required
def get_suggestions(report_id):
    """Get preventive suggestions for a report"""
    try:
        db = get_db()
        
        from models.user_model import Report
        from bson.objectid import ObjectId
        
        report = Report.get_report_by_id(db, report_id, request.user_id)
        
        if not report:
            return jsonify({'error': 'Report not found'}), 404
        
        # Get suggestions based on risk predictions
        engine = PreventiveEngine()
        risk_predictions = report.get('risk_predictions', {})
        parameters = report.get('extracted_data', {}).get('parameters', {})
        
        suggestions = engine.get_all_suggestions(risk_predictions, parameters)
        lifestyle = engine.get_lifestyle_recommendations()
        
        return jsonify({
            'message': 'Suggestions retrieved',
            'disease_suggestions': suggestions,
            'lifestyle_recommendations': lifestyle
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@risk_bp.route('/lifestyle', methods=['GET'])
@token_required
def get_lifestyle_recommendations():
    """Get general lifestyle recommendations"""
    try:
        engine = PreventiveEngine()
        recommendations = engine.get_lifestyle_recommendations()
        
        return jsonify({
            'message': 'Lifestyle recommendations retrieved',
            'recommendations': recommendations
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500
