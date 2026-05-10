import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader } from 'lucide-react';
import { chatbotAPI } from '../services/api';

function MedoraPage() {
  const [userInput, setUserInput] = useState('');
  const [conversationHistory, setConversationHistory] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am Medora, your medicine knowledge expert. I can explain medicines, compare them, provide information about side effects, and discuss usage. Please note: I do not prescribe medicines. Always consult a doctor for personal medical advice.',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const responseEndRef = useRef(null);

  // Auto-scroll to latest response
  useEffect(() => {
    if (responseEndRef.current) {
      responseEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [conversationHistory, loading]);

  const sendMessage = async (message) => {
    const trimmed = (message || '').trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError('');

    try {
      // Add user message to history
      const updatedHistory = [
        ...conversationHistory,
        { role: 'user', content: trimmed },
      ];
      setConversationHistory(updatedHistory);
      setUserInput('');

      // Call Medora API
      const response = await chatbotAPI.sendMedoraQuery(trimmed);
      const medicineText =
        response?.data?.response ||
        'I can help with medicine information. Please try again.';

      // Add assistant response
      setConversationHistory((prev) => [
        ...prev,
        { role: 'assistant', content: medicineText },
      ]);
    } catch {
      setError('Could not connect to Medora Agent. Please try again.');
      setConversationHistory((prev) =>
        prev.slice(0, -1) // Remove the user message if API fails
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(userInput);
  };

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header Card */}
        <div className="glass-card p-6 mb-6 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border border-purple-200/50 dark:border-purple-700/50">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-lg shadow-md">
              💊
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Medora – Medicine Expert
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Ask about medicines, comparisons, side effects, and usage. I do not prescribe – consult a doctor for personal advice.
              </p>
            </div>
          </div>
        </div>

        {/* Chat Interface */}
        <div className="glass-card p-6">
          {/* Messages Container */}
          <div className="space-y-4 max-h-96 overflow-y-auto mb-4 pr-2">
            {conversationHistory.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[85%] shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl px-4 py-3 border border-slate-200 dark:border-slate-700 flex items-center gap-2">
                  <Loader className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Medora is thinking...</span>
                </div>
              </div>
            )}

            <div ref={responseEndRef} />
          </div>

          {/* Input Form */}
          <form onSubmit={handleSubmit} className="flex gap-3 mt-4">
            <input
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Ask Medora about any medicine..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-4 py-3 text-sm placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-purple-400"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!userInput.trim() || loading}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-purple-500/30 flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>

          {/* Error Message */}
          {error && (
            <div className="mt-3 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-700/50 rounded-lg text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Disclaimer */}
          <div className="mt-4 p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200/50 dark:border-purple-700/50 rounded-lg">
            <p className="text-xs text-purple-700 dark:text-purple-300 italic">
              ⚕️ <strong>Important:</strong> I do not prescribe medicines. For personal medical advice, prescriptions, or treatment plans, please consult a qualified healthcare professional.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MedoraPage;
