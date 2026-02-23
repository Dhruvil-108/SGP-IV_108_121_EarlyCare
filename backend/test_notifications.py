"""
Test script to verify notification endpoint functionality
"""
import requests
import json

BASE_URL = "http://localhost:5000/api"

print("="*80)
print("TESTING NOTIFICATION ENDPOINT")
print("="*80)

# Step 1: Login as user to get token
print("\n1. Logging in as user (dhruvil.soni108@gmail.com)...")
login_data = {
    "email": "dhruvil.soni108@gmail.com",
    "password": "Dhruvil@108"  # Try common password
}

print("   Trying password: Dhruvil@108")
try:
    login_response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    print(f"   Status: {login_response.status_code}")
    
    if login_response.status_code == 200:
        login_result = login_response.json()
        token = login_result.get('token')
        user_info = login_result.get('user', {})
        print(f"   ✓ Login successful!")
        print(f"   User: {user_info.get('name')} ({user_info.get('email')})")
        print(f"   Token: {token[:30]}...")
        
        # Step 2: Fetch notifications
        print("\n2. Fetching notifications...")
        headers = {"Authorization": f"Bearer {token}"}
        notif_response = requests.get(f"{BASE_URL}/auth/notifications?limit=10", headers=headers)
        print(f"   Status: {notif_response.status_code}")
        
        if notif_response.status_code == 200:
            notif_result = notif_response.json()
            notifications = notif_result.get('notifications', [])
            total = notif_result.get('total', 0)
            
            print(f"   ✓ Notifications fetched successfully!")
            print(f"   Total notifications: {total}")
            print(f"   Returned: {len(notifications)}")
            
            if notifications:
                print("\n" + "="*80)
                print("NOTIFICATIONS:")
                print("="*80)
                for i, notif in enumerate(notifications, 1):
                    print(f"\n{i}. Notification ID: {notif.get('id')}")
                    print(f"   Title: {notif.get('title', 'N/A')}")
                    print(f"   Message: {notif.get('message')}")
                    print(f"   Type: {notif.get('type')}")
                    print(f"   Priority: {notif.get('priority', 'N/A')}")
                    print(f"   Read: {notif.get('read')}")
                    print(f"   Created: {notif.get('created_at')}")
                    print("-"*80)
            else:
                print("   ⚠ No notifications found for this user!")
        else:
            print(f"   ✗ Failed to fetch notifications!")
            print(f"   Error: {notif_response.json()}")
    else:
        print(f"   ✗ Login failed!")
        print(f"   Error: {login_response.json()}")

except requests.exceptions.ConnectionError:
    print("   ✗ Connection Error! Is the backend running on port 5000?")
except Exception as e:
    print(f"   ✗ Error: {str(e)}")

print("\n" + "="*80)
