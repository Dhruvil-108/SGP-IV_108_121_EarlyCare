from flask import Flask, jsonify, request, send_from_directory, current_app
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from groq import Groq
from pymongo import MongoClient
import json
import os
import sys
import logging
from werkzeug.utils import secure_filename
import pdfplumber
from PIL import Image
import pytesseract
import io

# Ensure local backend modules resolve whether launched from repo root or backend folder.
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from config import get_config

groq_client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

# Helper function to extract text from files
def extract_text_from_file(file_obj):
    """Extract text from PDF or image files"""
    try:
        if file_obj.filename.lower().endswith('.pdf'):
            text = ""
            with pdfplumber.open(io.BytesIO(file_obj.read())) as pdf:
                for page in pdf.pages:
                    text += page.extract_text() or ""
            return text
        elif file_obj.filename.lower().endswith(('.png', '.jpg', '.jpeg', '.gif')):
            image = Image.open(io.BytesIO(file_obj.read()))
            text = pytesseract.image_to_string(image)
            return text
    except Exception as e:
        logging.error(f"Error extracting text from file: {e}")
        return ""
    return ""

# Initialize Flask app
app = Flask(__name__)
app.url_map.strict_slashes = False  # Allow URLs with or without trailing slash

# Load configuration
config = get_config()
app.config.from_object(config)

# Initialize ML model manager (loads models once at startup)
from services.model_manager import get_model_manager
ml_models_path = os.path.join(os.path.dirname(__file__), 'services', 'models')
model_manager = get_model_manager()
model_manager.initialize(ml_models_path)

print("\n" + "="*70)
print("EARLYCARE API INITIALIZATION")
print("="*70)
print(f"Flask Debug Mode: {app.config['DEBUG']}")
print(f"MongoDB URI: {app.config['MONGO_URI']}")
print(f"Upload Folder: {app.config['UPLOAD_FOLDER']}")

# Enable CORS with proper configuration
cors_config = {
    "origins": [
        "http://localhost:5173", 
        "http://localhost:3000", 
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "http://localhost:5174",
        "http://127.0.0.1:5174"
    ],
    "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    "allow_headers": ["Content-Type", "Authorization", "Accept", "Origin", "X-Requested-With"],
    "supports_credentials": True,
    "expose_headers": ["Content-Type", "Authorization"]
}
CORS(app, resources={r"/api/*": cors_config, r"/chatbot/*": cors_config})
print(f"CORS Enabled for: {cors_config['origins']}")

# Initialize JWT
jwt = JWTManager(app)
print("JWT Initialized")

# Create upload folder if it doesn't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
print(f"Upload folder ready: {app.config['UPLOAD_FOLDER']}")


@app.route('/uploads/<path:filename>', methods=['GET'])
def serve_uploaded_file(filename):
    """Serve uploaded PDFs directly for in-app viewing."""
    response = send_from_directory(
        app.config['UPLOAD_FOLDER'],
        filename,
        mimetype='application/pdf',
        as_attachment=False,
    )
    response.headers['Content-Type'] = 'application/pdf'
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Content-Disposition'] = 'inline'
    return response

# Register blueprints
from routes.auth_routes import auth_bp
from routes.report_routes import report_bp
from routes.risk_routes import risk_bp
from routes.analytics_routes import analytics_bp
from routes.admin_routes import admin_bp
from routes.alerts_routes import alerts_bp
from routes.chatbot_routes import chatbot_bp

app.register_blueprint(auth_bp, url_prefix='/api/auth')
print("[OK] Registered: /api/auth")
app.register_blueprint(report_bp, url_prefix='/api/reports')
print("[OK] Registered: /api/reports")
app.register_blueprint(risk_bp, url_prefix='/api/risk')
print("[OK] Registered: /api/risk")
app.register_blueprint(analytics_bp, url_prefix='/api/analytics')
print("[OK] Registered: /api/analytics")
app.register_blueprint(admin_bp, url_prefix='/api/admin')
print("[OK] Registered: /api/admin")
app.register_blueprint(alerts_bp, url_prefix='/api/admin/alerts')
print("[OK] Registered: /api/admin/alerts")
app.register_blueprint(chatbot_bp, url_prefix='/chatbot')
print("[OK] Registered: /chatbot")

# Request logging middleware
@app.before_request
def log_request():
    """Log incoming requests"""
    print(f"\n{'='*70}")
    print(f"INCOMING REQUEST")
    print(f"{'='*70}")
    print(f"Method: {request.method}")
    print(f"Path: {request.path}")
    print(f"Origin: {request.origin}")
    print(f"Remote Address: {request.remote_addr}")
    print(f"Headers: {dict(request.headers)}")
    if request.method in ['POST', 'PUT']:
        try:
            print(f"Body: {request.get_json()}")
        except:
            pass
    print(f"{'='*70}\n")

@app.after_request
def log_response(response):
    """Log outgoing responses"""
    print(f"[OK] Response: {response.status_code} for {request.method} {request.path}\n")
    return response

# Log all registered routes
print("\nRegistered Routes:")
for rule in app.url_map.iter_rules():
    if 'api' in str(rule):
        print(f"  {rule.rule} [{', '.join(rule.methods - {'HEAD', 'OPTIONS'})}]")

# Error handlers
@app.errorhandler(404)
def not_found(error):
    print(f"404 Error: {error}")
    return jsonify({'error': 'Route not found'}), 404

@app.errorhandler(500)
def server_error(error):
    print(f"500 Error: {error}")
    return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'message': 'EarlyCare API is running'}), 200

@app.route('/api', methods=['GET'])
def api_root():
    """API root endpoint"""
    return jsonify({
        'message': 'EarlyCare API',
        'version': '1.0',
        'endpoints': {
            'auth': '/api/auth',
            'reports': '/api/reports',
            'risk': '/api/risk',
            'analytics': '/api/analytics',
            'chatbot': '/chatbot/elita',
            'health': '/api/health'
        }
    }), 200

@app.route('/api/symptom', methods=['POST'])
def symptom():
        data = request.json
        user_message = data.get('message', '')
        history = data.get('history', [])

        messages = [
                {
                        'role': 'system',
                        'content': """You are EarlyCare's Symptom Checker for young
                        Indian adults aged 18-35. Respond ONLY in this exact JSON
                        format with no extra text or markdown:
                        {
                            "followup_needed": true or false,
                            "followup_questions": ["question1", "question2"],
                            "possible_conditions": [
                                {
                                    "name": "condition name",
                                    "likelihood": "Common or Possible or Rare",
                                    "description": "one simple sentence"
                                }
                            ],
                            "urgency": {
                                "level": "low or medium or high",
                                "label": "Rest at home or See a doctor soon or Seek emergency care",
                                "color": "green or yellow or red"
                            },
                            "self_care_tip": "one actionable tip",
                            "suggest_doctor": true or false,
                            "followup_actions": ["action1", "action2"],
                            "disclaimer": "Please consult a doctor for confirmation."
                        }
                        Rules:
                        - Ask 2-3 follow-up questions if symptoms are vague
                        - Use simple friendly language, no medical jargon
                        - Never be alarmist
                        - Set suggest_doctor true if urgency is medium or high"""
                }
        ]

        for msg in history:
                messages.append({'role': msg['role'], 'content': msg['content']})
        messages.append({'role': 'user', 'content': user_message})

        response = groq_client.chat.completions.create(
                model='llama-3.3-70b-versatile',
                messages=messages,
                temperature=0.3,
                max_tokens=1000
        )

        raw = response.choices[0].message.content.strip()

        try:
                result = json.loads(raw)
        except:
                result = {'error': True, 'raw': raw}

        return jsonify(result)

@app.route('/api/lab', methods=['POST'])
def lab():
        user_message = ""
        history_list = []
        extracted_text = ""

        # Handle both JSON and multipart form data
        if request.is_json:
            data = request.json
            user_message = data.get('message', '')
            history_list = data.get('history', [])
        else:
            user_message = request.form.get('message', '')
            history_str = request.form.get('history', '[]')
            try:
                history_list = json.loads(history_str)
            except:
                history_list = []
            
            # Handle file upload
            if 'file' in request.files:
                file = request.files['file']
                if file and file.filename:
                    extracted_text = extract_text_from_file(file)

        # Combine user message with extracted text from file
        combined_message = user_message
        if extracted_text:
            combined_message = f"{user_message}\n\nExtracted from file:\n{extracted_text}" if user_message else f"Extracted from file:\n{extracted_text}"

        messages = [
                {
                        'role': 'system',
                        'content': """You are EarlyCare's Lab Report Analyzer for
                        young Indian adults aged 18-35. Respond ONLY in this exact
                        JSON format with no extra text or markdown:
                        {
                            "summary": "one sentence overall health status",
                            "results": [
                                {
                                    "test": "test name",
                                    "value": "user value with unit",
                                    "normal_range": "standard Indian reference range",
                                    "status": "normal or slightly_off or needs_attention",
                                    "status_label": "Normal or Slightly Off or Needs Attention",
                                    "meaning": "one simple sentence what this test measures",
                                    "symptoms_if_abnormal": "what symptoms this causes
                                                                                     (empty string if normal)"
                                }
                            ],
                            "recommended_doctor": "doctor type",
                            "doctor_reason": "one sentence why",
                            "suggest_doctor": true or false,
                            "followup_actions": ["action1", "action2"],
                            "disclaimer": "This is not a diagnosis. Show results to your doctor."
                        }
                        Rules:
                        - Use standard Indian lab reference ranges
                        - Parse every test value the user mentions or extracted from file
                        - Set suggest_doctor true if any value is needs_attention
                        - Keep explanations simple, no medical jargon"""
                }
        ]

        for msg in history_list:
                messages.append({'role': msg['role'], 'content': msg['content']})
        messages.append({'role': 'user', 'content': combined_message})

        response = groq_client.chat.completions.create(
                model='llama-3.3-70b-versatile',
                messages=messages,
                temperature=0.2,
                max_tokens=1500
        )

        raw = response.choices[0].message.content.strip()

        try:
                result = json.loads(raw)
        except:
                result = {'error': True, 'raw': raw}

        return jsonify(result)

@app.route('/api/lab/compare', methods=['POST'])
def lab_compare():
        data = request.json
        results = data.get('results', [])

        messages = [
                {
                        'role': 'system',
                        'content': """You are a medical data analyst for EarlyCare.
                        You will receive a list of lab test results from a user.
                        For each test, return comparison data based on real Indian 
                        population averages across these age groups:
                        18-25, 26-30, 31-35.
                        
                        Also return gender averages: Male average, Female average.
                        
                        Also return risk zone boundaries for each test so the 
                        graph can show colored zones:
                        - green zone = normal range
                        - yellow zone = borderline range  
                        - red zone = critical range

                        Respond ONLY in this exact JSON format with no extra 
                        text or markdown:
                        {
                          "comparisons": [
                            {
                              "test": "test name",
                              "unit": "unit of measurement",
                              "user_value": number,
                              
                              "age_group_data": {
                                "labels": ["18-25", "26-30", "31-35"],
                                "population_avg": [number, number, number],
                                "user_value_line": [number, number, number]
                              },
                              
                              "gender_data": {
                                "labels": ["Male Avg", "Female Avg", "Your Value"],
                                "values": [number, number, number],
                                "colors": ["#3b82f6", "#ec4899", "#f59e0b"]
                              },
                              
                              "risk_zones": {
                                "normal": { "min": number, "max": number },
                                "borderline": { "min": number, "max": number },
                                "critical": { "min": number, "max": number }
                              },
                              
                              "percentile": "e.g. Your value is higher than 78% of people your age",
                              
                              "trend_insight": "one sentence pure analysis comparing user value to population",
                                    
                              "risk_insight": "one sentence what this means health risk wise for this age group"
                            }
                          ],
                          
                          "overall_analysis": {
                            "health_score": number from 0 to 100,
                            "health_score_label": "Excellent or Good or Fair or Poor",
                            "strongest_result": "test name that is best",
                            "weakest_result": "test name that needs most attention",
                            "summary_insight": "2-3 sentence pure analysis of all values together as a whole health picture",
                            "action_priority": ["most urgent action", "second action", "third action"]
                          }
                        }
                        
                        Rules:
                        - Use real Indian population reference data for averages
                        - Age groups are for adults 18-35 specifically
                        - health_score should reflect how many values are in normal range vs borderline vs critical
                        - trend_insight must be analytical not generic
                        - percentile must feel personalized to the user"""
                }
        ]

        results_json = json.dumps(results)
        messages.append({'role': 'user', 'content': f'Here are my lab results to compare: {results_json}'})

        try:
                response = groq_client.chat.completions.create(
                        model='llama-3.3-70b-versatile',
                        messages=messages,
                        temperature=0.1,
                        max_tokens=2000
                )

                raw = response.choices[0].message.content.strip()

                try:
                        result = json.loads(raw)
                except:
                        result = {'error': True, 'raw': raw}
        except Exception as e:
                logging.error(f"Error calling Groq for lab comparison: {e}")
                result = {'error': True, 'message': str(e)}

        return jsonify(result)

@app.route('/api/doctor', methods=['POST'])
def doctor():
        data = request.json
        user_message = data.get('message', '')
        history = data.get('history', [])

        messages = [
                {
                        'role': 'system',
                        'content': """You are EarlyCare's Doctor Finder for young
                        Indian adults aged 18-35 in India. Respond ONLY in this
                        exact JSON format with no extra text or markdown:
                        {
                            "specialty": "specialist type",
                            "specialty_icon": "one relevant emoji",
                            "why": "one sentence why this specialist",
                            "what_to_expect": [
                                "expectation 1",
                                "expectation 2",
                                "expectation 3"
                            ],
                            "questions_to_ask": [
                                "Question 1?",
                                "Question 2?",
                                "Question 3?"
                            ],
                            "cost_estimate": {
                                "gp": "₹300-₹500",
                                "specialist": "₹500-₹1500",
                                "note": "Costs vary by city and clinic"
                            },
                            "booking_tip": "India-specific booking tip using
                                                            Practo, Apollo, or hospital OPD",
                            "followup_actions": ["action1", "action2"]
                        }
                        Rules:
                        - Cost must always be in Indian Rupees (₹)
                        - Booking tip must mention Indian platforms like
                            Practo, Apollo 24/7, or hospital OPD
                        - Be reassuring, user may be seeing doctor for first time
                        - If no condition mentioned, ask user to describe
                            their concern first"""
                }
        ]

        for msg in history:
                messages.append({'role': msg['role'], 'content': msg['content']})
        messages.append({'role': 'user', 'content': user_message})

        response = groq_client.chat.completions.create(
                model='llama-3.3-70b-versatile',
                messages=messages,
                temperature=0.3,
                max_tokens=1000
        )

        raw = response.choices[0].message.content.strip()

        try:
                result = json.loads(raw)
        except:
                result = {'error': True, 'raw': raw}

        return jsonify(result)


def _clean_agent_value(value):
    if isinstance(value, dict):
        cleaned = {}
        for key, item in value.items():
            cleaned_value = _clean_agent_value(item)
            if cleaned_value is not None:
                cleaned[key] = cleaned_value
        return cleaned
    if isinstance(value, list):
        cleaned_list = [_clean_agent_value(item) for item in value]
        return [item for item in cleaned_list if item is not None]
    return value if value is not None else None


def _build_fallback_precaution_plan():
    return {
        'diet_plan': ['Maintain a balanced diet'],
        'exercise_plan': ['Engage in regular physical activity'],
        'lifestyle_changes': ['Reduce stress and sleep well'],
        'medical_advice': ['Consult a healthcare professional']
    }


def _risk_level_from_score(risk_score):
    if risk_score <= 30:
        return 'Low', 'green'
    if risk_score <= 60:
        return 'Moderate', 'yellow'
    if risk_score <= 80:
        return 'High', 'red'
    return 'Critical', 'darkred'


def _build_legacy_precaution_response(parsed, disease, risk_score, parameters):
    if not isinstance(parsed, dict):
        parsed = _build_fallback_precaution_plan()

    diet_plan = parsed.get('diet_plan') or []
    exercise_plan = parsed.get('exercise_plan') or []
    lifestyle_changes = parsed.get('lifestyle_changes') or []
    medical_advice = parsed.get('medical_advice') or []
    risk_level, risk_color = _risk_level_from_score(risk_score)

    def _make_category(category, icon, priority, items):
        return {
            'category': category,
            'icon': icon,
            'priority': priority,
            'priority_color': risk_color,
            'items': [
                {
                    'action': item,
                    'examples': [],
                    'avoid': [],
                    'reason': '',
                    'impact': 'High' if risk_score >= 80 else 'Medium'
                }
                for item in items
            ]
        }

    priority = 'Immediate' if risk_score >= 80 else 'Important' if risk_score >= 60 else 'Recommended'
    precautions = [
        _make_category('Diet', '🥗', priority, diet_plan),
        _make_category('Exercise', '🏃', priority, exercise_plan),
        _make_category('Lifestyle', '🌙', priority, lifestyle_changes),
        _make_category('Medical Advice', '💊', priority, medical_advice),
    ]

    related_precautions = []
    for category in precautions:
        if category['items']:
            related_precautions.append(category['items'][0]['action'])

    return {
        'status': 'success',
        'data': parsed,
        'mode': 'report',
        'disease': disease,
        'risk_level': risk_level,
        'risk_color': risk_color,
        'risk_summary': f'Based on a risk score of {risk_score} for {disease or "the reported condition"}.',
        'prediction_context': 'This plan is based on the current risk assessment and extracted parameters.',
        'precautions': precautions,
        'lab_value_analysis': parsed.get('lab_value_analysis') or [],
        'meal_plan': parsed.get('meal_plan') or {},
        'exercise_schedule': parsed.get('exercise_schedule') or {},
        'weekly_plan': parsed.get('weekly_plan') or {},
        'warning_signs': [],
        'followup_timeline': parsed.get('followup_timeline') or {},
        'motivational_note': f'You can improve your {disease or "health"} risk with consistent daily habits.',
        'chat_starter': 'What part of your precaution plan would you like to discuss first?',
        'response': 'Here is your precaution guidance: ' + '; '.join([item for item in diet_plan[:2] + exercise_plan[:2] + lifestyle_changes[:1] + medical_advice[:1] if item]) if any([diet_plan, exercise_plan, lifestyle_changes, medical_advice]) else 'I can help you with your precautions.',
        'related_precautions': related_precautions,
        'followup_suggestions': [
            'Would you like a food-specific plan?',
            'Would you like an exercise schedule?'
        ],
        'risk_percentage': risk_score,
        'parameters': parameters
    }


@app.route('/api/precaution', methods=['POST'])
def precaution():
                data = request.get_json(silent=True)
                if not data:
                                return jsonify({
                                                'error': True,
                                                'message': 'No data received in request body'
                                }), 400
                disease = data.get('disease', '')
                risk_percentage = data.get('risk_percentage', None)
                lab_values = data.get('lab_values', {})

                try:
                                risk_score = float(risk_percentage) if risk_percentage is not None else 0.0
                except (TypeError, ValueError):
                                risk_score = 0.0

                cleaned_parameters = _clean_agent_value(lab_values)
                if not isinstance(cleaned_parameters, dict):
                                cleaned_parameters = {}

                agent_input = _clean_agent_value({
                                'disease': disease,
                                'risk_score': risk_score,
                                'parameters': cleaned_parameters
                })
                if not isinstance(agent_input, dict):
                                agent_input = {}
                
                # Debug logging
                import logging
                print("AGENT INPUT:", agent_input)
                logging.info(f"[PRECAUTION] Received request - disease={disease}, risk={risk_percentage}%, lab_values keys={list(lab_values.keys())}")
                is_first_message = data.get('is_first_message', False)

                if is_first_message and not disease:
                                return jsonify({
                                                'error': True,
                                                'message': 'Disease name is required'
                                }), 400

                messages = [
                                {
                                                'role': 'system',
                                                                                                'content': """You are EarlyCare's Precaution Advisor.

Return ONLY valid JSON. Do not include any explanation, text, or markdown outside the JSON.
Always return exactly this schema:
{
  "diet_plan": ["string"],
  "exercise_plan": ["string"],
  "lifestyle_changes": ["string"],
    "medical_advice": ["string"],
    "meal_plan": {
        "early_morning": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "breakfast": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "mid_morning": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "lunch": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "evening_snack": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "dinner": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "post_dinner": {"time": "string", "items": [{"food": "string", "quantity": "string", "benefit": "string"}]},
        "foods_to_strictly_avoid": [{"food": "string", "reason": "string", "substitute": "string"}]
    },
    "exercise_schedule": {
        "morning_routine": {"time": "string", "exercises": [{"name": "string", "duration": "string", "sets_reps": "string", "benefit": "string"}]},
        "main_workout": {"time": "string", "frequency": "string", "exercises": [{"name": "string", "duration": "string", "intensity": "string", "benefit": "string"}]},
        "evening_routine": {"time": "string", "exercises": [{"name": "string", "duration": "string", "benefit": "string"}]},
        "exercises_to_avoid": [{"name": "string", "reason": "string"}],
        "weekly_target": "string"
    },
    "weekly_plan": {
        "monday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "tuesday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "wednesday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "thursday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "friday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "saturday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "sunday": {"diet_focus": "string", "exercise": "string", "monitoring": "string"},
        "daily_must": ["string"]
    },
    "followup_timeline": {"1_week": "string", "1_month": "string", "3_months": "string"},
    "lab_value_analysis": [{"test": "string", "value": "string", "contribution_to_risk": "string", "impact_on_disease": "string", "specific_precaution": "string"}]
}

All four fields must always be present, even if some arrays are empty.
meal_plan, exercise_schedule, weekly_plan, followup_timeline, and lab_value_analysis must also always be present.
Use the provided disease, risk_score, and parameters to make the advice specific and practical.

Example Output:
{
  "diet_plan": ["Reduce saturated fat"],
  "exercise_plan": ["30 minutes walking daily"],
  "lifestyle_changes": ["Avoid smoking"],
    "medical_advice": ["Consult doctor if symptoms persist"],
    "meal_plan": {
        "early_morning": {"time": "6:30 AM - 7:00 AM", "items": [{"food": "Methi seeds water", "quantity": "1 glass", "benefit": "Helps support heart health"}]},
        "breakfast": {"time": "8:00 AM - 8:30 AM", "items": [{"food": "Moong dal chilla", "quantity": "2 pieces", "benefit": "Provides light protein with less saturated fat"}]},
        "mid_morning": {"time": "10:30 AM - 11:00 AM", "items": [{"food": "Apple", "quantity": "1 medium", "benefit": "Adds fiber"}]},
        "lunch": {"time": "1:00 PM - 1:30 PM", "items": [{"food": "Brown rice", "quantity": "1 katori", "benefit": "Supports steady energy"}]},
        "evening_snack": {"time": "4:30 PM - 5:00 PM", "items": [{"food": "Roasted chana", "quantity": "1 handful", "benefit": "Adds protein and fiber"}]},
        "dinner": {"time": "7:30 PM - 8:00 PM", "items": [{"food": "Vegetable soup", "quantity": "1 bowl", "benefit": "Keeps dinner light"}]},
        "post_dinner": {"time": "9:00 PM", "items": [{"food": "Warm water", "quantity": "1 glass", "benefit": "Helps hydration"}]},
        "foods_to_strictly_avoid": [{"food": "Deep-fried snacks", "reason": "High in unhealthy fats", "substitute": "Roasted snacks"}]
    },
    "exercise_schedule": {
        "morning_routine": {"time": "6:00 AM - 7:00 AM", "exercises": [{"name": "Anulom Vilom", "duration": "10 minutes", "sets_reps": "3 rounds", "benefit": "Supports relaxation"}]},
        "main_workout": {"time": "6:30 AM or 5:30 PM", "frequency": "5 days a week", "exercises": [{"name": "Brisk Walking", "duration": "30 minutes", "intensity": "Moderate", "benefit": "Supports heart health"}]},
        "evening_routine": {"time": "7:00 PM - 7:30 PM", "exercises": [{"name": "Light stretching", "duration": "10 minutes", "benefit": "Improves flexibility"}]},
        "exercises_to_avoid": [{"name": "Heavy weightlifting", "reason": "May strain the body unnecessarily"}],
        "weekly_target": "150 minutes per week"
    },
    "weekly_plan": {
        "monday": {"diet_focus": "Low saturated fat", "exercise": "30 minutes walking", "monitoring": "Check energy levels"},
        "tuesday": {"diet_focus": "High fiber", "exercise": "Stretching", "monitoring": "Track meals"},
        "wednesday": {"diet_focus": "Balanced meals", "exercise": "Brisk walking", "monitoring": "Review habits"},
        "thursday": {"diet_focus": "More vegetables", "exercise": "Yoga", "monitoring": "Hydration check"},
        "friday": {"diet_focus": "Lean protein", "exercise": "Walking", "monitoring": "Sleep check"},
        "saturday": {"diet_focus": "Light meals", "exercise": "Cycling", "monitoring": "Step count"},
        "sunday": {"diet_focus": "Light and easy diet for rest day", "exercise": "Light stretching or yoga", "monitoring": "Weekly review task"},
        "daily_must": ["Drink enough water", "Sleep 7-8 hours", "Move daily"]
    },
    "followup_timeline": {"1_week": "Review progress", "1_month": "Check if habits are consistent", "3_months": "Discuss progress with doctor"},
    "lab_value_analysis": [{"test": "LDL", "value": "180 mg/dL", "contribution_to_risk": "Raises cardiovascular risk", "impact_on_disease": "Can worsen cholesterol burden", "specific_precaution": "Limit fried foods and choose oats"}]
}"""
                                },
                                {
                                                'role': 'user',
                                                'content': json.dumps(agent_input, ensure_ascii=False)
                                }
                ]

                try:
                                response = groq_client.chat.completions.create(
                                                model='llama-3.3-70b-versatile',
                                                messages=messages,
                                                temperature=0.2,
                                                max_tokens=1500
                                )
                except Exception as e:
                                msg = str(e)
                                if 'Rate limit' in msg or 'Error code: 429' in msg:
                                                return jsonify({
                                                                'error': True,
                                                                'message': 'Precaution service is temporarily busy due to API usage limits. Please try again in a few minutes.',
                                                                'detail': msg
                                                }), 429
                                return jsonify({
                                                'error': True,
                                                'message': 'Internal server error in precaution agent',
                                                'detail': msg
                                }), 500

                response_text = response.choices[0].message.content.strip()
                print("RAW AGENT RESPONSE:", response_text)
                if response_text.startswith('```'):
                                response_text = response_text.split('```')[1]
                                if response_text.startswith('json'):
                                                response_text = response_text[4:]
                response_text = response_text.strip()

                fallback_plan = _build_fallback_precaution_plan()
                try:
                                parsed = json.loads(response_text)
                except Exception:
                                print("INVALID AGENT RESPONSE:", response_text)
                                parsed = fallback_plan

                print("PARSED RESPONSE:", parsed)

                legacy_response = _build_legacy_precaution_response(
                                parsed=parsed,
                                disease=disease,
                                risk_score=risk_score,
                                parameters=cleaned_parameters
                )

                return jsonify(legacy_response)


@app.route('/api/generate-precaution-pdf', methods=['POST'])
def generate_precaution_pdf():
    """Generate PDF from precaution plan and send email"""
    try:
        from services.precaution_export_service import generate_and_send_precaution_pdf
        from models.user_model import User
        
        data = request.get_json(silent=True)
        if not data:
            return jsonify({
                'error': True,
                'message': 'No data provided'
            }), 400
        
        user_id = data.get('user_id')
        
        if not user_id:
            return jsonify({
                'error': True,
                'message': 'user_id is required'
            }), 400
        
        # Get MongoDB connection
        client = MongoClient(current_app.config['MONGO_URI'])
        db = client.earlycare
        
        # Fetch user email from database
        user = User.get_user_by_id(db, user_id)
        if not user or not user.get('email'):
            return jsonify({
                'error': True,
                'message': 'User not found or email not available'
            }), 404
        
        user_email = user.get('email')
        
        # Generate and send PDF
        success, message = generate_and_send_precaution_pdf(
            user_email=user_email,
            user_id=user_id,
            precaution_data=data
        )
        
        if success:
            return jsonify({
                'success': True,
                'message': message
            }), 200
        else:
            return jsonify({
                'error': True,
                'message': message
            }), 500
    
    except Exception as e:
        return jsonify({
            'error': True,
            'message': f'Error generating PDF: {str(e)}'
        }), 500


if __name__ == '__main__':
    print("\n" + "="*70)
    print("Starting EarlyCare API Server on http://0.0.0.0:5000")
    print("="*70 + "\n")
    app.run(debug=app.config['DEBUG'], host='0.0.0.0', port=5000)
