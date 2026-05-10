import React, { useState } from 'react';

function DoctorFinder() {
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
      const res = await fetch('http://localhost:5000/api/doctor', {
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
      setError('Could not connect to Doctor Finder Agent. Please try again.');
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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">🏥 Doctor Finder</h1>
          <p className="text-sm text-slate-500 mt-2">Chat with your dedicated AI doctor finder.</p>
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
              placeholder="Describe your concern..."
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
          <div className="glass-card p-6 mt-6 text-sm text-slate-700 dark:text-slate-300 space-y-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                {agentResult.specialty_icon} {agentResult.specialty}
              </h2>
              <p className="text-slate-500 mt-1">{agentResult.why}</p>
            </div>

            <div>
              <p className="font-semibold">What to expect:</p>
              <ul className="list-disc list-inside mt-1 space-y-1">
                {(agentResult.what_to_expect || []).map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-semibold">Questions to ask:</p>
              <ol className="list-decimal list-inside mt-1 space-y-1">
                {(agentResult.questions_to_ask || []).map((question, index) => (
                  <li key={`${question}-${index}`}>{question}</li>
                ))}
              </ol>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg">
                <tbody>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <td className="py-2 px-3 font-medium">GP</td>
                    <td className="py-2 px-3">{agentResult.cost_estimate?.gp}</td>
                  </tr>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <td className="py-2 px-3 font-medium">Specialist</td>
                    <td className="py-2 px-3">{agentResult.cost_estimate?.specialist}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium">Note</td>
                    <td className="py-2 px-3">{agentResult.cost_estimate?.note}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-100 p-3">
              <p className="text-amber-800">{agentResult.booking_tip}</p>
            </div>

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

export default DoctorFinder;
