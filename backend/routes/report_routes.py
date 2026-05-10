"""
Report Upload and Management Routes
"""
from flask import Blueprint, request, jsonify, current_app
from pymongo import MongoClient
from werkzeug.utils import secure_filename
import os
import re
from difflib import SequenceMatcher
from bson.objectid import ObjectId
from datetime import datetime

from models.user_model import Report
from services.pdf_extractor import PDFExtractor
from services.nlp_processor import NLPProcessor
from services.risk_predictor_optimized import RiskPredictorOptimized
from utils.auth_utils import token_required
from utils.validators import validate_medical_report, get_risk_level_from_score

report_bp = Blueprint('reports', __name__)

# Initialize predictor once (uses cached global models)
_report_predictor_instance = None

def get_report_predictor():
    """Get global predictor instance with cached models."""
    global _report_predictor_instance
    if _report_predictor_instance is None:
        _report_predictor_instance = RiskPredictorOptimized(use_global_models=True)
    return _report_predictor_instance


def normalize_name(name):
    """Normalize a name to lower-case alpha tokens with spaces only."""
    if not isinstance(name, str):
        return ""
    return re.sub(r"\s+", " ", re.sub(r"[^a-zA-Z\s]", "", name).lower()).strip()


def extract_patient_name(text):
    """Extract patient name from medical report text using multiple label patterns."""
    if not isinstance(text, str) or not text.strip():
        return None

    cleaned = re.sub(r"\s+", " ", text).strip()

    patterns = [
        r"Patient Name[:-]?\s*([A-Za-z ]{3,50})",
        r"Name[:-]?\s*([A-Za-z ]{3,50})",
        r"Pt Name[:-]?\s*([A-Za-z ]{3,50})",
    ]

    blacklist = {"name", "patient", "mr", "mrs", "ms", "dr", "miss", "master", "mrs.", "mr.", "ms.", "dr."}

    for pattern in patterns:
        match = re.search(pattern, cleaned, flags=re.IGNORECASE)
        if match and match.group(1):
            candidate = re.sub(r"\s+", " ", match.group(1)).strip()
            candidate = re.sub(r"\b(?:mr|mrs|ms|dr|miss|master)\.?\b", "", candidate, flags=re.IGNORECASE)
            candidate = re.sub(r"\s+", " ", candidate).strip()
            tokens = [token for token in re.findall(r"[A-Za-z]+", candidate) if token.lower() not in blacklist]
            if len(tokens) >= 2:
                return " ".join(tokens[:4]).strip()

    lines = cleaned.split("\n")
    for line in lines[:20]:
        if re.search(r"\b(name|patient)\b", line, flags=re.IGNORECASE):
            candidate = line.split(":", 1)[1] if ":" in line else line.split("-", 1)[-1]
            tokens = [token for token in re.findall(r"[A-Za-z]+", candidate) if token.lower() not in blacklist]
            if len(tokens) >= 2:
                return " ".join(tokens[:4]).strip()

    possible_names = re.findall(r"\b[A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b", text)
    if possible_names:
        candidate = re.sub(r"\s+", " ", possible_names[0]).strip()
        return candidate if len(candidate.split()) >= 2 else None

    return None


def is_name_matching(user_name, report_name):
    """Check whether the user's name matches the report name with flexible token overlap."""
    user_normalized = normalize_name(user_name)
    report_normalized = normalize_name(report_name)

    if not user_normalized or not report_normalized:
        return False

    user_parts = [part for part in user_normalized.split(" ") if part]
    report_parts = [part for part in report_normalized.split(" ") if part]

    if not user_parts or not report_parts:
        return False

    match_count = 0
    for part in user_parts:
        if part in report_parts:
            match_count += 1

    if match_count >= 2:
        return True

    # Light fuzzy fallback for OCR noise on short names.
    if len(user_parts) >= 2 and len(report_parts) >= 2:
        first_score = SequenceMatcher(None, user_parts[0], report_parts[0]).ratio()
        last_score = SequenceMatcher(None, user_parts[-1], report_parts[-1]).ratio()
        return first_score >= 0.85 and last_score >= 0.85

    return False


def _validate_report_owner_name(user_name, report_text):
    """Validate that the report name matches the logged-in user's name."""
    report_name = extract_patient_name(report_text)
    print("User Name:", user_name)
    print("Extracted Name:", report_name)

    if not report_name:
        print("Match Result:", False)
        return "ANONYMOUS"

    is_valid = is_name_matching(user_name, report_name)
    print("Match Result:", is_valid)

    if is_valid:
        return "MATCH"

    return "MISMATCH"


# =============================================================================
# Helper Functions for Feature Mapping
# =============================================================================

def _map_feature_to_legacy(feature_name: str) -> str:
    """
    Map new feature names to legacy parameter names for backward compatibility.
    
    Args:
        feature_name: New feature name (e.g., 'fasting_glucose')
        
    Returns:
        Legacy parameter name (e.g., 'glucose')
    """
    mapping = {
        # Diabetes features
        'fasting_glucose': 'glucose',
        'random_glucose': 'glucose',
        'postprandial_glucose': 'postprandial_glucose',
        'hba1c': 'hba1c',
        'urine_glucose': 'urine_glucose',
        'fasting_insulin': 'insulin',
        
        # Heart disease features
        'total_cholesterol': 'cholesterol',
        'ldl_cholesterol': 'ldl',
        'hdl_cholesterol': 'hdl',
        'triglycerides': 'triglycerides',
        'troponin': 'troponin',
        'ck_mb': 'ck_mb',
        'hs_crp': 'hs_crp',
        'homocysteine': 'homocysteine',
        
        # Hypertension features
        'systolic_bp': 'blood_pressure_systolic',
        'diastolic_bp': 'blood_pressure_diastolic',
        'pulse_rate': 'pulse_rate',
        'map_bp': 'map_bp',
        'serum_sodium': 'sodium',
        'serum_potassium': 'potassium',
        'serum_creatinine': 'creatinine',
        
        # Cholesterol features
        'vldl': 'vldl',
        'non_hdl_cholesterol': 'non_hdl_cholesterol',
        'cholesterol_hdl_ratio': 'cholesterol_hdl_ratio',
    }
    return mapping.get(feature_name, feature_name)


def _get_feature_unit(feature_name: str) -> str:
    """
    Get standard unit for a feature.
    
    Args:
        feature_name: Feature name
        
    Returns:
        Standard unit string
    """
    units = {
        # Glucose features
        'fasting_glucose': 'mg/dL',
        'random_glucose': 'mg/dL',
        'postprandial_glucose': 'mg/dL',
        'glucose': 'mg/dL',
        
        # HbA1c
        'hba1c': '%',
        
        # Lipid features
        'total_cholesterol': 'mg/dL',
        'ldl_cholesterol': 'mg/dL',
        'hdl_cholesterol': 'mg/dL',
        'triglycerides': 'mg/dL',
        'cholesterol': 'mg/dL',
        'ldl': 'mg/dL',
        'hdl': 'mg/dL',
        'vldl': 'mg/dL',
        
        # Blood pressure
        'systolic_bp': 'mmHg',
        'diastolic_bp': 'mmHg',
        'blood_pressure_systolic': 'mmHg',
        'blood_pressure_diastolic': 'mmHg',
        
        # Cardiac markers
        'troponin': 'ng/mL',
        'ck_mb': 'U/L',
        'hs_crp': 'mg/L',
        
        # Renal
        'serum_creatinine': 'mg/dL',
        'creatinine': 'mg/dL',
        'serum_sodium': 'mEq/L',
        'serum_potassium': 'mEq/L',
        
        # Other
        'pulse_rate': 'bpm',
    }
    return units.get(feature_name, '')


def _normalize_risk_predictions(predictions: dict) -> dict:
    """Normalize prediction payload to a single schema used across backend/frontend."""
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
            # Keep aliases to avoid breaking older consumers
            'risk_score': score,
            'risk_level': level,
            'extracted_values': factors if isinstance(factors, dict) else {},
            'risk_factors': risk_factors if isinstance(risk_factors, list) else []
        }

    return normalized


def _normalize_disease_type(disease_type: str) -> str:
    """Normalize disease labels/aliases from UI to canonical backend keys."""
    if not disease_type:
        return disease_type

    key = disease_type.strip().lower().replace('-', '_').replace(' ', '_')
    aliases = {
        'heart': 'heart_disease',
        'heartdisease': 'heart_disease',
        'blood_pressure': 'hypertension',
        'bp': 'hypertension',
        'cholestrol': 'cholesterol'
    }
    return aliases.get(key, key)


def get_db():
    """Get MongoDB connection"""
    client = MongoClient(current_app.config['MONGO_URI'])
    return client.earlycare


def _build_file_url(filename):
    """Build an absolute URL for a stored upload."""
    return f"{request.host_url.rstrip('/')}/uploads/{filename}"

@report_bp.route('/upload', methods=['POST'])
@token_required
def upload_report():
    """Upload and process medical report"""
    try:
        print(f"\n{'='*50}")
        print(f"Upload started for user: {request.user_id}")
        print(f"{'='*50}")
        
        # Check if file is present
        if 'file' not in request.files:
            print("ERROR: No file provided")
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        
        # Get disease_type from form data
        disease_type = request.form.get('disease_type', None)
        disease_type = _normalize_disease_type(disease_type)
        print(f"Disease type: {disease_type}")
        
        if file.filename == '':
            print("ERROR: No file selected")
            return jsonify({'error': 'No file selected'}), 400
        
        if not file.filename.endswith('.pdf'):
            print(f"ERROR: File type not PDF: {file.filename}")
            return jsonify({'error': 'Only PDF files are allowed'}), 400
        
        # Save file
        filename = secure_filename(file.filename)
        filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
        print(f"Saving file to: {filepath}")
        file.save(filepath)
        file_url = _build_file_url(filename)
        
        try:
            # Extract PDF content using enhanced extractor
            extractor = PDFExtractor(debug=True)
            pdf_content = extractor.extract_all(filepath)
            
            # Debug: Log extracted text
            print(f"PDF extracted text length: {len(pdf_content.get('text', ''))}")
            print(f"PDF extracted text sample: {pdf_content.get('text', '')[:500]}")
            print(f"PDF extracted tables count: {len(pdf_content.get('tables', []))}")
            
            # Process with NLP using enhanced multi-disease extraction
            nlp_processor = NLPProcessor(debug=True)
            extracted_data = nlp_processor.process_report_text(
                pdf_content['text'],
                pdf_content['tables']
            )

            # Name validation before prediction has been removed per configuration.
            # Predictions will proceed regardless of extracted patient name.
            
            # Debug: Log all extracted data
            print(f"\n=== EXTRACTION RESULTS ===")
            print(f"Legacy parameters: {extracted_data.get('parameters', {})}")
            print(f"Disease features: {list(extracted_data.get('disease_features', {}).keys())}")
            print(f"ML features: {extracted_data.get('ml_features', {})}")
            
            # Check if we extracted any parameters (from legacy or new format)
            has_legacy_params = bool(extracted_data.get('parameters'))
            has_disease_features = bool(extracted_data.get('disease_features'))
            has_ml_features = bool(extracted_data.get('ml_features'))
            
            if not has_legacy_params and not has_disease_features:
                if os.path.exists(filepath):
                    os.remove(filepath)
                return jsonify({'error': 'Could not extract any medical parameters from the report. Please check if the PDF contains medical test data.'}), 400
            
            try:
                # Predict risks using both legacy parameters and new ML features (uses cached models)
                predictor = get_report_predictor()
                
                # Combine legacy parameters with ML features for comprehensive prediction
                combined_params = extracted_data.get('parameters', {})
                ml_features = extracted_data.get('ml_features', {})
                
                # Merge ML features into combined params (prioritize more specific extractions)
                for disease, features in ml_features.items():
                    for feature_name, value in features.items():
                        if value is not None:
                            # Map new feature names to legacy names for risk predictor
                            legacy_name = _map_feature_to_legacy(feature_name)
                            if legacy_name not in combined_params or combined_params.get(legacy_name) is None:
                                combined_params[legacy_name] = {'value': value, 'unit': ''}
                
                print(f"Combined parameters for risk prediction: {combined_params}")
                print(f"Selected disease type: {disease_type}")
                
                # Predict only for selected disease if specified
                risk_predictions = predictor.predict_all_risks(combined_params, disease_type)
                risk_predictions = _normalize_risk_predictions(risk_predictions)
            except Exception as e:
                print(f"Risk prediction error: {str(e)}")
                import traceback
                traceback.print_exc()
                risk_predictions = {
                    'diabetes': {'score': 0, 'level': 'Unknown'},
                    'heart_disease': {'score': 0, 'level': 'Unknown'},
                    'hypertension': {'score': 0, 'level': 'Unknown'},
                    'cholesterol': {'score': 0, 'level': 'Unknown'}
                }
                risk_predictions = _normalize_risk_predictions(risk_predictions)
            
            # Prepare report data
            test_name = extracted_data['metadata'].get('test_type', 'Medical Report')
            test_date = extracted_data['metadata'].get('test_date', None)
            
            # Safely extract parameter values - preserve full structure for frontend
            safe_params = {}
            for param, data in extracted_data['parameters'].items():
                try:
                    if isinstance(data, dict):
                        value = data.get('value')
                        unit = data.get('unit', '')
                        # Store both value and full dict for compatibility
                        safe_params[param] = {
                            'value': value if value is not None else 0,
                            'unit': unit
                        }
                    else:
                        safe_params[param] = {
                            'value': data if data is not None else 0,
                            'unit': ''
                        }
                except Exception as e:
                    print(f"Error processing parameter {param}: {str(e)}")
                    safe_params[param] = {'value': 0, 'unit': ''}
            
            # Add ML features as additional disease-specific parameters
            ml_features = extracted_data.get('ml_features', {})
            disease_params = {}
            for disease, features in ml_features.items():
                disease_params[disease] = {}
                for feature_name, value in features.items():
                    if value is not None:
                        disease_params[disease][feature_name] = {
                            'value': value,
                            'unit': _get_feature_unit(feature_name)
                        }
                        # Also add to safe_params with mapped name
                        legacy_name = _map_feature_to_legacy(feature_name)
                        if legacy_name not in safe_params or safe_params.get(legacy_name, {}).get('value') == 0:
                            safe_params[legacy_name] = {
                                'value': value,
                                'unit': _get_feature_unit(feature_name)
                            }
            
            # Get preventive suggestions for the predicted risks
            from services.preventive_engine import PreventiveEngine
            preventive_engine = PreventiveEngine()
            preventive_suggestions = preventive_engine.get_all_suggestions(risk_predictions, safe_params)
            
            report_data = {
                'test_name': test_name,
                'test_date': test_date,
                'parameters': safe_params,
                'disease_features': disease_params,
                'disease_features_raw': extracted_data.get('disease_features', {}),
                'risk_predictions': risk_predictions,
                'preventive_suggestions': preventive_suggestions,
                'selected_disease': disease_type,
                'confidence': extracted_data.get('confidence', 0)
            }
            
            print(f"\nReport data to save:")
            print(f"  Test Name: {test_name}")
            print(f"  Test Date: {test_date}")
            print(f"  Parameters: {list(safe_params.keys())} ({len(safe_params)} total)")
            print(f"  Risk Predictions: {list(risk_predictions.keys())}")
            print(f"  Selected Disease: {disease_type}")
            
            # Save report to database
            db = get_db()
            print(f"\nCalling Report.create_report...")
            report_id = Report.create_report(
                db,
                request.user_id,
                filename,
                test_name,
                test_date,
                report_data,
                disease_type,
                file_url=file_url
            )
            
            print(f"✓ Report successfully saved with ID: {str(report_id)}")
            
            return jsonify({
                'message': 'Report uploaded and processed successfully',
                'report_id': str(report_id),
                'extracted_data': extracted_data,
                'risk_predictions': risk_predictions,
                'preventive_suggestions': preventive_suggestions,
                'selected_disease': disease_type
            }), 201
            
        except Exception as e:
            print(f"Error processing report: {str(e)}")
            if os.path.exists(filepath):
                os.remove(filepath)
            return jsonify({'error': f'Error processing report: {str(e)}'}), 500
    
    except Exception as e:
        print(f"Error uploading report: {str(e)}")
        return jsonify({'error': f'Error uploading report: {str(e)}'}), 500
@report_bp.route('/check-db', methods=['GET'])
@token_required
def check_db_status():
    """Check MongoDB connection and report status"""
    try:
        db = get_db()
        
        # Check connection
        db.command('ping')
        
        # Count reports for this user
        user_id = ObjectId(request.user_id)
        total_reports = db.reports.count_documents({'user_id': user_id})
        
        # Get a sample report
        sample = db.reports.find_one({'user_id': user_id})
        
        return jsonify({
            'status': 'connected',
            'total_reports': total_reports,
            'user_id': request.user_id,
            'has_sample': sample is not None,
            'sample_keys': list(sample.keys()) if sample else []
        }), 200
    except Exception as e:
        print(f"\n❌ ERROR checking DB: {str(e)}")
        return jsonify({'error': str(e)}), 500
@report_bp.route('/', methods=['GET'])
@token_required
def get_reports():
    """Get all reports for user"""
    try:
        print(f"\n{'='*70}")
        print(f"GET REPORTS REQUEST")
        print(f"{'='*70}")
        print(f"User ID: {request.user_id}")
        
        db = get_db()
        
        # Query MongoDB
        print(f"Querying MongoDB for reports...")
        reports_cursor = db.reports.find({'user_id': ObjectId(request.user_id)})
        reports = list(reports_cursor)
        
        print(f"✓ Found {len(reports)} reports in database")
        
        # Convert ObjectId to string
        for i, report in enumerate(reports):
            print(f"\nReport {i+1}:")
            print(f"  ID: {report['_id']}")
            print(f"  Test Name: {report.get('test_name', 'N/A')}")
            print(f"  Disease Type: {report.get('disease_type', 'N/A')}")
            print(f"  Created: {report.get('created_at', 'N/A')}")
            print(f"  Has Parameters: {'parameters' in report}")
            print(f"  Has Risk Predictions: {'risk_predictions' in report}")
            if report.get('filename') and not report.get('file_url'):
                report['file_url'] = _build_file_url(report['filename'])
            
            report['_id'] = str(report['_id'])
            report['user_id'] = str(report['user_id'])
        
        response = {
            'message': 'Reports retrieved',
            'reports': reports,
            'count': len(reports)
        }
        
        print(f"\n✓ Returning {len(reports)} reports")
        print(f"{'='*70}\n")
        
        return jsonify(response), 200
    
    except Exception as e:
        print(f"Error in get_reports: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@report_bp.route('/<report_id>', methods=['GET'])
@token_required
def get_report(report_id):
    """Get specific report"""
    try:
        db = get_db()
        report = Report.get_report_by_id(db, report_id, request.user_id)
        
        if not report:
            return jsonify({'error': 'Report not found'}), 404
        
        report['_id'] = str(report['_id'])
        report['user_id'] = str(report['user_id'])
        if report.get('filename') and not report.get('file_url'):
            report['file_url'] = _build_file_url(report['filename'])
        
        return jsonify({
            'message': 'Report retrieved',
            'report': report
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@report_bp.route('/<report_id>/results', methods=['GET'])
@token_required
def get_report_results(report_id):
    """Get risk assessment results for a specific report"""
    try:
        db = get_db()
        report = Report.get_report_by_id(db, report_id, request.user_id)
        
        if not report:
            return jsonify({'error': 'Report not found'}), 404
        
        # Extract results data from report
        report_data = report.get('report_data', {})
        
        results = {
            'report_id': str(report['_id']),
            'test_name': report.get('test_name', report_data.get('test_name', 'Medical Report')),
            'test_date': report.get('test_date', report_data.get('test_date')),
            'selected_disease': report.get('disease_type', report_data.get('selected_disease')),
            'risk_predictions': _normalize_risk_predictions(report_data.get('risk_predictions', {})),
            'preventive_suggestions': report_data.get('preventive_suggestions', {}),
            'extracted_data': {
                'parameters': report_data.get('parameters', {}),
                'confidence': report_data.get('confidence', 0)
            },
            'created_at': str(report.get('created_at', ''))
        }
        
        return jsonify({
            'message': 'Results retrieved successfully',
            'results': results
        }), 200
    
    except Exception as e:
        print(f"Error getting results: {str(e)}")
        return jsonify({'error': str(e)}), 500

@report_bp.route('/<report_id>', methods=['DELETE'])
@token_required
def delete_report(report_id):
    """Delete a report"""
    try:
        db = get_db()
        success = Report.delete_report(db, report_id, request.user_id)
        
        if success:
            return jsonify({'message': 'Report deleted successfully'}), 200
        else:
            return jsonify({'error': 'Report not found'}), 404
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@report_bp.route('/comparison/<disease>', methods=['GET'])
@token_required
def compare_reports(disease):
    """Compare last two reports for a specific disease"""
    try:
        db = get_db()
        
        # Map disease names for query
        disease_query = disease.lower().replace('_', ' ')
        
        # Try to find reports with matching disease_type first
        reports = list(db.reports.find({
            'user_id': ObjectId(request.user_id),
            'disease_type': {'$regex': disease_query, '$options': 'i'}
        }).sort('created_at', -1))
        
        # If no disease-specific reports, fall back to all reports
        if len(reports) < 2:
            reports = list(db.reports.find({
                'user_id': ObjectId(request.user_id)
            }).sort('created_at', -1))
        
        if len(reports) < 2:
            return jsonify({
                'error': f'You need at least 2 reports for {disease.replace("_", " ").title()} to compare. You have {len(reports)} report(s).',
                'reports_count': len(reports)
            }), 400
        
        # Get the two most recent reports
        latest_report = reports[0]
        previous_report = reports[1]
        
        # Map disease names to risk prediction keys
        disease_key_map = {
            'diabetes': 'diabetes',
            'heart_disease': 'heart_disease',
            'heart disease': 'heart_disease',
            'hypertension': 'hypertension',
            'cholesterol': 'cholesterol'
        }
        
        disease_key = disease_key_map.get(disease.lower(), disease.lower())
        
        # Get risk predictions
        latest_risk = latest_report.get('report_data', {}).get('risk_predictions', {}).get(disease_key, {})
        previous_risk = previous_report.get('report_data', {}).get('risk_predictions', {}).get(disease_key, {})
        
        latest_score = latest_risk.get('score', 0) if latest_risk else 0
        previous_score = previous_risk.get('score', 0) if previous_risk else 0
        
        # Calculate risk change
        risk_change = (latest_score - previous_score) * 100
        
        # Determine overall trend
        if risk_change < -5:
            overall_trend = 'Improving'
        elif risk_change > 5:
            overall_trend = 'Deteriorating'
        else:
            overall_trend = 'Stable'
        
        # Get parameters for comparison
        latest_params = latest_report.get('report_data', {}).get('parameters', {})
        previous_params = previous_report.get('report_data', {}).get('parameters', {})
        
        # Calculate parameter changes
        parameter_changes = {}
        all_params = set(list(latest_params.keys()) + list(previous_params.keys()))
        
        for param in all_params:
            latest_val = latest_params.get(param, 0)
            previous_val = previous_params.get(param, 0)
            
            if isinstance(latest_val, dict):
                latest_val = latest_val.get('value', 0)
            if isinstance(previous_val, dict):
                previous_val = previous_val.get('value', 0)
            
            try:
                latest_val = float(latest_val) if latest_val else 0
                previous_val = float(previous_val) if previous_val else 0
            except (ValueError, TypeError):
                latest_val = 0
                previous_val = 0
            
            parameter_changes[param] = {
                'current': latest_val,
                'previous': previous_val,
                'change': latest_val - previous_val,
                'unit': ''
            }
        
        # Calculate days between tests
        from datetime import datetime
        latest_date = latest_report.get('created_at', datetime.now())
        previous_date = previous_report.get('created_at', datetime.now())
        
        if isinstance(latest_date, str):
            latest_date = datetime.fromisoformat(latest_date.replace('Z', '+00:00'))
        if isinstance(previous_date, str):
            previous_date = datetime.fromisoformat(previous_date.replace('Z', '+00:00'))
        
        days_between = abs((latest_date - previous_date).days)
        
        # Generate recommendations based on trend
        recommendations = []
        if overall_trend == 'Improving':
            recommendations = [
                'Great progress! Keep maintaining your current healthy habits.',
                'Continue with regular check-ups to monitor your progress.',
                'Your lifestyle changes are showing positive results.'
            ]
        elif overall_trend == 'Deteriorating':
            recommendations = [
                'Consider consulting with a healthcare professional.',
                'Review your diet and exercise habits.',
                'Monitor your health parameters more frequently.',
                'Ensure you are taking prescribed medications regularly.'
            ]
        else:
            recommendations = [
                'Your health status is stable.',
                'Continue with regular health monitoring.',
                'Maintain your current lifestyle habits.'
            ]
        
        return jsonify({
            'overall_trend': overall_trend,
            'risk_change': risk_change,
            'days_between': days_between,
            'parameter_changes': parameter_changes,
            'recommendations': recommendations,
            'latest_report_date': str(latest_date),
            'previous_report_date': str(previous_date)
        }), 200
        
    except Exception as e:
        print(f"Error comparing reports: {str(e)}")
        return jsonify({'error': f'Error comparing reports: {str(e)}'}), 500
@report_bp.route('/assessment/save', methods=['POST'])
@token_required
def save_assessment():
    """Save assessment results for a report"""
    try:
        data = request.get_json()
        
        print(f"\n{'='*70}")
        print(f"SAVING ASSESSMENT RESULTS")
        print(f"{'='*70}")
        
        # Validate required fields
        if not data.get('report_id'):
            return jsonify({'error': 'Report ID is required'}), 400
        
        report_id = data['report_id']
        risk_predictions = data.get('risk_predictions', {})
        extracted_data = data.get('extracted_data', {})
        assessment_date = data.get('assessment_date')
        
        db = get_db()
        
        # Get the report
        report = Report.get_report_by_id(db, report_id, request.user_id)
        if not report:
            return jsonify({'error': 'Report not found'}), 404
        
        # Update the report with assessment results
        update_data = {
            'risk_predictions': risk_predictions,
            'extracted_data': extracted_data,
            'assessment_date': assessment_date,
            'results_saved_at': datetime.utcnow(),
            'has_assessment': True
        }
        
        result = db.reports.update_one(
            {'_id': ObjectId(report_id), 'user_id': ObjectId(request.user_id)},
            {'$set': update_data}
        )
        
        if result.modified_count > 0:
            print(f"✓ Assessment results saved for report: {report_id}")
            return jsonify({
                'message': 'Assessment results saved successfully',
                'report_id': report_id
            }), 200
        else:
            return jsonify({'error': 'Failed to save assessment results'}), 500
    
    except Exception as e:
        print(f"Error saving assessment: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500