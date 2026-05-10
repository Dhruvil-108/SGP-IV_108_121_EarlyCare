import React, { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Minimize2, Send, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { chatbotAPI } from '../../services/api';

const SUGGESTED_QUESTIONS = [
  'How to upload report?',
  'Check my risk prediction',
  'View trends',
];

const initialMessages = [
  {
    role: 'assistant',
    content: 'I can help with EarlyCare features, report upload steps, comparison pages, health alerts, and general health awareness.',
  },
];

export default function ElitaChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);
  const [messages, setMessages] = useState(initialMessages);
  const [query, setQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [user, setUser] = useState(null);
  const messagesEndRef = useRef(null);
  const popupTimeoutRef = useRef(null);

  // Load user data
  useEffect(() => {
    const userName = localStorage.getItem('userName') || 'there';
    const userEmail = localStorage.getItem('userEmail');
    const userId = localStorage.getItem('userId');
    
    setUser({
      name: userName,
      email: userEmail,
      id: userId,
    });
  }, []);

  // Hover handler for greeting popup
  const handleMouseEnter = () => {
    if (!hasHovered) {
      console.log('First hover detected, showing popup');
      setShowPopup(true);
      setHasHovered(true);

      // Clear any existing timeout
      if (popupTimeoutRef.current) {
        clearTimeout(popupTimeoutRef.current);
      }

      // Auto-hide after 15 seconds
      popupTimeoutRef.current = setTimeout(() => {
        console.log('Popup timeout - hiding popup');
        setShowPopup(false);
      }, 15000);
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (popupTimeoutRef.current) {
        clearTimeout(popupTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!messagesEndRef.current) return;
    messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isOpen]);

  const sendMessage = async (messageText) => {
    const text = (messageText || '').trim();
    if (!text || isSending) return;

    const userMessage = { role: 'user', content: text };
    setMessages((current) => [...current, userMessage]);
    setQuery('');
    setIsSending(true);

    try {
      const response = await chatbotAPI.sendQuery(text);
      const assistantText = response?.data?.response || 'I can help with EarlyCare features and general health awareness.';
      setMessages((current) => [...current, { role: 'assistant', content: assistantText }]);
    } catch (error) {
      const fallback = error?.response?.data?.response
        || 'I am having trouble connecting right now. Please try again in a moment.';
      setMessages((current) => [...current, { role: 'assistant', content: fallback }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(query);
  };

  return (
    <>
      {/* Chat button with hover greeting popup */}
      <div
        className="fixed bottom-6 right-6 z-[120]"
        onMouseEnter={handleMouseEnter}
      >
        <AnimatePresence mode="wait">
          {showPopup && user && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="absolute bottom-20 right-0 w-72"
            >
              {/* Floating Animation */}
              <motion.div
                animate={{ y: [0, -4, 0] }}
                transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                className="relative"
              >
                {/* Premium Glassmorphism Card */}
                <div className="backdrop-blur-xl bg-white/85 dark:bg-slate-900/85 border border-white/30 dark:border-white/10 shadow-2xl rounded-2xl p-4 overflow-hidden">
                  {/* Gradient glow background */}
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-400/10 to-indigo-400/10 dark:from-blue-500/5 dark:to-indigo-500/5 pointer-events-none" />

                  <div className="relative flex items-start gap-3">
                    {/* Avatar with Gradient */}
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-blue-500/40 flex-shrink-0">
                      E
                    </div>

                    {/* Text Content */}
                    <div className="flex-1 pt-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                        Hi {user.name},
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        I am Elita. Need any help?
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tail Arrow */}
                <div className="absolute bottom-[-5px] right-4 w-3 h-3 bg-white/85 dark:bg-slate-900/85 rotate-45 border-r border-b border-white/30 dark:border-white/10 backdrop-blur-xl" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chat Button */}
        <motion.button
          onClick={() => setIsOpen(!isOpen)}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          initial={false}
          className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-xl shadow-blue-500/30 hover:shadow-2xl hover:shadow-blue-500/50 transition-shadow duration-300 flex items-center justify-center"
          title="Chat with Elita"
        >
          <MessageCircle className="w-6 h-6" />
        </motion.button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="w-[352px] max-w-[calc(100vw-1rem)] h-[440px] max-h-[calc(100vh-5rem)] glass-card shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/20 flex-shrink-0">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Elita</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Your Health Assistant</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Minimize Elita chatbot"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-3 bg-gradient-to-b from-white/60 to-slate-50/70 dark:from-slate-950/40 dark:to-slate-900/40">
              <AnimatePresence>
                {messages.map((message, index) => (
                  <motion.div
                    key={`${message.role}-${index}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed shadow-sm ${
                        message.role === 'user'
                          ? 'bg-brand-gradient text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                      }`}
                    >
                      {message.content}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {isSending && (
                <div className="flex justify-start">
                  <div className="bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 rounded-2xl px-3 py-2 text-sm shadow-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" />
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-slate-200/70 dark:border-white/10 p-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
              <div className="flex flex-wrap gap-2 mb-3">
                {SUGGESTED_QUESTIONS.map((item, idx) => (
                  <motion.button
                    key={item}
                    type="button"
                    onClick={() => sendMessage(item)}
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors"
                    disabled={isSending}
                  >
                    {item}
                  </motion.button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Ask Elita..."
                  className="input-field h-11 text-sm flex-1"
                  disabled={isSending}
                />
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  disabled={!query.trim() || isSending}
                  className="w-11 h-11 rounded-xl inline-flex items-center justify-center bg-brand-gradient text-white shadow-lg shadow-blue-500/20 transition-all duration-200 hover:shadow-xl hover:shadow-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </form>
            </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}