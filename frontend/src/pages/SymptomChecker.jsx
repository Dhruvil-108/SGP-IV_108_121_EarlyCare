import React, { useState } from 'react';

const getUrgencyClasses = (color) => {
  if (color === 'red') return 'bg-red-100 text-red-800 border-red-200';
  if (color === 'yellow') return 'bg-yellow-100 text-yellow-800 border-yellow-200';
  return 'bg-green-100 text-green-800 border-green-200';
};

const getLikelihoodClasses = (likelihood) => {
  const value = (likelihood || '').toLowerCase();
  if (value === 'rare') return 'bg-red-100 text-red-700';
  if (value === 'possible') return 'bg-yellow-100 text-yellow-700';
  return 'bg-green-100 text-green-700';
};

function SymptomChecker() {
  const [userInput, setUserInput] = useState('');
  const [conversationHistory, setConversationHistory] = useState([]);
  const [agentResult, setAgentResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sendMessage = async (message) => {
    const trimmed = (message || '').trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('http://localhost:5000/api/symptom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: conversationHistory,
        }),
      });

      const data = await res.json();
      const updatedHistory = [
        ...conversationHistory,
        { role: 'user', content: trimmed },
        { role: 'assistant', content: JSON.stringify(data) },
      ];

      setConversationHistory(updatedHistory);
      setAgentResult(data);
      setUserInput('');
    } catch {
      setError('Could not connect to Symptom Agent. Please try again.');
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
        <div className="glass-card p-6 mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">🩺 Symptom Checker</h1>
          <p className="text-sm text-slate-500 mt-2">Chat with your dedicated AI symptom assistant.</p>
        </div>

        <div className="glass-card p-6">
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {conversationHistory.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={`rounded-lg px-3 py-2 text-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-100 text-blue-900 ml-auto max-w-[85%]'
                    : 'bg-slate-100 text-slate-800 mr-auto max-w-[85%]'
                }`}
              >
                {msg.role === 'assistant' ? 'Agent response received.' : msg.content}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
            <input
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Describe your symptoms..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!userInput.trim() || loading}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending...' : 'Send'}
            </button>
          </form>

          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
        </div>

        {agentResult && !agentResult.error && (
          <div className="glass-card p-6 mt-6 space-y-4">
            <div className={`border rounded-lg px-4 py-3 font-semibold ${getUrgencyClasses(agentResult.urgency?.color)}`}>
              {agentResult.urgency?.label || 'Urgency not available'}
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Follow-up Questions</h2>
              <div className="flex flex-wrap gap-2">
                {(agentResult.followup_questions || []).map((question, index) => (
                  <button
                    key={`${question}-${index}`}
                    type="button"
                    onClick={() => setUserInput(question)}
                    className="px-3 py-1.5 rounded-full text-sm bg-slate-100 hover:bg-slate-200 text-slate-800"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Possible Conditions</h2>
              <div className="space-y-2">
                {(agentResult.possible_conditions || []).map((condition, index) => (
                  <div key={`${condition.name || 'condition'}-${index}`} className="border rounded-lg p-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-900 dark:text-white">{condition.name}</p>
                      <span className={`text-xs px-2 py-1 rounded-full ${getLikelihoodClasses(condition.likelihood)}`}>
                        {condition.likelihood}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{condition.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-emerald-50 border border-emerald-100 p-3">
              <p className="text-sm text-emerald-800">
                <span className="font-semibold">Self-care tip: </span>
                {agentResult.self_care_tip}
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Follow-up Actions</h2>
              <div className="flex flex-wrap gap-2">
                {(agentResult.followup_actions || []).map((action, index) => (
                  <button
                    key={`${action}-${index}`}
                    type="button"
                    onClick={() => setUserInput(action)}
                    className="px-3 py-1.5 rounded-full text-sm bg-blue-100 hover:bg-blue-200 text-blue-800"
                  >
                    {action}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs italic text-slate-500">{agentResult.disclaimer}</p>
          </div>
        )}

        {agentResult?.error && (
          <div className="glass-card p-6 mt-6">
            <p className="text-sm text-red-600">Agent returned a non-JSON response.</p>
            <pre className="text-xs mt-2 whitespace-pre-wrap break-words text-slate-700">{agentResult.raw}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

export default SymptomChecker;
