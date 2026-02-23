import React from 'react';
import UserProfile from '../components/Profile/UserProfile';

function Profile() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <UserProfile />
      </div>
    </div>
  );
}

export default Profile;
