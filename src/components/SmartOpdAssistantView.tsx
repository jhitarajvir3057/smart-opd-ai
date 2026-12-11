import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Send, Trash2, ShieldAlert, Loader2, MessageSquare, Copy, Check } from 'lucide-react';
import type { ChatMessage, OpdAnalyticsSummary } from '../types/opd';

interface SmartOpdAssistantViewProps {
  messages: ChatMessage[];
  isLoading: boolean;
  analytics: OpdAnalyticsSummary;
  onSendMessage: (message: string) => void;
  onClearChat: () => void;
}

export const SmartOpdAssistantView: React.FC<SmartOpdAssistantViewProps> = ({
  messages,
  isLoading,
  analytics,
  onSendMessage,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const submitMessage = () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard API unavailable in restricted iframe contexts
    }
  };

  return (
    <section
      aria-label="SmartOPD AI Open Assistant Chat"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-[calc(100vh-10.5rem)] min-h-[580px] max-w-5xl mx-auto"
    >
      {/* Assistant Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            SmartOPD AI — Intelligent Hospital OPD Assistant
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ask any question freely · Grounded in Aarogya Multispeciality Hospital KB &amp;{' '}
            <span className="font-mono tabular-nums">{analytics.totalVisits} OPD visit records</span>
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Chat</span>
          </button>
        )}
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-10">
            <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-teal-700 mb-4">
              <MessageSquare className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">
              Ask Any Question in Your Own Words
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Type any question below — about Aarogya Multispeciality Hospital OPD timings or
              departments, specific Visit IDs (like <span className="font-mono">OPD169</span>),
              waiting-time bottlenecks, queue estimates, custom what-if math, or general OPD
              management strategies. You can ask in English, Hindi, or Hinglish.
            </p>
            <div className="mt-6 pt-4 border-t border-slate-100 w-full text-xs text-slate-500 flex items-center justify-center gap-2">
              <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span>
                Clinical safety guardrail active: never diagnoses, recommends medicines, or makes
                unauthorised queue changes.
              </span>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5 px-1">
                <span className="font-medium text-slate-700">
                  {msg.role === 'user' ? 'You' : 'SmartOPD AI'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
                {msg.role === 'assistant' && !msg.isError && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      aria-label="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
              <div
                className={`max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-teal-700 text-white'
                    : msg.isError
                      ? 'bg-red-50 border border-red-200 text-red-800'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <div className="space-y-2.5 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-slate-900 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_code]:font-mono [&_code]:text-xs [&_code]:bg-slate-200/70 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_p]:leading-relaxed">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5 px-1">
              <span className="font-medium text-slate-700">SmartOPD AI</span>
              <span aria-hidden="true">·</span>
              <span>Thinking</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-600 inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-teal-700" aria-hidden="true" />
              <span>Preparing answer...</span>
            </div>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Free-Form Input Composer */}
      <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white rounded-b-lg">
        <div className="flex items-end gap-3">
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Type any question here... (Press Enter to send, Shift+Enter for a new line)"
            aria-label="Ask SmartOPD AI any question"
            className="flex-1 resize-none px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={isLoading || input.trim().length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 h-[44px] text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </div>
      </form>
    </section>
  );
};
