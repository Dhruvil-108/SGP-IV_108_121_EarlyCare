import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Loader,
  MessageCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  Plus
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const MessagesPage = () => {
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showAdminInput, setShowAdminInput] = useState(false);
  const [adminId, setAdminId] = useState('');
  const messagesEndRef = useRef(null);

  const token = localStorage.getItem('token');
  const userId = localStorage.getItem('user_id');

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/messages/conversations/list`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setConversations(data.conversations || []);
        // Auto-select first conversation if exists
        if (data.conversations && data.conversations.length > 0 && !selectedConversation) {
          setSelectedConversation(data.conversations[0].partner_id);
        }
      } else {
        throw new Error('Failed to fetch conversations');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (partnerId) => {
    if (!partnerId) return;

    try {
      const response = await fetch(`${API_BASE}/messages/${partnerId}?page=1&page_size=50`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
        setError('');
      } else {
        throw new Error('Failed to fetch messages');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error fetching messages:', err);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await fetch(`${API_BASE}/messages/unread/count`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUnreadCount(data.unread_count);
      }
    } catch (err) {
      console.error('Error fetching unread count:', err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!messageText.trim() || !selectedConversation) {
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
          receiver_id: selectedConversation,
          message: messageText
        })
      });

      if (response.ok) {
        setMessageText('');
        // Fetch updated messages
        fetchMessages(selectedConversation);
        // Refresh conversations to update timestamps
        fetchConversations();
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

  const handleStartConversationWithAdmin = async () => {
    if (!adminId.trim()) {
      setError('Please enter admin ID');
      return;
    }

    setSelectedConversation(adminId);
    setShowAdminInput(false);
    setAdminId('');
    // Fetch messages with the admin
    fetchMessages(adminId);
  };

  useEffect(() => {
    fetchConversations();
    fetchUnreadCount();

    // Refresh messages every 3 seconds
    const interval = setInterval(() => {
      if (selectedConversation) {
        fetchMessages(selectedConversation);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedConversation) {
      fetchMessages(selectedConversation);
      setMobileOpen(false);
    }
  }, [selectedConversation]);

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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-slate-50 to-blue-50">
      <div className="h-screen flex flex-col md:flex-row overflow-hidden">
        {/* Conversations List - Desktop */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className={`w-full md:w-96 bg-white border-r border-blue-200 flex flex-col hidden md:flex`}
        >
          <div className="p-4 border-b border-blue-200 bg-gradient-to-r from-blue-50 to-slate-50">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xl font-bold text-slate-900">Messages</h2>
              <button
                onClick={() => setShowAdminInput(!showAdminInput)}
                className="p-2 hover:bg-blue-100 rounded-lg text-blue-600 transition"
                title="Start new conversation"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {unreadCount > 0 && (
              <p className="text-sm text-blue-600 mt-1">
                {unreadCount} unread message{unreadCount !== 1 ? 's' : ''}
              </p>
            )}
          </div>

          {/* Admin Input Form */}
          {showAdminInput && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-blue-50 border-b border-blue-200 p-4"
            >
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Enter Admin ID
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Admin user ID"
                  className="flex-1 px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
                <button
                  onClick={handleStartConversationWithAdmin}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-slate-900 rounded-lg font-medium text-sm transition"
                >
                  Start
                </button>
              </div>
            </motion.div>
          )}


          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader className="w-6 h-6 text-blue-500 animate-spin" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-4 text-center text-slate-600">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No conversations yet</p>
              </div>
            ) : (
              conversations.map((conv) => (
                <motion.button
                  key={conv.partner_id}
                  whileHover={{ backgroundColor: 'rgba(59, 130, 246, 0.1)' }}
                  onClick={() => setSelectedConversation(conv.partner_id)}
                  className={`w-full p-4 text-left border-b border-blue-200 transition ${
                    selectedConversation === conv.partner_id
                      ? 'bg-blue-600 bg-opacity-20 border-blue-300'
                      : 'hover:bg-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-slate-900 truncate">Admin</p>
                      <p className="text-sm text-slate-600 truncate mt-1">
                        {conv.last_message}
                      </p>
                    </div>
                    {conv.unread_count > 0 && (
                      <span className="bg-red-600 text-slate-900 text-xs font-bold px-2 py-1 rounded-full ml-2">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    {formatTime(conv.last_message_time)}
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
          className="flex-1 flex flex-col bg-white"
        >
          {/* Header */}
          <div className="bg-white border-b border-blue-200 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden text-slate-700"
              >
                {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
              {selectedConversation && (
                <>
                  <MessageCircle className="w-6 h-6 text-blue-500" />
                  <div>
                    <p className="font-semibold text-slate-900">Admin Support</p>
                    <p className="text-xs text-slate-600">Online</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Messages */}
          {selectedConversation ? (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <MessageCircle className="w-12 h-12 mx-auto text-blue-300 mb-3" />
                      <p className="text-slate-600">Start a conversation</p>
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${msg.sender_id === userId ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                          msg.sender_id === userId
                            ? 'bg-blue-600 text-slate-900 rounded-br-none'
                            : 'bg-slate-200 text-slate-900 rounded-bl-none'
                        }`}
                      >
                        <p className="text-sm">{msg.message}</p>
                        <div
                          className={`text-xs mt-1 flex items-center gap-1 ${
                            msg.sender_id === userId ? 'text-blue-200' : 'text-slate-500'
                          }`}
                        >
                          <span>{formatTime(msg.timestamp)}</span>
                          {msg.sender_id === userId && msg.read && (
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
              <div className="bg-white border-t border-blue-200 p-4">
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
                    className="flex-1 bg-slate-200 text-slate-900 px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-slate-900 rounded-lg font-medium transition disabled:opacity-50 flex items-center gap-2"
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
                <AlertCircle className="w-12 h-12 mx-auto text-blue-300 mb-3" />
                <p className="text-slate-600">Select a conversation or create a new one</p>
              </div>
            </div>
          )}
        </motion.div>

        {/* Mobile Conversations Overlay */}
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
                className="absolute inset-y-0 left-0 w-80 bg-white border-r border-blue-200 flex flex-col z-40"
              >
                <div className="p-4 border-b border-blue-200 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">Messages</h2>
                  <button
                    onClick={() => setMobileOpen(false)}
                    className="text-slate-600 hover:text-slate-900"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {conversations.map((conv) => (
                    <motion.button
                      key={conv.partner_id}
                      onClick={() => setSelectedConversation(conv.partner_id)}
                      className={`w-full p-4 text-left border-b border-blue-200 transition ${
                        selectedConversation === conv.partner_id
                          ? 'bg-blue-600 bg-opacity-20'
                          : 'hover:bg-slate-200'
                      }`}
                    >
                      <p className="font-semibold text-slate-900 truncate">Admin</p>
                      <p className="text-sm text-slate-600 truncate mt-1">
                        {conv.last_message}
                      </p>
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

export default MessagesPage;
