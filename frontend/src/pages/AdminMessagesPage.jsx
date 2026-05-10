import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams } from 'react-router-dom';
import {
  Send,
  Loader,
  MessageCircle,
  Mail,
  User,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  MessageSquare
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const AdminMessagesPage = () => {
  const { userId: initialUserId } = useParams();
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(initialUserId || null);
  const [selectedUserInfo, setSelectedUserInfo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const messagesEndRef = useRef(null);

  const token = localStorage.getItem('token');
  const adminId = localStorage.getItem('user_id');

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/messages/admin/conversations`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUsers(data.users || []);

        // Auto-select first user if exists
        if (data.users && data.users.length > 0 && !selectedUserId) {
          setSelectedUserId(data.users[0].user_id);
        }
      } else {
        throw new Error('Failed to fetch users');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserMessages = async (userId) => {
    if (!userId) return;

    try {
      const response = await fetch(
        `${API_BASE}/messages/admin/${userId}/conversation?page=1&page_size=50`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
        setSelectedUserInfo(data.user);
        setError('');
      } else {
        throw new Error('Failed to fetch messages');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching messages:', err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!messageText.trim() || !selectedUserId) {
      return;
    }

    try {
      setSending(true);

      const response = await fetch(`${API_BASE}/messages/send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          receiver_id: selectedUserId,
          message: messageText
        })
      });

      if (response.ok) {
        setMessageText('');
        fetchUserMessages(selectedUserId);
        fetchUsers();
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to send message');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (selectedUserId) {
      fetchUserMessages(selectedUserId);
      setMobileOpen(false);
    }
  }, [selectedUserId]);

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="h-screen flex flex-col md:flex-row overflow-hidden">
        {/* Users List - Desktop */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className={`w-full md:w-96 bg-gray-900 border-r border-gray-800 flex flex-col hidden md:flex`}
        >
          <div className="p-4 border-b border-gray-800">
            <h2 className="text-xl font-bold text-white">All Conversations</h2>
            <p className="text-sm text-gray-400 mt-1">{users.length} user{users.length !== 1 ? 's' : ''}</p>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader className="w-6 h-6 text-purple-500 animate-spin" />
              </div>
            ) : users.length === 0 ? (
              <div className="p-4 text-center text-gray-400">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No conversations yet</p>
              </div>
            ) : (
              users.map((user) => (
                <motion.button
                  key={user.user_id}
                  whileHover={{ backgroundColor: 'rgba(139, 92, 246, 0.1)' }}
                  onClick={() => setSelectedUserId(user.user_id)}
                  className={`w-full p-4 text-left border-b border-gray-800 transition ${
                    selectedUserId === user.user_id
                      ? 'bg-purple-600 bg-opacity-20 border-purple-500'
                      : 'hover:bg-gray-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white truncate">{user.name}</p>
                      <p className="text-xs text-gray-400 truncate">{user.email}</p>
                      <p className="text-xs text-gray-500 truncate mt-1">
                        {user.message_count} message{user.message_count !== 1 ? 's' : ''}
                      </p>
                    </div>
                    {user.unread_count > 0 && (
                      <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full flex-shrink-0">
                        {user.unread_count}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    {formatTime(user.last_message_time)}
                  </p>
                </motion.button>
              ))
            )}
          </div>
        </motion.div>

        {/* Chat Area */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex-1 flex flex-col bg-gray-950"
        >
          {/* Header */}
          <div className="bg-gray-900 border-b border-gray-800 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden text-white"
              >
                {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>

              {selectedUserInfo ? (
                <>
                  <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">{selectedUserInfo.name}</p>
                    <p className="text-xs text-gray-400">{selectedUserInfo.email}</p>
                  </div>
                </>
              ) : (
                <p className="text-gray-400">Select a user</p>
              )}
            </div>
          </div>

          {/* Messages */}
          {selectedUserId ? (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <MessageSquare className="w-12 h-12 mx-auto text-gray-700 mb-3" />
                      <p className="text-gray-400">No messages yet</p>
                      <p className="text-gray-500 text-sm mt-1">Start by sending a message</p>
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${msg.sender_id === adminId ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                          msg.sender_id === adminId
                            ? 'bg-purple-600 text-white rounded-br-none'
                            : 'bg-gray-800 text-gray-100 rounded-bl-none'
                        }`}
                      >
                        {msg.sender_id !== adminId && (
                          <p className="text-xs opacity-75 mb-1">
                            {msg.sender_id === selectedUserId ? 'User' : 'Admin'}
                          </p>
                        )}
                        <p className="text-sm">{msg.message}</p>
                        <div
                          className={`text-xs mt-1 flex items-center gap-1 ${
                            msg.sender_id === adminId ? 'text-purple-200' : 'text-gray-500'
                          }`}
                        >
                          <span>{formatTime(msg.timestamp)}</span>
                          {msg.sender_id === adminId && msg.read && (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="bg-gray-900 border-t border-gray-800 p-4">
                {error && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-red-900 bg-opacity-30 border border-red-700 text-red-200 p-3 rounded-lg mb-3 text-sm"
                  >
                    {error}
                  </motion.div>
                )}

                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Type a message..."
                    disabled={sending}
                    className="flex-1 bg-gray-800 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-purple-500 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {sending ? (
                      <Loader className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <AlertCircle className="w-12 h-12 mx-auto text-gray-700 mb-3" />
                <p className="text-gray-400">Select a user to start messaging</p>
              </div>
            </div>
          )}
        </motion.div>

        {/* Mobile Users Overlay */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, x: -100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              className="absolute inset-0 z-40 md:hidden"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="absolute inset-0 bg-black bg-opacity-50"
              />
              <motion.div
                initial={{ x: -400 }}
                animate={{ x: 0 }}
                exit={{ x: -400 }}
                className="absolute inset-y-0 left-0 w-80 bg-gray-900 border-r border-gray-800 flex flex-col z-40"
              >
                <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-white">Conversations</h2>
                  <button
                    onClick={() => setMobileOpen(false)}
                    className="text-gray-400 hover:text-white"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {users.map((user) => (
                    <motion.button
                      key={user.user_id}
                      onClick={() => setSelectedUserId(user.user_id)}
                      className={`w-full p-4 text-left border-b border-gray-800 transition ${
                        selectedUserId === user.user_id
                          ? 'bg-purple-600 bg-opacity-20'
                          : 'hover:bg-gray-800'
                      }`}
                    >
                      <p className="font-semibold text-white truncate">{user.name}</p>
                      <p className="text-xs text-gray-400 truncate">{user.email}</p>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AdminMessagesPage;
