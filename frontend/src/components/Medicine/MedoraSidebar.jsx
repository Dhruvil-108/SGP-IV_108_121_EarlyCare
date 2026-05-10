import React, { useRef, useState, useEffect } from 'react';
import { ChevronRight, Send, X, Zap } from 'lucide-react';
import { chatbotAPI } from '../../services/api';

const MEDORA_QUESTIONS = [
  'Explain a medicine',
  'Compare medicines',
  'Side effects',
];

export default function MedoraSidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'I am Medora, your medicine knowledge expert. I can explain medicines, compare them, and provide information about side effects. Please note: I do not prescribe medicines. Consult a doctor for personal medical advice.',
    },
  ]);
  const [query, setQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);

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
      const response = await chatbotAPI.sendMedoraQuery(text);
      const medicineText = response?.data?.response || 'I can help with medicine information. Please try again.';
      setMessages((current) => [...current, { role: 'assistant', content: medicineText }]);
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
      {/* Sidebar Toggle Button (if sidebar is closed) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed right-5 top-20 z-[119] w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 transition-all duration-200 flex items-center justify-center group"
          title="Open Medora medicine expert"
          aria-label="Open Medora"
        >
          <Zap className="w-6 h-6" />
          <span className="absolute right-full mr-3 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
            Medora
          </span>
        </button>
      )}

      {/* Sidebar Panel */}
      {isOpen && (
        <div className="fixed right-5 top-5 z-[120] w-[360px] max-w-[calc(100vw-2rem)] h-[calc(100vh-2.5rem)] max-h-[600px] glass-card shadow-2xl overflow-hidden flex flex-col rounded-2xl">
          {/* Header */}
          <div className="px-4 py-4 border-b border-slate-200/70 dark:border-white/10 bg-gradient-to-r from-purple-500/10 to-pink-500/10 dark:from-purple-900/30 dark:to-pink-900/30 backdrop-blur-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-pink-500/20 flex-shrink-0">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Medora</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Medicine Expert</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
              aria-label="Close Medora"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gradient-to-b from-white/60 to-slate-50/70 dark:from-slate-950/40 dark:to-slate-900/40">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed shadow-sm ${
                    message.role === 'user'
                      ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 rounded-2xl px-3 py-2 text-sm shadow-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce" />
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-slate-200/70 dark:border-white/10 p-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
            <div className="flex flex-wrap gap-2 mb-3">
              {MEDORA_QUESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => sendMessage(item)}
                  className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:hover:bg-purple-900/60 transition-colors"
                  disabled={isSending}
                >
                  {item}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ask Medora..."
                className="input-field h-10 text-sm flex-1"
                disabled={isSending}
              />
              <button
                type="submit"
                disabled={!query.trim() || isSending}
                className="w-10 h-10 rounded-lg inline-flex items-center justify-center bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-pink-500/20 transition-all duration-200 hover:shadow-xl hover:shadow-pink-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Disclaimer */}
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 italic">
              Please consult a doctor for personal medical advice.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
