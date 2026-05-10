"""
Script to create test users for messaging system testing
"""
import os
import sys
sys.path.insert(0, '/mnt/c/Users/DHRUVIL/OneDrive/Documents/SGP-IV_Backup/backend')

from pymongo import MongoClient
from bson.objectid import ObjectId
from datetime import datetime
import hashlib

# Connect to MongoDB
client = MongoClient('mongodb://localhost:27017/')
db = client['earlycare_db']
users_collection = db['users']

# Hash password function (same as in backend)
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

# Create test regular user
test_user = {
    'name': 'Test User',
    'email': 'testuser@example.com',
    'password': hash_password('testuser123'),
    'age': 30,
    'gender': 'M',
    'role': 'user',
    'status': 'active',
    'created_at': datetime.utcnow(),
    'updated_at': datetime.utcnow()
}

# Create test admin user
test_admin = {
    'name': 'Admin User',
    'email': 'admin@example.com',
    'password': hash_password('admin123'),
    'age': 40,
    'gender': 'M',
    'role': 'admin',
    'status': 'active',
    'created_at': datetime.utcnow(),
    'updated_at': datetime.utcnow()
}

print("Creating test users for messaging system...")
print("-" * 60)

# Insert users
try:
    user_result = users_collection.insert_one(test_user)
    print(f"✓ Test User created")
    print(f"  ID: {user_result.inserted_id}")
    print(f"  Email: {test_user['email']}")
    print(f"  Password: testuser123")
    print()
    
    admin_result = users_collection.insert_one(test_admin)
    print(f"✓ Admin User created")
    print(f"  ID: {admin_result.inserted_id}")
    print(f"  Email: {test_admin['email']}")
    print(f"  Password: admin123")
    print()
    
    print("-" * 60)
    print("\nSetup for messaging test:")
    print(f"1. Log in as test user (testuser@example.com / testuser123)")
    print(f"2. Click the '+' button in Messages to start conversation")
    print(f"3. Enter Admin ID: {admin_result.inserted_id}")
    print(f"4. Send 'hi' message to admin")
    print(f"\nOr log in as admin (admin@example.com / admin123) to check messages")
    
except Exception as e:
    print(f"Error creating users: {e}")
