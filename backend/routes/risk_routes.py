"""
Risk Prediction and Analysis Routes (Optimized with Global Caching)
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from utils.auth_utils import token_required
from utils.validators import get_risk_level_from_score
from services.risk_predictor_optimized import RiskPredictorOptimized
from services.preventive_engine import PreventiveEngine
from services.health_alert_service import HealthAlertService

risk_bp = Blueprint('risk', __name__)

# Initialize predictor once (uses cached global models)
_predictor_instance = None


def _normalize_risk_predictions(predictions: dict) -> dict:
    """Normalize prediction payload to shared score/level/factors schema."""
    normalized = {}
    if not isinstance(predictions, dict):
        return normalized

    for disease, data in predictions.items():
        if not isinstance(data, dict):
            continue

        raw_score = data.get('score', data.get('risk_score', data.get('score_percent', 0)))
        try:
            score = float(raw_score)
        except (TypeError, ValueError):
            score = 0.0
        if score <= 1.0:
            score *= 100.0
        score = max(0.0, min(100.0, score))

        level = data.get('level', data.get('risk_level'))
        if isinstance(level, str) and level.lower() == 'medium':
            level = 'Moderate'
        
        # Ensure level is valid - if missing or invalid, calculate from score
        if not level or level == 'Unknown':
            level = get_risk_level_from_score(score)
        
        factors = data.get('factors', data.get('extracted_values', {}))
        risk_factors = data.get('risk_factors', [])

        normalized[disease] = {
            'score': score,
            'level': level,
            'factors': factors if isinstance(factors, dict) else {},
            'risk_score': score,
            'risk_level': level,
            'extracted_values': factors if isinstance(factors, dict) else {},
            'risk_factors': risk_factors if isinstance(risk_factors, list) else []
        }

    return normalized

def get_predictor():
    """Get global predictor instance with cached models."""
    global _predictor_instance
    if _predictor_instance is None:
        _predictor_instance = RiskPredictorOptimized(use_global_models=True)
    return _predictor_instance

def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare

@risk_bp.route('/predict', methods=['POST'])
@token_required
def predict_risk():
    """Predict disease risk from parameters (optimized - uses cached models)"""
    try:
        data = request.get_json()
        
        if not data.get('parameters'):
            return jsonify({'error': 'Medical parameters required'}), 400
        
        # Optional: predict specific disease only (if 'disease' parameter provided)
        disease_type = data.get('disease', None)
        
        # Use cached predictor (no model reloading!)
        predictor = get_predictor()
        risk_predictions = predictor.predict_all_risks(data['parameters'], disease_type=disease_type)
        risk_predictions = _normalize_risk_predictions(risk_predictions)
        # Debug: show normalized risk predictions
        print("Risk Predictions:", risk_predictions)
        
        # Create health alerts for high-risk diseases
        db = get_db()
        alert_service = HealthAlertService(db)
        alerts_created = []
        
        for disease, prediction in risk_predictions.items():
            risk_score = prediction.get('score', 0)
            alert_id = alert_service.create_alert_if_high_risk(
                request.user_id,
                disease,
                risk_score,
                data['parameters']
            )
            if alert_id:
                alerts_created.append({
                    'disease': disease,
                    'risk_score': risk_score,
                    'alert_id': str(alert_id)
                })
        
        # Get preventive suggestions
        engine = PreventiveEngine()
        suggestions = engine.get_all_suggestions(risk_predictions, data['parameters'])
        
        response = {
            'message': 'Risk prediction completed',
            'risk_predictions': risk_predictions,
            'suggestions': suggestions
        }
        
        # Include alerts info if any were created
        if alerts_created:
            response['alerts_created'] = alerts_created
            response['alert_count'] = len(alerts_created)
        
        return jsonify(response), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@risk_bp.route('/predict-batch', methods=['POST'])
@token_required
def predict_batch_risk():
    """Predict risks for multiple patients (highly optimized)"""
    try:
        data = request.get_json()
        
        if not data.get('patients'):
            return jsonify({'error': 'Patient list required'}), 400
        
        predictor = get_predictor()
        results = predictor.predict_batch(data['patients'])

        for item in results:
            if isinstance(item, dict) and 'predictions' in item:
                item['predictions'] = _normalize_risk_predictions(item.get('predictions', {}))
        
        return jsonify({
            'message': f'Batch prediction completed for {len(results)} patients',
            'results': results
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500
        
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
