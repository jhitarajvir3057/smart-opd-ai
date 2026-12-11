import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  MessageSquareText,
  SlidersHorizontal,
  Table2,
  BookOpenCheck,
  Menu,
  X,
} from 'lucide-react';
import { OverviewDashboard } from './components/OverviewDashboard';
import { SmartOpdAssistantView } from './components/SmartOpdAssistantView';
import { WaitSimulatorView } from './components/WaitSimulatorView';
import { DatasetExplorerView } from './components/DatasetExplorerView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import {
  computeOpdAnalytics,
  extractQueryRelevantContext,
  parseOpdCsv,
  serializeAnalyticsForAI,
} from './utils/opdAnalytics';
import type { ChatMessage, OpdVisit } from './types/opd';

type NavTab = 'overview' | 'assistant' | 'simulator' | 'dataset' | 'kb';

const NAV_ITEMS: { id: NavTab; label: string; breadcrumb: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'OPD Overview', breadcrumb: 'Overview & Bottlenecks', icon: LayoutDashboard },
  { id: 'assistant', label: 'SmartOPD AI', breadcrumb: 'Intelligent Hospital OPD Assistant', icon: MessageSquareText },
  { id: 'simulator', label: 'Wait Simulator', breadcrumb: 'Queue Estimator & What-If Model', icon: SlidersHorizontal },
  { id: 'dataset', label: 'OPD Dataset', breadcrumb: 'Visit Records & CSV Upload', icon: Table2 },
  { id: 'kb', label: 'Hospital KB', breadcrumb: 'Approved Hospital Knowledge Base', icon: BookOpenCheck },
];

const DEFAULT_DATASET_URL = '/assets/aistudio/SmartOPD_Synthetic_Visits_13f41ba3';
const DEFAULT_DATASET_LABEL = 'SmartOPD_Synthetic_Visits (Default 500 Visits)';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [visits, setVisits] = useState<OpdVisit[]>([]);
  const [datasetLabel, setDatasetLabel] = useState<string>(DEFAULT_DATASET_LABEL);
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);
  const [datasetLoading, setDatasetLoading] = useState<boolean>(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState<boolean>(false);

  const loadDefaultDataset = useCallback(async () => {
    setDatasetLoading(true);
    setDatasetError(null);
    setUploadError(null);
    try {
      const res = await fetch(DEFAULT_DATASET_URL);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const csvText = await res.text();
      const parsed = parseOpdCsv(csvText);
      if (parsed.visits.length === 0) {
        throw new Error(parsed.errors[0] || 'No valid OPD records found in dataset.');
      }
      setVisits(parsed.visits);
      setDatasetLabel(DEFAULT_DATASET_LABEL);
      setIsCustomDataset(false);
    } catch {
      try {
        const apiRes = await fetch('/api/dataset/default');
        if (!apiRes.ok) throw new Error('Unable to load default dataset.');
        const csvText = await apiRes.text();
        const parsed = parseOpdCsv(csvText);
        setVisits(parsed.visits);
        setDatasetLabel(DEFAULT_DATASET_LABEL);
        setIsCustomDataset(false);
      } catch (err) {
        setDatasetError(
          err instanceof Error ? err.message : 'Failed to load default OPD dataset.'
        );
      }
    } finally {
      setDatasetLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDefaultDataset();
  }, [loadDefaultDataset]);

  const analytics = useMemo(
    () => computeOpdAnalytics(visits, datasetLabel),
    [visits, datasetLabel]
  );

  const analyticsContextString = useMemo(
    () => serializeAnalyticsForAI(analytics),
    [analytics]
  );

  const handleUploadCsv = useCallback((csvText: string, fileName: string) => {
    setUploadError(null);
    const parsed = parseOpdCsv(csvText);
    if (parsed.visits.length === 0) {
      setUploadError(
        parsed.errors[0] || 'Could not parse any valid OPD rows from the uploaded CSV.'
      );
      return;
    }
    setVisits(parsed.visits);
    setDatasetLabel(`${fileName} (${parsed.visits.length} Visits)`);
    setIsCustomDataset(true);
  }, []);

  const handleSendMessage = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        content: text,
        timestamp: formatTimeNow(),
      };

      const historyPayload = messages
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, content: m.content }));

      const queryContext = extractQueryRelevantContext(visits, text);

      setMessages((prev) => [...prev, userMsg]);
      setChatLoading(true);

      try {
        const res = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            analyticsContext: analyticsContextString,
            queryContext,
          }),
        });

        const data = (await res.json()) as { reply?: string; error?: string };

        if (!res.ok || !data.reply) {
          throw new Error(data.error || `Server error (${res.status})`);
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: 'assistant',
          content: data.reply,
          timestamp: formatTimeNow(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        const errorMsg: ChatMessage = {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? `SmartOPD AI could not complete your request: ${err.message}`
              : 'SmartOPD AI encountered a connection error. Please try again.',
          timestamp: formatTimeNow(),
          isError: true,
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setChatLoading(false);
      }
    },
    [messages, analyticsContextString, visits]
  );

  const handleRunAiPrompt = useCallback(
    (prompt: string) => {
      setActiveTab('assistant');
      setMobileMenuOpen(false);
      void handleSendMessage(prompt);
    },
    [handleSendMessage]
  );

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-left focus:outline-none cursor-pointer"
          >
            <span className="text-lg font-bold tracking-tight text-slate-900 block leading-none">
              SmartOPD AI
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-800">Aarogya Multispeciality Hospital</div>
          <div>OPD Hours: 09:00 AM – 04:00 PM</div>
          <div className="font-mono tabular-nums text-slate-500">
            {visits.length} visits in active dataset
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-xs bg-white h-full border-r border-slate-200 flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-slate-900">SmartOPD AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      isActive ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header — Contextual Breadcrumb + Single Primary CTA */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Aarogya OPD Operations
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNav.breadcrumb}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'assistant' ? (
              <button
                type="button"
                onClick={() => setActiveTab('assistant')}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ask SmartOPD AI
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('dataset')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage Dataset
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {datasetLoading ? (
            <div className="space-y-6" aria-busy="true">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((k) => (
                  <div
                    key={k}
                    className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : datasetError ? (
            <div className="bg-white border border-red-200 rounded-lg p-6 max-w-xl">
              <h2 className="text-base font-semibold text-red-800">
                Unable to Load OPD Dataset
              </h2>
              <p className="mt-1 text-sm text-slate-600">{datasetError}</p>
              <button
                type="button"
                onClick={loadDefaultDataset}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
              >
                Retry Loading Dataset
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewDashboard
                  analytics={analytics}
                  onRunAiPrompt={handleRunAiPrompt}
                  onNavigateTab={setActiveTab}
                />
              )}
              {activeTab === 'assistant' && (
                <SmartOpdAssistantView
                  messages={messages}
                  isLoading={chatLoading}
                  analytics={analytics}
                  onSendMessage={handleSendMessage}
                  onClearChat={() => setMessages([])}
                />
              )}
              {activeTab === 'simulator' && (
                <WaitSimulatorView analytics={analytics} onRunAiPrompt={handleRunAiPrompt} />
              )}
              {activeTab === 'dataset' && (
                <DatasetExplorerView
                  visits={visits}
                  datasetLabel={datasetLabel}
                  isCustomDataset={isCustomDataset}
                  uploadError={uploadError}
                  onUploadCsv={handleUploadCsv}
                  onResetDefault={loadDefaultDataset}
                />
              )}
              {activeTab === 'kb' && <KnowledgeBaseView onRunAiPrompt={handleRunAiPrompt} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
