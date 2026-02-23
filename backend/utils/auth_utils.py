import jwt
from functools import wraps
from flask import request, jsonify, current_app
from datetime import datetime, timedelta
import bcrypt
import re

# Password validation
def validate_password(password):
    """
    Validate password strength:
    - Minimum 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"
    
    if not re.search(r'[A-Z]', password):
        return False, "Password must contain at least one uppercase letter"
    
    if not re.search(r'[a-z]', password):
        return False, "Password must contain at least one lowercase letter"
    
    if not re.search(r'\d', password):
        return False, "Password must contain at least one digit"
    
    return True, "Password is valid"

# Email validation
def validate_email(email):
    """Validate email format"""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

# Password hashing
def hash_password(password):
    """Hash password using bcrypt"""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password, hashed_password):
    """Verify password against hash"""
    return bcrypt.checkpw(password.encode('utf-8'), hashed_password.encode('utf-8'))

# JWT token generation
def generate_tokens(user_id):
    """Generate access and refresh tokens"""
    access_token = jwt.encode(
        {
            'user_id': str(user_id),
            'exp': datetime.utcnow() + timedelta(hours=24),
            'iat': datetime.utcnow()
        },
        current_app.config['JWT_SECRET_KEY'],
        algorithm='HS256'
    )
    
    refresh_token = jwt.encode(
        {
            'user_id': str(user_id),
            'exp': datetime.utcnow() + timedelta(days=30),
            'iat': datetime.utcnow()
        },
        current_app.config['JWT_SECRET_KEY'],
        algorithm='HS256'
    )
    
    return access_token, refresh_token

# Token verification
def verify_token(token):
    """Verify JWT token"""
    try:
        payload = jwt.decode(
            token,
            current_app.config['JWT_SECRET_KEY'],
            algorithms=['HS256']
        )
        return payload, None
    except jwt.ExpiredSignatureError:
        return None, 'Token has expired'
    except jwt.InvalidTokenError:
        return None, 'Invalid token'

# Decorator for protected routes
def token_required(f):
    """Decorator to protect routes with JWT"""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        print(f"\n{'='*60}")
        print(f"Checking authorization for: {request.path}")
        print(f"{'='*60}")
        
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            print(f"Authorization header found: {auth_header[:50]}...")
            try:
                token = auth_header.split(" ")[1]
                print(f"Token extracted successfully")
            except IndexError:
                print(f"ERROR: Invalid authorization header format")
                return jsonify({'error': 'Invalid authorization header'}), 401
        else:
            print(f"ERROR: No Authorization header in request")
        
        if not token:
            print(f"ERROR: Authorization token is missing")
            return jsonify({'error': 'Authorization token is missing'}), 401
        
        payload, error = verify_token(token)
        if error:
            print(f"ERROR: Token verification failed: {error}")
            return jsonify({'error': error}), 401
        
        request.user_id = payload['user_id']
        print(f"✓ Authorization successful for user: {request.user_id}")
        return f(*args, **kwargs)
    
    return decorated
    
    return decorated


# ==================== OTP / PASSWORD RESET UTILITIES ====================

import random
import string
from datetime import datetime, timedelta
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os

def generate_otp(length=6):
    """Generate a random numeric OTP"""
    return ''.join(random.choices(string.digits, k=length))


def store_otp(db, email, otp, expiry_minutes=10):
    """Store OTP in database with expiry time"""
    expiry_time = datetime.utcnow() + timedelta(minutes=expiry_minutes)
    
    # Upsert OTP record
    db.password_resets.update_one(
        {'email': email.lower()},
        {
            '$set': {
                'email': email.lower(),
                'otp': otp,
                'created_at': datetime.utcnow(),
                'expires_at': expiry_time,
                'attempts': 0
            }
        },
        upsert=True
    )
    return True


def verify_otp(db, email, otp):
    """Verify OTP from database"""
    record = db.password_resets.find_one({'email': email.lower()})
    
    if not record:
        return False, 'No password reset request found for this email'
    
    # Check if expired
    if datetime.utcnow() > record.get('expires_at', datetime.utcnow()):
        db.password_resets.delete_one({'email': email.lower()})
        return False, 'OTP has expired. Please request a new one.'
    
    # Check attempts (max 5)
    if record.get('attempts', 0) >= 5:
        db.password_resets.delete_one({'email': email.lower()})
        return False, 'Too many failed attempts. Please request a new OTP.'
    
    # Verify OTP
    if record.get('otp') != otp:
        db.password_resets.update_one(
            {'email': email.lower()},
            {'$inc': {'attempts': 1}}
        )
        return False, 'Invalid OTP. Please try again.'
    
    return True, 'OTP verified successfully'


def send_otp_email(to_email, otp, user_name='User'):
    """
    Send OTP via email using SMTP.
    Configure these environment variables:
    - SMTP_HOST (default: smtp.gmail.com)
    - SMTP_PORT (default: 587)
    - SMTP_EMAIL (your email address)
    - SMTP_PASSWORD (your email app password)
    """
    try:
        smtp_host = os.getenv('SMTP_HOST', 'smtp.gmail.com')
        smtp_port = int(os.getenv('SMTP_PORT', 587))
        smtp_email = os.getenv('SMTP_EMAIL', '')
        smtp_password = os.getenv('SMTP_PASSWORD', '')
        
        if not smtp_email or not smtp_password:
            print("[WARNING] SMTP credentials not configured. OTP email not sent.")
            print(f"[DEV MODE] OTP for {to_email}: {otp}")
            return False
        
        # Create email message
        msg = MIMEMultipart('alternative')
        msg['Subject'] = 'EarlyCare - Password Reset Verification Code'
        msg['From'] = f'EarlyCare <{smtp_email}>'
        msg['To'] = to_email
        
        # Plain text version
        text = f"""
Hello {user_name},

You have requested to reset your password for your EarlyCare account.

Your verification code is: {otp}

This code will expire in 10 minutes.

If you did not request this password reset, please ignore this email or contact support if you have concerns.

Best regards,
The EarlyCare Team
        """
        
        # HTML version
        html = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f0f9ff; margin: 0; padding: 20px;">
    <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 28px;">🏥 EarlyCare</h1>
            <p style="color: #e0f2fe; margin: 10px 0 0 0;">Preventive Healthcare Platform</p>
        </div>
        <div style="padding: 30px;">
            <h2 style="color: #0f172a; margin-top: 0;">Hello {user_name},</h2>
            <p style="color: #475569; line-height: 1.6;">You have requested to reset your password. Use the verification code below:</p>
            <div style="background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border: 2px solid #0ea5e9; border-radius: 12px; padding: 20px; text-align: center; margin: 25px 0;">
                <p style="color: #64748b; margin: 0 0 10px 0; font-size: 14px;">Your Verification Code</p>
                <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #0284c7; font-family: monospace;">{otp}</div>
            </div>
            <p style="color: #ef4444; font-size: 14px; text-align: center;">⏱️ This code expires in 10 minutes</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 25px 0;">
            <p style="color: #64748b; font-size: 13px; line-height: 1.5;">If you did not request this password reset, please ignore this email or contact support if you have concerns.</p>
        </div>
        <div style="background: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="color: #94a3b8; font-size: 12px; margin: 0;">© 2026 EarlyCare. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
        """
        
        msg.attach(MIMEText(text, 'plain'))
        msg.attach(MIMEText(html, 'html'))
        
        # Send email
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_email, smtp_password)
            server.send_message(msg)
        
        print(f"OTP email sent successfully to {to_email}")
        return True
        
    except Exception as e:
        print(f"Failed to send OTP email: {str(e)}")
        print(f"[DEV MODE] OTP for {to_email}: {otp}")
        return False


def send_otp_sms(phone_number, otp):
    """
    Send OTP via SMS using Twilio.
    Configure these environment variables:
    - TWILIO_ACCOUNT_SID (your Twilio account SID)
    - TWILIO_AUTH_TOKEN (your Twilio auth token)
    - TWILIO_PHONE_NUMBER (your Twilio phone number)
    """
    try:
        account_sid = os.getenv('TWILIO_ACCOUNT_SID', '')
        auth_token = os.getenv('TWILIO_AUTH_TOKEN', '')
        twilio_phone = os.getenv('TWILIO_PHONE_NUMBER', '')
        
        if not account_sid or not auth_token or not twilio_phone:
            print("[WARNING] Twilio credentials not configured. OTP SMS not sent.")
            print(f"[DEV MODE] OTP for {phone_number}: {otp}")
            return False
        
        # Import Twilio client
        from twilio.rest import Client
        
        client = Client(account_sid, auth_token)
        
        message = client.messages.create(
            body=f"Your EarlyCare verification code is: {otp}. This code expires in 10 minutes. Do not share this code with anyone.",
            from_=twilio_phone,
            to=phone_number
        )
        
        print(f"OTP SMS sent successfully to {phone_number}. SID: {message.sid}")
        return True
        
    except ImportError:
        print("[WARNING] Twilio library not installed. Run: pip install twilio")
        print(f"[DEV MODE] OTP for {phone_number}: {otp}")
        return False
    except Exception as e:
        print(f"Failed to send OTP SMS: {str(e)}")
        print(f"[DEV MODE] OTP for {phone_number}: {otp}")
        return False


def validate_phone_number(phone):
    """Validate phone number format (basic validation)"""
    # Remove spaces, dashes, and parentheses
    cleaned = re.sub(r'[\s\-\(\)]', '', phone)
    # Check if it starts with + and has 10-15 digits
    if re.match(r'^\+?[1-9]\d{9,14}$', cleaned):
        return True, cleaned
    return False, None
