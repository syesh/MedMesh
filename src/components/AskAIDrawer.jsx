import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Send, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { runAssistantQuery } from '../intelligence/assistant';

const DRAWER_PROMPTS = [
  'What should I prioritize for my role?',
  'Why is Medicine X at risk?',
  'What medicines should be redistributed right now?',
  'How is our 2–8°C cold-chain inventory?',
  'Which batches are approaching expiry?',
];

/**
 * Accessible slide-over Ask MedMesh AI Drawer built on native <dialog> (Modern Web Guidance).
 * Uses showModal(), closedby="any" with pointer-bounds light-dismiss fallback, and live context.
 */
export function AskAIDrawer({ open, onClose }) {
  const { state, analytics, user, simulation, isSimulationActive, resetCounter } = useApp();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const feedEndRef = useRef(null);
  const titleId = useId();
  const inputId = useId();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    setMessages([]);
    setInput('');
  }, [resetCounter, user?.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose?.();
    };

    let pressedOutside = false;
    const isOutside = (e) => {
      if (e.target !== dialog) return false;
      if (e.clientX === 0 && e.clientY === 0) return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('close', handleClose);
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      }
    };
  }, [onClose]);

  useEffect(() => {
    if (messages.length > 0) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  const liveSnapshot = useMemo(
    () => runAssistantQuery('What should I prioritize for my role?', state, analytics, { user, simulation }),
    [state, analytics, user, simulation]
  );

  const handleAsk = (questionText) => {
    const clean = (questionText || '').trim();
    if (!clean) return;
    const lastAssistant = [...messages].reverse().find((m) => m.sender === 'assistant');
    const payload = runAssistantQuery(clean, state, analytics, {
      user,
      simulation,
      lastTopic: lastAssistant?.payload?.topic || null,
    });
    setMessages((prev) => [
      ...prev,
      { id: `du-${Date.now()}`, sender: 'user', text: clean },
      { id: `da-${Date.now() + 1}`, sender: 'assistant', payload },
    ]);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleAsk(input);
    }
  };

  const handleActionClick = (path) => {
    dialogRef.current?.close();
    navigate(path);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className="mm-drawer-right"
    >
      {open && (
        <div className="flex h-full flex-col bg-white text-slate-900">
          {/* Branded Navy Header */}
          <div className="flex items-center justify-between gap-3 bg-[#0B192C] px-5 py-4 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 id={titleId} className="truncate text-sm font-bold text-white">
                  Ask MedMesh AI
                </h1>
                <p className="truncate text-[11px] text-slate-300">
                  {user ? `${user.role}` : 'Live Decision Intelligence'}
                  {isSimulationActive ? ` · Sim ${simulation.demandMultiplier.toFixed(1)}x` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close AI Assistant"
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Preset Prompts */}
          <div className="border-b border-slate-100 bg-[#F7F9FB] px-4 py-3">
            <div className="flex flex-wrap gap-1.5">
              {DRAWER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleAsk(q)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-medium text-navy-900 transition hover:border-teal-500 hover:text-teal-700"
                >
                  <Sparkles className="h-3 w-3 shrink-0 text-teal-600" aria-hidden="true" />
                  <span>{q}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Live Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-[#F7F9FB]/70 p-4">
            {/* Live Context Briefing Card */}
            <div className="space-y-2.5 rounded-xl border border-teal-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Live Contextual Briefing
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                  Index {analytics.kpis.networkResilienceIndex}/100
                </span>
              </div>
              <p className="text-sm font-bold text-navy-900">{liveSnapshot.headline}</p>
              <p className="text-[13px] leading-relaxed text-slate-600">{liveSnapshot.answer}</p>
              {liveSnapshot.actions && liveSnapshot.actions.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {liveSnapshot.actions.slice(0, 2).map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      onClick={() => handleActionClick(act.path)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {messages.map((msg) =>
              msg.sender === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0B192C] px-3.5 py-2.5 text-xs font-medium text-white">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs"
                >
                  <p className="text-sm font-bold text-navy-900">{msg.payload.headline}</p>
                  <p className="text-[13px] leading-relaxed text-slate-600">{msg.payload.answer}</p>

                  {msg.payload.metrics && msg.payload.metrics.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {msg.payload.metrics.slice(0, 4).map((m) => (
                        <div key={m.label} className="rounded-lg bg-[#F7F9FB] p-2">
                          <p className="text-[10px] text-slate-500">{m.label}</p>
                          <p
                            className={`text-xs font-bold tabular-nums ${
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

                  {msg.payload.actions && msg.payload.actions.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {msg.payload.actions.map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => handleActionClick(act.path)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                        >
                          <span>{act.label}</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
            <div ref={feedEndRef} />
          </div>

          {/* Footer Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200/80 bg-white p-3.5"
          >
            <label htmlFor={inputId} className="sr-only">
              Ask MedMesh AI a question
            </label>
            <input
              id={inputId}
              type="text"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about Medicine X, cold-chain, expiry, simulation..."
              className="flex-1 rounded-xl border border-slate-200 bg-[#F7F9FB] px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send question"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-700 disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}
