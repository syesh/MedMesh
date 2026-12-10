import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, RotateCcw, Send, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { runAssistantQuery } from '../intelligence/assistant';

const QUICK_PROMPTS = [
  'What should I prioritize for my role?',
  'Which medicines are most likely to run out?',
  'Why is Medicine X at risk?',
  'What medicines should be redistributed?',
  'How is our 2–8°C cold-chain inventory?',
  'How does the current simulation affect stockouts?',
  'Can Norepinephrine be resolved through redistribution?',
  'Compare Facility A and Facility B',
];

export function AssistantPage() {
  const { state, analytics, user, simulation, isSimulationActive, resetCounter } = useApp();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      payload: runAssistantQuery('What should I prioritize for my role?', state, analytics, {
        user,
        simulation,
      }),
    },
  ]);

  const endRef = useRef(null);

  // Keep welcome context fresh whenever persona switches or demo resets
  useEffect(() => {
    setMessages([
      {
        id: `welcome-${user?.id || 'anon'}-${resetCounter}`,
        sender: 'assistant',
        payload: runAssistantQuery('What should I prioritize for my role?', state, analytics, {
          user,
          simulation,
        }),
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, resetCounter]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const submitQuestion = (questionText) => {
    const clean = (questionText || '').trim();
    if (!clean) return;
    const lastAssistant = [...messages].reverse().find((m) => m.sender === 'assistant');
    const result = runAssistantQuery(clean, state, analytics, {
      user,
      simulation,
      lastTopic: lastAssistant?.payload?.topic || null,
    });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: clean },
      { id: `a-${Date.now() + 1}`, sender: 'assistant', payload: result },
    ]);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitQuestion(input);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-[520px] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>
            Live supply intelligence
            {user ? ` · ${user.role}` : ''}
          </span>
          {isSimulationActive && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              Simulating: {simulation.name}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            setMessages([
              {
                id: `reset-${Date.now()}`,
                sender: 'assistant',
                payload: runAssistantQuery('What should I prioritize for my role?', state, analytics, {
                  user,
                  simulation,
                }),
              },
            ])
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="mm-card flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Prompt Suggestions */}
        <div className="flex gap-2 overflow-x-auto border-b border-slate-100 bg-[#F7F9FB]/80 px-4 py-3">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => submitQuestion(prompt)}
              className="shrink-0 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 transition hover:border-teal-400 hover:text-teal-700"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {messages.map((msg) => {
            if (msg.sender === 'user') {
              return (
                <div key={msg.id} className="flex justify-end gap-2.5">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0B192C] px-4 py-2.5 text-sm text-white sm:max-w-lg">
                    {msg.text}
                  </div>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-xs font-semibold text-navy-900">
                    {user?.avatarInitials || <User className="h-4 w-4" />}
                  </div>
                </div>
              );
            }

            const p = msg.payload;
            return (
              <div key={msg.id} className="flex items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
                  <Bot className="h-[18px] w-[18px]" aria-hidden="true" />
                </div>
                <div className="min-w-0 max-w-full flex-1 space-y-3.5 rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white p-5 sm:max-w-3xl sm:p-6">
                  <div>
                    <h2 className="text-base font-bold text-navy-900">{p.headline}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{p.answer}</p>
                  </div>

                  {p.metrics && p.metrics.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {p.metrics.map((m) => (
                        <div key={m.label} className="rounded-lg bg-[#F7F9FB] p-2.5">
                          <p className="text-[10px] font-medium text-slate-500">{m.label}</p>
                          <p
                            className={`mt-0.5 text-sm font-bold tabular-nums ${
                              m.tone === 'critical'
                                ? 'text-rose-600'
                                : m.tone === 'positive'
                                  ? 'text-teal-700'
                                  : 'text-navy-900'
                            }`}
                          >
                            {m.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {p.table && p.table.rows.length > 0 && (
                    <div className="mm-table-region rounded-lg border border-slate-100">
                      <table className="text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 bg-[#F7F9FB] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            {p.table.headers.map((h) => (
                              <th key={h} scope="col" className="px-3.5 py-2.5">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {p.table.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className={`px-3 py-2 ${cIdx === 0 ? 'font-medium text-navy-900' : 'text-slate-600'}`}>
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {p.actions && p.actions.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {p.actions.map((act) => (
                        <Link
                          key={act.label}
                          to={act.path}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                        >
                          <span>{act.label}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(input);
          }}
          className="border-t border-slate-100 bg-[#F7F9FB]/80 p-3 sm:p-4"
        >
          <div className="flex items-center gap-2">
            <label htmlFor="assistant-query" className="sr-only">
              Ask MedMesh Assistant
            </label>
            <input
              id="assistant-query"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about shortages, Medicine X, expiry risks, or compare Facility A and B..."
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send question"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
