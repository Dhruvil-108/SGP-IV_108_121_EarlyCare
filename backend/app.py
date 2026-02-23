from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import get_config
import os

# Initialize Flask app
app = Flask(__name__)
app.url_map.strict_slashes = False  # Allow URLs with or without trailing slash

# Load configuration
config = get_config()
app.config.from_object(config)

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
CORS(app, resources={r"/api/*": cors_config})
print(f"CORS Enabled for: {cors_config['origins']}")

# Initialize JWT
jwt = JWTManager(app)
print("JWT Initialized")

# Create upload folder if it doesn't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
print(f"Upload folder ready: {app.config['UPLOAD_FOLDER']}")

# Register blueprints
from routes.auth_routes import auth_bp
from routes.report_routes import report_bp
from routes.risk_routes import risk_bp
from routes.analytics_routes import analytics_bp
from routes.admin_routes import admin_bp

app.register_blueprint(auth_bp, url_prefix='/api/auth')
print("✓ Registered: /api/auth")
app.register_blueprint(report_bp, url_prefix='/api/reports')
print("✓ Registered: /api/reports")
app.register_blueprint(risk_bp, url_prefix='/api/risk')
print("✓ Registered: /api/risk")
app.register_blueprint(analytics_bp, url_prefix='/api/analytics')
print("✓ Registered: /api/analytics")
app.register_blueprint(admin_bp, url_prefix='/api/admin')
print("✓ Registered: /api/admin")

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
    print(f"✓ Response: {response.status_code} for {request.method} {request.path}\n")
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
            'health': '/api/health'
        }
    }), 200

if __name__ == '__main__':
    print("\n" + "="*70)
    print("Starting EarlyCare API Server on http://0.0.0.0:5000")
    print("="*70 + "\n")
    app.run(debug=app.config['DEBUG'], host='0.0.0.0', port=5000)
