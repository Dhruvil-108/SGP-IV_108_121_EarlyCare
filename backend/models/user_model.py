"""
User Model for MongoDB
"""
from datetime import datetime
from bson.objectid import ObjectId

class User:
    """
    User Model
    ----------
    Handles user data operations including CRUD and role management.
    
    User Roles:
    - 'user': Regular user (default)
    - 'admin': Administrator with elevated privileges
    
    User Statuses:
    - 'active': Account is active and can login
    - 'inactive': Account exists but is not actively used
    - 'suspended': Temporarily disabled by admin
    - 'deactivated': Permanently disabled
    """
    
    # Valid roles and statuses for validation
    VALID_ROLES = ['user', 'admin']
    VALID_STATUSES = ['active', 'inactive', 'suspended', 'deactivated']
    
    @staticmethod
    def create_user(db, name, email, password_hash, age=None, gender=None, role='user'):
        """
        Create a new user.
        
        Args:
            db: MongoDB database connection
            name: User's full name
            email: User's email address
            password_hash: Hashed password
            age: User's age (optional)
            gender: User's gender (optional)
            role: User role - 'user' or 'admin' (default: 'user')
        
        Returns:
            ObjectId: ID of the created user
        """
        user_data = {
            'name': name,
            'email': email,
            'password': password_hash,
            'age': age,
            'gender': gender,
            'role': role if role in User.VALID_ROLES else 'user',
            'status': 'active',  # New users are active by default
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow(),
            'last_login': None,
            'login_count': 0,
            'reports_count': 0
        }
        
        result = db.users.insert_one(user_data)
        return result.inserted_id
    
    @staticmethod
    def get_user_by_email(db, email):
        """Get user by email"""
        return db.users.find_one({'email': email})
    
    @staticmethod
    def get_user_by_id(db, user_id):
        """Get user by ID"""
        return db.users.find_one({'_id': ObjectId(user_id)})
    
    @staticmethod
    def update_user(db, user_id, update_data):
        """Update user"""
        update_data['updated_at'] = datetime.utcnow()
        result = db.users.update_one(
            {'_id': ObjectId(user_id)},
            {'$set': update_data}
        )
        return result.modified_count > 0
    
    @staticmethod
    def email_exists(db, email):
        """Check if email exists"""
        return db.users.find_one({'email': email}) is not None
    
    @staticmethod
    def update_last_login(db, user_id):
        """
        Update user's last login timestamp and increment login count.
        Called after successful authentication.
        
        Args:
            db: MongoDB database connection
            user_id: User's ObjectId
        """
        db.users.update_one(
            {'_id': ObjectId(user_id)},
            {
                '$set': {'last_login': datetime.utcnow()},
                '$inc': {'login_count': 1}
            }
        )
    
    @staticmethod
    def is_admin(db, user_id):
        """
        Check if user has admin role.
        
        Args:
            db: MongoDB database connection
            user_id: User's ObjectId
        
        Returns:
            bool: True if user is admin, False otherwise
        """
        user = db.users.find_one({'_id': ObjectId(user_id)})
        return user and user.get('role') == 'admin'
    
    @staticmethod
    def can_login(db, user_id):
        """
        Check if user account is allowed to login.
        Suspended and deactivated accounts cannot login.
        
        Args:
            db: MongoDB database connection
            user_id: User's ObjectId
        
        Returns:
            tuple: (can_login: bool, message: str)
        """
        user = db.users.find_one({'_id': ObjectId(user_id)})
        if not user:
            return False, 'User not found'
        
        status = user.get('status', 'active')
        if status == 'suspended':
            return False, 'Account has been suspended. Please contact support.'
        if status == 'deactivated':
            return False, 'Account has been deactivated.'
        
        return True, 'OK'
    
    @staticmethod
    def get_all_users(db, skip=0, limit=20, role=None, status=None):
        """
        Get all users with optional filtering.
        
        Args:
            db: MongoDB database connection
            skip: Number of documents to skip (pagination)
            limit: Maximum documents to return
            role: Filter by role (optional)
            status: Filter by status (optional)
        
        Returns:
            list: List of user documents
        """
        query = {}
        if role:
            query['role'] = role
        if status:
            query['status'] = status
        
        return list(db.users.find(query).skip(skip).limit(limit))


class Report:
    """Report model"""
    
    @staticmethod
    def create_report(db, user_id, filename, test_name, test_date, extracted_data, disease_type=None, file_url=None):
        """Create a new report"""
        print(f"\n{'='*70}")
        print(f"Creating report in database")
        print(f"{'='*70}")
        print(f"User ID: {user_id}")
        print(f"Filename: {filename}")
        print(f"Test Name: {test_name}")
        print(f"Test Date: {test_date}")
        print(f"Disease Type: {disease_type}")
        print(f"File URL: {file_url}")
        print(f"Extracted Data Keys: {list(extracted_data.keys())}")
        
        # Extract parameters from report_data
        parameters = extracted_data.get('parameters', {})
        risk_predictions = extracted_data.get('risk_predictions', {})
        
        print(f"Parameters Count: {len(parameters)}")
        print(f"Risk Predictions: {list(risk_predictions.keys())}")
        
        report_data = {
            'user_id': ObjectId(user_id),
            'filename': filename,
            'test_name': test_name,
            'test_date': test_date,
            'disease_type': disease_type,
            'parameters': parameters,
            'risk_predictions': risk_predictions,
            'report_data': extracted_data,
            'file_url': file_url,
            'upload_date': datetime.utcnow(),
            'created_at': datetime.utcnow(),
            'is_processed': True
        }
        
        print(f"Report data structure: {list(report_data.keys())}")
        
        result = db.reports.insert_one(report_data)
        
        print(f"✓ Report inserted with ID: {result.inserted_id}")
        
        # Update user report count
        user_update = db.users.update_one(
            {'_id': ObjectId(user_id)},
            {'$inc': {'reports_count': 1}}
        )
        
        print(f"✓ User report count updated: {user_update.modified_count} documents")
        print(f"{'='*70}\n")
        
        return result.inserted_id
    
    @staticmethod
    def get_user_reports(db, user_id):
        """Get all reports for a user"""
        return list(db.reports.find({'user_id': ObjectId(user_id)}).sort('upload_date', -1))
    
    @staticmethod
    def get_report_by_id(db, report_id, user_id=None):
        """Get report by ID"""
        query = {'_id': ObjectId(report_id)}
        if user_id:
            query['user_id'] = ObjectId(user_id)
        
        return db.reports.find_one(query)
    
    @staticmethod
    def delete_report(db, report_id, user_id):
        """Delete a report"""
        result = db.reports.delete_one({
            '_id': ObjectId(report_id),
            'user_id': ObjectId(user_id)
        })
        
        if result.deleted_count > 0:
            db.users.update_one(
                {'_id': ObjectId(user_id)},
                {'$inc': {'reports_count': -1}}
            )
        
        return result.deleted_count > 0
