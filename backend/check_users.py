"""
Script to identify or create an admin user for messaging tests
"""
import os
import sys
sys.path.insert(0, '/mnt/c/Users/DHRUVIL/OneDrive/Documents/SGP-IV_Backup/backend')

from pymongo import MongoClient
from bson.objectid import ObjectId

# Connect to MongoDB
client = MongoClient('mongodb://localhost:27017/')
db = client['earlycare_db']
users_collection = db['users']

# Find all users
print("Existing users in database:")
print("-" * 60)
users = list(users_collection.find({}, {'_id': 1, 'name': 1, 'email': 1, 'role': 1}))

if not users:
    print("No users found in database")
else:
    for user in users:
        print(f"ID: {user['_id']}")
        print(f"   Name: {user.get('name', 'N/A')}")
        print(f"   Email: {user.get('email', 'N/A')}")
        print(f"   Role: {user.get('role', 'user')}")
        print()

# Check for admin users
admin_users = list(users_collection.find({'role': 'admin'}, {'_id': 1, 'name': 1, 'email': 1}))
print("-" * 60)
if admin_users:
    print(f"\nFound {len(admin_users)} admin user(s):")
    for admin in admin_users:
        print(f"Admin ID: {admin['_id']}")
        print(f"Admin Email: {admin.get('email', 'N/A')}")
else:
    print("\nNo admin users found. Create one to test messaging.")

print("\nTo use MessagesPage, copy an admin ID above and paste it in the 'Enter Admin ID' field")
