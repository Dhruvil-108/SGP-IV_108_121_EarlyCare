/**
 * ActivityFeed Component
 * ======================
 * Displays recent system activities in a timeline format.
 * 
 * Features:
 * - Color-coded activity types
 * - Relative timestamps
 * - User attribution
 * - Activity type icons
 */

import React from 'react';
import {
  ArrowUpTrayIcon,
  ArrowRightOnRectangleIcon,
  ChartBarIcon,
  UserPlusIcon,
  DocumentCheckIcon
} from '@heroicons/react/24/outline';

/**
 * Get icon and color for activity type
 */
const getActivityStyle = (type) => {
  const styles = {
    upload: {
      icon: ArrowUpTrayIcon,
      color: 'bg-emerald-100 text-emerald-600',
      label: 'Report Upload'
    },
    login: {
      icon: ArrowRightOnRectangleIcon,
      color: 'bg-teal-100 text-teal-600',
      label: 'User Login'
    },
    prediction: {
      icon: ChartBarIcon,
      color: 'bg-green-100 text-green-600',
      label: 'Risk Prediction'
    },
    registration: {
      icon: UserPlusIcon,
      color: 'bg-emerald-100 text-emerald-600',
      label: 'New Registration'
    },
    assessment: {
      icon: DocumentCheckIcon,
      color: 'bg-lime-100 text-lime-600',
      label: 'Assessment Saved'
    }
  };

  return styles[type] || {
    icon: DocumentCheckIcon,
    color: 'bg-gray-100 text-gray-600',
    label: type || 'Activity'
  };
};

/**
 * Format timestamp to relative time
 */
const formatRelativeTime = (timestamp) => {
  if (!timestamp) return 'Unknown time';
  
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  
  return date.toLocaleDateString();
};

/**
 * @param {Object} props
 * @param {Array} props.activities - Array of activity objects
 * @param {boolean} props.loading - Loading state
 * @param {number} props.maxItems - Maximum items to display
 */
const ActivityFeed = ({ activities = [], loading = false, maxItems = 10 }) => {
  // Show loading skeleton
  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-start space-x-3 animate-pulse">
              <div className="w-10 h-10 bg-gray-200 rounded-full" />
              <div className="flex-1">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Show empty state
  if (!activities.length) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
        <div className="text-center py-8">
          <DocumentCheckIcon className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">No recent activities</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
      
      <div className="flow-root">
        <ul className="-mb-8">
          {activities.slice(0, maxItems).map((activity, index) => {
            const style = getActivityStyle(activity.activity_type);
            const Icon = style.icon;
            const isLast = index === Math.min(activities.length, maxItems) - 1;

            return (
              <li key={activity._id || index}>
                <div className="relative pb-8">
                  {/* Connecting line */}
                  {!isLast && (
                    <span
                      className="absolute top-5 left-5 -ml-px h-full w-0.5 bg-emerald-100"
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative flex items-start space-x-3">
                    {/* Activity icon */}
                    <div className={`relative p-2 rounded-full ${style.color} shadow-sm`}>
                      <Icon className="h-5 w-5" />
                    </div>

                    {/* Activity content */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm">
                        <span className="font-medium text-gray-900">
                          {activity.user_name || 'Unknown User'}
                        </span>
                        <span className="text-gray-500 ml-1">
                          {style.label.toLowerCase()}
                        </span>
                      </div>
                      
                      {/* Activity details */}
                      {activity.details && Object.keys(activity.details).length > 0 && (
                        <p className="mt-0.5 text-sm text-gray-500">
                          {activity.details.filename && `File: ${activity.details.filename}`}
                          {activity.details.disease_type && `Type: ${activity.details.disease_type}`}
                        </p>
                      )}
                      
                      {/* Timestamp */}
                      <p className="mt-1 text-xs text-gray-400">
                        {formatRelativeTime(activity.timestamp)}
                      </p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default ActivityFeed;
