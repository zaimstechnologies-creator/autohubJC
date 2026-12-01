'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  JobCard,
  BayCategory,
  WORKSHOP_BAYS,
  CAR_WASH_BAYS,
} from '@/types';
import BayMatrixCard from '@/components/BayMatrixCard';
import AuthSessionButton from '@/components/AuthSessionButton';
import {
  Wrench,
  Droplets,
  Tv,
  Smartphone,
  PlusCircle,
  Search,
  CheckCircle2,
  DollarSign,
  Clock,
  Sparkles,
  RefreshCw,
  Archive,
  Layers,
  Settings,
  Car,
  Filter,
  CreditCard,
  FileText,
  Lock,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useJobCards } from '@/hooks/useJobCards';
import { useTheme } from '@/components/ThemeProvider';

const BUSINESS_TIME_ZONE = 'Asia/Karachi';
const REGISTRY_PAGE_SIZE = 10;

function businessDateKey(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatHours(hours: number) {
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  return `${hours.toFixed(1)} Hrs`;
}

export default function WorkshopDashboard() {
  const { jobCards, loading, loadJobCards } = useJobCards();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'matrix' | 'cards' | 'closed' | 'archive' | 'tracker' | 'settings'>('matrix');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [selectedBayFilter, setSelectedBayFilter] = useState<'ALL' | 'WORKSHOP' | 'CAR_WASH'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [registryPage, setRegistryPage] = useState(1);
  const [lockedCardIds, setLockedCardIds] = useState<Set<string>>(new Set());
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settlementDialogCard, setSettlementDialogCard] = useState<JobCard | null>(null);
  const [isSettlementSaving, setIsSettlementSaving] = useState(false);
  const [youtubePlaylistId, setYoutubePlaylistId] = useState('PLfWI-z1AjtsA');

  useEffect(() => {
    setRegistryPage(1);
  }, [activeTab, searchQuery]);

  useEffect(() => {
    const desktopBreakpoint = window.matchMedia('(min-width: 870px)');
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsSidebarCollapsed(true);
    };

    desktopBreakpoint.addEventListener('change', handleBreakpointChange);
    return () => desktopBreakpoint.removeEventListener('change', handleBreakpointChange);
  }, []);

  useEffect(() => {
    if (isSidebarCollapsed || window.matchMedia('(min-width: 870px)').matches) return;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSidebarCollapsed(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSidebarCollapsed]);

  // Mutex Lock helper
  const acquireLock = (cardId: string) => {
    setLockedCardIds((prev) => new Set(prev).add(cardId));
  };
  const releaseLock = (cardId: string) => {
    setLockedCardIds((prev) => {
      const next = new Set(prev);
      next.delete(cardId);
      return next;
    });
  };

  // Move Bay with Concurrency Mutex
  const handleMoveBay = async (
    cardId: string,
    newCategory: BayCategory,
    newBayNumber: number,
    lastUpdatedAt: string
  ) => {
    acquireLock(cardId);
    try {
      const res = await fetch('/api/jobcards/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cardId,
          bay_category: newCategory,
          bay_number: newBayNumber,
          lastUpdatedAt,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to reassign bay.');
      } else {
        toast.success('Vehicle reassigned to the selected bay.');
      }
      await loadJobCards();
    } catch (err: any) {
      toast.error(`Reassign error: ${err.message}`);
    } finally {
      releaseLock(cardId);
    }
  };

  // Update Status with Concurrency Mutex
  const updateJobCardStatus = async (
    cardId: string,
    newStatus: JobCard['status'],
    lastUpdatedAt: string,
    printAfterUpdate = false
  ): Promise<boolean> => {
    const printWindow = printAfterUpdate ? window.open('about:blank', '_blank') : null;
    acquireLock(cardId);
    try {
      const res = await fetch('/api/jobcards/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cardId,
          status: newStatus,
          lastUpdatedAt,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        printWindow?.close();
        toast.error(json.error || 'Failed to update status.');
      } else {
        toast.success('Job card status updated.');
        if (printAfterUpdate) {
          if (printWindow && !printWindow.closed) {
            printWindow.location.href = `/workshop/job-card/${encodeURIComponent(cardId)}?print=1`;
          } else {
            toast.error('Job card settled, but the print window was blocked. Open the job card and use Print A4 Job Card.');
          }
        }
      }
      await loadJobCards();
      return res.ok;
    } catch (err: any) {
      printWindow?.close();
      toast.error(`Status update error: ${err.message}`);
      return false;
    } finally {
      releaseLock(cardId);
    }
  };

  const handleUpdateStatus = async (
    cardId: string,
    newStatus: JobCard['status'],
    lastUpdatedAt: string
  ) => {
    if (newStatus === 'CLOSED_PAID') {
      const card = jobCards.find((jobCard) => jobCard.id === cardId);
      if (!card) {
        toast.error('Could not find the job card to settle.');
        return;
      }
      setSettlementDialogCard(card);
      return;
    }

    await updateJobCardStatus(cardId, newStatus, lastUpdatedAt);
  };

  const handleSettlementChoice = async (savePdf: boolean) => {
    if (!settlementDialogCard || isSettlementSaving) return;

    setIsSettlementSaving(true);
    try {
      const updated = await updateJobCardStatus(
        settlementDialogCard.id,
        'CLOSED_PAID',
        settlementDialogCard.updated_at,
        savePdf
      );
      if (updated) setSettlementDialogCard(null);
    } finally {
      setIsSettlementSaving(false);
    }
  };

  // Executive HUD Metrics
  const activeCards = useMemo(
    () => jobCards.filter((c) => c.status !== 'CLOSED_PAID'),
    [jobCards]
  );
  const readyCards = useMemo(
    () => jobCards.filter((c) => c.status === 'READY_FOR_DELIVERY'),
    [jobCards]
  );
  const closedTodayCards = useMemo(() => {
    const today = businessDateKey(new Date().toISOString());
    return jobCards.filter(
      (c) =>
        c.status === 'CLOSED_PAID' &&
        businessDateKey(c.closed_at || c.updated_at) === today
    );
  }, [jobCards]);

  const totalInvoicedRevenue = useMemo(() => {
    return closedTodayCards.reduce((sum, c) => sum + (Number(c.net_payable) || 0), 0);
  }, [closedTodayCards]);

  const averageTurnaroundHours = useMemo(() => {
    const completedDurations = closedTodayCards
      .map((card) => {
        const startedAt = new Date(card.created_at).getTime();
        const completedAt = new Date(card.closed_at || card.updated_at).getTime();
        const duration = completedAt - startedAt;
        return Number.isFinite(duration) && duration >= 0 ? duration / 3_600_000 : null;
      })
      .filter((duration): duration is number => duration !== null);

    if (completedDurations.length === 0) return null;
    return completedDurations.reduce((sum, duration) => sum + duration, 0) / completedDurations.length;
  }, [closedTodayCards]);

  const aiFirstPassRate = useMemo(() => {
    const cardsWithConcern = jobCards.filter((card) => card.customer_concern?.trim());
    if (cardsWithConcern.length === 0) return null;

    const diagnosesCompleted = cardsWithConcern.filter((card) => card.ai_diagnosis_result).length;
    return (diagnosesCompleted / cardsWithConcern.length) * 100;
  }, [jobCards]);

  // Filtered Cards for Registry
  const filteredRegistry = useMemo(() => {
    let list = jobCards;
    if (activeTab === 'cards') {
      list = activeCards;
    } else if (activeTab === 'closed') {
      list = closedTodayCards;
    } else if (activeTab === 'archive') {
      list = jobCards.filter((c) => c.status === 'CLOSED_PAID');
    }

    if (!searchQuery.trim()) return list;

    const q = searchQuery.trim().toLowerCase();
    const plateQuery = q.replace(/[^a-z0-9]/g, '');
    return list.filter((c) => {
      const plate = (c.plate_number || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const name = (c.customer_name || '').toLowerCase();
      const ro = (c.job_card_number || '').toLowerCase();
      const model = (c.make_model || '').toLowerCase();
      return (
        (plateQuery.length > 0 && plate.includes(plateQuery)) ||
        name.includes(q) ||
        ro.includes(q) ||
        model.includes(q)
      );
    });
  }, [jobCards, activeTab, activeCards, closedTodayCards, searchQuery]);
  const totalRegistryPages = Math.max(1, Math.ceil(filteredRegistry.length / REGISTRY_PAGE_SIZE));
  const currentRegistryPage = Math.min(registryPage, totalRegistryPages);
  useEffect(() => {
    setRegistryPage((current) => Math.min(current, totalRegistryPages));
  }, [totalRegistryPages]);

  const firstVisibleRegistryIndex = (currentRegistryPage - 1) * REGISTRY_PAGE_SIZE;
  const visibleRegistry = filteredRegistry.slice(
    firstVisibleRegistryIndex,
    firstVisibleRegistryIndex + REGISTRY_PAGE_SIZE
  );
  const firstVisibleRegistryItem = filteredRegistry.length ? firstVisibleRegistryIndex + 1 : 0;
  const lastVisibleRegistryItem = Math.min(
    firstVisibleRegistryIndex + visibleRegistry.length,
    filteredRegistry.length
  );
  const firstPageInWindow = Math.max(
    1,
    Math.min(currentRegistryPage - 2, totalRegistryPages - 4)
  );
  const visiblePageNumbers = Array.from(
    { length: Math.min(5, totalRegistryPages) },
    (_, index) => firstPageInWindow + index
  );

  const sidebarItemClass = (selected: boolean) =>
    `flex min-h-10 w-full shrink-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
      selected
        ? 'border-amber-500/60 bg-amber-500 text-slate-950 shadow-sm'
        : 'border-slate-200/80 text-slate-600 hover:border-amber-500/40 hover:bg-slate-100 hover:text-slate-950 dark:border-slate-800/90 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
    } ${
      isSidebarCollapsed
        ? 'max-[869px]:flex-col max-[869px]:gap-2 max-[869px]:justify-center max-[869px]:px-1 max-[869px]:py-2'
        : ''
    }`;

  const compactSidebarLabelClass = isSidebarCollapsed
    ? 'max-[869px]:whitespace-normal max-[869px]:text-center max-[869px]:text-[10px] max-[869px]:leading-snug'
    : '';
  const compactSidebarHeadingClass = isSidebarCollapsed
    ? 'max-[869px]:px-0 max-[869px]:text-center max-[869px]:text-[9px] max-[869px]:leading-tight'
    : '';

  return (
    <div className="workshop-dashboard flex min-h-screen flex-col bg-slate-100 font-sans text-slate-900 transition-colors duration-200 dark:bg-[#070b14] dark:text-slate-100">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 shadow-sm shadow-slate-900/[0.03] backdrop-blur-md dark:border-slate-800/80 dark:bg-[#020616]/95 dark:shadow-black/10 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex h-10 w-28 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700/60">
            <img
              src="/logo.png"
              alt="Al Shaheen Auto Hub"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="truncate text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-white sm:text-sm">
                Al Shaheen Auto Hub
              </h1>
              <span className="rounded-full border border-alshaheen-crimson/25 bg-alshaheen-crimson/10 px-2 py-0.5 text-[9px] font-semibold text-alshaheen-crimson dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300 sm:text-[10px]">
                Enterprise OS
              </span>
            </div>
            <p className="hidden text-[10px] leading-snug text-slate-500 dark:text-slate-400 sm:block sm:text-[11px]">
              Main Bedian Road, DHA Phase 6, Lahore • Tel: +92 344-1411123
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={loadJobCards}
            className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-amber-500/50 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-slate-700/80 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            title="Refresh Data"
            aria-label="Refresh data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <AuthSessionButton />
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex min-h-0 flex-1 flex-row">
        {!isSidebarCollapsed && (
          <button
            type="button"
            aria-label="Close workshop navigation"
            tabIndex={-1}
            onClick={() => {
              document.getElementById('workshop-sidebar-toggle')?.focus();
              setIsSidebarCollapsed(true);
            }}
            className="fixed inset-x-0 bottom-0 top-16 z-30 cursor-default bg-black/60 backdrop-blur-[2px] min-[870px]:hidden"
          />
        )}
        <aside
          className={`sticky top-16 flex h-[calc(100vh-4rem)] w-28 shrink-0 flex-col min-[870px]:z-20 min-[870px]:w-56 ${
            isSidebarCollapsed ? 'z-20' : 'z-40'
          }`}
        >
          <div
            className={`flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#020616] min-[870px]:relative min-[870px]:inset-auto min-[870px]:z-auto min-[870px]:w-full min-[870px]:shadow-none ${
              isSidebarCollapsed
                ? 'relative w-full'
                : 'absolute inset-y-0 left-0 z-40 w-56 shadow-2xl shadow-black/30'
            }`}
          >
          <nav
            id="workshop-navigation"
            aria-label="Workshop navigation"
            className={`flex min-h-0 flex-1 w-full max-w-full flex-col items-stretch gap-3 overflow-y-auto overscroll-y-contain p-2 min-[870px]:gap-5 min-[870px]:overflow-visible min-[870px]:p-3.5 ${
              isSidebarCollapsed ? 'max-[869px]:items-center max-[869px]:gap-4 max-[869px]:p-2.5' : ''
            }`}
          >
            <button
              type="button"
              id="workshop-sidebar-toggle"
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isSidebarCollapsed}
              aria-controls="workshop-navigation"
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-amber-500/40 hover:bg-amber-500/5 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white min-[870px]:hidden"
            >
              {isSidebarCollapsed ? (
                <>
                  <PanelLeftOpen className="h-4 w-4 shrink-0" />
                  <span>Expand</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span>Collapse</span>
                </>
              )}
            </button>

            <Link
              href="/workshop/job-card/new"
              title="Create a new workshop job card"
              aria-label="Create new job card"
              className={`flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-alshaheen-crimson px-3 py-2 text-xs font-bold text-white shadow-md shadow-rose-950/20 transition hover:bg-alshaheen-crimsonHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#020616] ${
                isSidebarCollapsed
                  ? 'max-[869px]:flex-col max-[869px]:gap-2 max-[869px]:px-1 max-[869px]:py-2'
                  : ''
              }`}
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>
                Create New Job Card
              </span>
            </Link>

            <div className="flex w-full shrink-0 flex-col gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800/80">
              <p className={`px-2 text-[10px] font-bold tracking-wide text-slate-500 dark:text-slate-500 ${compactSidebarHeadingClass}`}>
                Operations
              </p>
              <div className="flex flex-col items-stretch gap-2 max-[869px]:gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('matrix')}
                  aria-pressed={activeTab === 'matrix'}
                  aria-label="12-Bay Matrix"
                  title="12-Bay Matrix"
                  className={sidebarItemClass(activeTab === 'matrix')}
                >
                  <Layers className="h-4 w-4 shrink-0" />
                  <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>12-Bay Matrix</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('cards')}
                  aria-pressed={activeTab === 'cards'}
                  aria-label={`Active Job Cards: ${activeCards.length}`}
                  title={`Active Job Cards: ${activeCards.length}`}
                  className={sidebarItemClass(activeTab === 'cards')}
                >
                  <Car className="h-4 w-4 shrink-0" />
                  <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>Active Job Cards</span>
                  <span className={`ml-auto rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-amber-400 ${isSidebarCollapsed ? 'max-[869px]:hidden' : ''}`}>
                    {activeCards.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('closed')}
                  aria-pressed={activeTab === 'closed'}
                  aria-label={`Closed and Paid: ${closedTodayCards.length}`}
                  title={`Closed and Paid: ${closedTodayCards.length}`}
                  className={sidebarItemClass(activeTab === 'closed')}
                >
                  <CreditCard className="h-4 w-4 shrink-0" />
                  <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>Closed &amp; Paid</span>
                  <span className={`ml-auto rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-amber-400 ${isSidebarCollapsed ? 'max-[869px]:hidden' : ''}`}>
                    {closedTodayCards.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('archive')}
                  aria-pressed={activeTab === 'archive'}
                  aria-label="Archive Ledger"
                  title="Archive Ledger"
                  className={sidebarItemClass(activeTab === 'archive')}
                >
                  <Archive className="h-4 w-4 shrink-0" />
                  <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>Archive Ledger</span>
                </button>
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800/80">
              <p className={`px-2 text-[10px] font-bold tracking-wide text-slate-500 dark:text-slate-500 ${compactSidebarHeadingClass}`}>
                Live Monitoring
              </p>
              <div className="flex flex-col items-stretch gap-2.5 max-[869px]:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('tracker');
                    setIsSidebarCollapsed(true);
                  }}
                  aria-pressed={activeTab === 'tracker'}
                  title="Show customer vehicle tracking in this dashboard"
                  aria-label="Customer Tracker"
                  className={`flex min-h-11 w-full shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors hover:border-emerald-500/60 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 dark:text-emerald-400 ${
                    activeTab === 'tracker'
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-emerald-500/30 bg-emerald-500/5'
                  } ${
                    isSidebarCollapsed
                      ? 'max-[869px]:flex-col max-[869px]:gap-2 max-[869px]:justify-center max-[869px]:px-1 max-[869px]:py-2'
                      : ''
                  }`}
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>Customer Tracker</span>
                </button>
                <Link
                  href="/tv"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open the live lounge vehicle queue"
                  aria-label="Lounge TV Live"
                  className={`flex min-h-11 w-full shrink-0 items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/5 px-3 py-2.5 text-xs font-semibold text-sky-700 transition-colors duration-200 hover:border-sky-500/60 hover:bg-sky-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 dark:text-sky-400 ${
                    isSidebarCollapsed
                      ? 'max-[869px]:flex-col max-[869px]:gap-2 max-[869px]:justify-center max-[869px]:px-1 max-[869px]:py-2'
                      : ''
                  }`}
                >
                  <Tv className="h-4 w-4 shrink-0" />
                  <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>60&quot; Lounge TV (Live)</span>
                </Link>
              </div>
            </div>
          </nav>

          <div className="shrink-0 p-2 min-[870px]:p-3">
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              title="Open workshop settings"
              aria-label="Settings"
              className={`flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white ${
                isSidebarCollapsed
                  ? 'max-[869px]:min-h-11 max-[869px]:flex-col max-[869px]:gap-2 max-[869px]:px-1 max-[869px]:py-2'
                  : ''
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span className={`whitespace-nowrap ${compactSidebarLabelClass}`}>Settings</span>
            </button>
          </div>
          </div>
        </aside>

      <main
        inert={!isSidebarCollapsed}
        className="workshop-main w-full min-w-0 flex-1 p-4 sm:p-5 lg:p-6"
      >
        <div
          className={`workshop-dashboard-content mx-auto w-full max-w-[1400px] space-y-6 ${
            activeTab === 'matrix'
              ? ''
              : 'flex flex-col'
          }`}
        >
        {/* Executive Operations HUD */}
        {activeTab !== 'tracker' && (
        <div className="workshop-kpi-grid grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="workshop-stat-card flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800/90 dark:bg-[#0f1425] dark:shadow-black/10">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Active in Workshop
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                {activeCards.length}
              </span>
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Bays Engaged</span>
            </div>
          </div>

          <div className="workshop-stat-card flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-emerald-500/30 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:border-emerald-800/50 dark:bg-[#0f1425] dark:shadow-black/10">
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Ready for Exit
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {readyCards.length}
              </span>
              <span className="text-[10px] text-emerald-600/80 dark:text-emerald-300/80 font-mono">Announced</span>
            </div>
          </div>

          <div className="workshop-stat-card flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800/90 dark:bg-[#0f1425] dark:shadow-black/10">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Settled Today
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                {closedTodayCards.length}
              </span>
              <span className="text-xs text-slate-500 font-medium">Vehicles</span>
            </div>
          </div>

          <div className="workshop-stat-card flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-amber-700/50 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:bg-[#181512] dark:shadow-black/10">
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">
              Total Invoiced (PKR)
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="truncate text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {totalInvoicedRevenue.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="workshop-stat-card flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800/90 dark:bg-[#0f1425] dark:shadow-black/10">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Avg Turnaround
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-2xl font-black font-mono text-sky-600 dark:text-sky-400">
                {averageTurnaroundHours === null ? '—' : formatHours(averageTurnaroundHours)}
              </span>
              <span className="text-[10px] text-slate-500">
                {averageTurnaroundHours === null ? 'No completions today' : 'Today'}
              </span>
            </div>
          </div>

          <div
            className="workshop-stat-card flex min-h-24 min-w-0 flex-col justify-between rounded-xl border border-purple-700/50 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:bg-[#1d182b] dark:shadow-black/10"
            title="Share of job cards with a customer concern that have a saved AI diagnosis"
          >
            <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">
              AI First-Pass
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-2xl font-black font-mono text-purple-600 dark:text-purple-300">
                {aiFirstPassRate === null ? '—' : `${aiFirstPassRate.toFixed(1)}%`}
              </span>
              <span className="text-[10px] text-purple-600/80 dark:text-purple-400/80">
                {aiFirstPassRate === null ? 'No diagnostics yet' : 'Completed'}
              </span>
            </div>
          </div>
        </div>
        )}

        {/* Bay Filters and Registry Search */}
        {activeTab !== 'tracker' && (
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-2 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800/90 dark:bg-[#0c1323] dark:shadow-black/10 sm:flex-row sm:items-center sm:justify-between">
          {activeTab === 'matrix' && (
            <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 text-[11px] dark:border-slate-800/80 dark:bg-[#020617] sm:flex sm:w-auto sm:gap-1.5 sm:text-xs">
              <button
                type="button"
                onClick={() => setSelectedBayFilter('ALL')}
                aria-label="Show all 12 bays"
                className={`min-h-9 rounded-lg px-1.5 py-1 font-semibold transition sm:px-2.5 ${
                  selectedBayFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white dark:shadow-none'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
              >
                <span className="sm:hidden">All Bays</span>
                <span className="hidden sm:inline">All 12 Bays</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedBayFilter('WORKSHOP')}
                aria-label="Show 6 workshop bays"
                className={`min-h-9 rounded-lg px-1.5 py-1 font-semibold transition sm:px-2.5 ${
                  selectedBayFilter === 'WORKSHOP'
                    ? 'border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
              >
                <span className="sm:hidden">Workshop</span>
                <span className="hidden sm:inline">6 Workshop Bays</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedBayFilter('CAR_WASH')}
                aria-label="Show 6 wash bays"
                className={`min-h-9 rounded-lg px-1.5 py-1 font-semibold transition sm:px-2.5 ${
                  selectedBayFilter === 'CAR_WASH'
                    ? 'border border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500`}
              >
                <span className="sm:hidden">Wash</span>
                <span className="hidden sm:inline">6 Wash Bays</span>
              </button>
            </div>
          )}

          {activeTab !== 'matrix' && (
            <div className="relative w-full sm:min-w-[240px] sm:w-auto">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search job cards by plate number, customer, or job card number"
                placeholder="Search plate number, customer, RO..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-[#020617] dark:text-white dark:placeholder-slate-500"
              />
            </div>
          )}

          {settlementDialogCard && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
              onClick={() => {
                if (!isSettlementSaving) setSettlementDialogCard(null);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="settlement-dialog-title"
                className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#0f1425] sm:p-6"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mb-4 flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <CreditCard className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 id="settlement-dialog-title" className="text-lg font-bold text-slate-900 dark:text-white">
                      Settle Job Card
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {settlementDialogCard.job_card_number} · {settlementDialogCard.customer_name}
                    </p>
                  </div>
                </div>

                <p className="mb-5 text-sm text-slate-600 dark:text-slate-300">
                  Choose whether to open the PDF print dialog after marking this job card as paid.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void handleSettlementChoice(true)}
                    disabled={isSettlementSaving}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60"
                  >
                    <FileText className="h-4 w-4" />
                    {isSettlementSaving ? 'Updating...' : 'Save PDF & Close'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSettlementChoice(false)}
                    disabled={isSettlementSaving}
                    className="min-h-11 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-200 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    Just Update
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        )}

        {activeTab === 'tracker' && (
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#050915]">
            <iframe
              title="Customer vehicle tracking"
              src="/track"
              loading="lazy"
              className="block h-[calc(100dvh-5rem)] min-h-[700px] w-full border-0 bg-slate-50 dark:bg-[#070b14]"
            />
          </section>
        )}

        {/* TAB 1: 12-BAY MATRIX VIEW */}
        {activeTab === 'matrix' && (
          <div className="min-w-0 space-y-7 sm:space-y-9">
            {/* Workshop Bays (1–6) */}
            {(selectedBayFilter === 'ALL' || selectedBayFilter === 'WORKSHOP') && (
              <div className="min-w-0 space-y-4">
                <div className="flex flex-col gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2">
                    <Wrench className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                    <h3 className="min-w-0 text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                      Workshop Bays (Diagnostics, Mechanical & Detailing)
                    </h3>
                  </div>
                  <span className="pl-7 text-xs font-medium text-slate-500 dark:text-slate-400 sm:pl-0">Bays 1 to 6</span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:auto-rows-fr xl:grid-cols-3">
                  {WORKSHOP_BAYS.map((bay) => {
                    const assignedCard = activeCards.find(
                      (c) => c.bay_category === 'WORKSHOP' && Number(c.bay_number) === bay.id
                    );
                    const isLocked = assignedCard ? lockedCardIds.has(assignedCard.id) : false;

                    return (
                      <BayMatrixCard
                        key={`ws_${bay.id}`}
                        category="WORKSHOP"
                        bayNumber={bay.id}
                        bayName={bay.name}
                        card={assignedCard}
                        loading={loading}
                        isLocked={isLocked}
                        onMoveBay={handleMoveBay}
                        onUpdateStatus={handleUpdateStatus}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Car Wash Bays (1–6) */}
            {(selectedBayFilter === 'ALL' || selectedBayFilter === 'CAR_WASH') && (
              <div className="min-w-0 space-y-4">
                <div className="flex flex-col gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2">
                    <Droplets className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
                    <h3 className="min-w-0 text-sm font-bold leading-snug text-slate-900 dark:text-white sm:text-base">
                      Car Wash & Detailing Bays (1–6)
                    </h3>
                  </div>
                  <span className="pl-7 text-xs font-medium text-slate-500 dark:text-slate-400 sm:pl-0">Wash Bays 1 to 6</span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:auto-rows-fr xl:grid-cols-3">
                  {CAR_WASH_BAYS.map((bay) => {
                    const assignedCard = activeCards.find(
                      (c) => c.bay_category === 'CAR_WASH' && Number(c.bay_number) === bay.id
                    );
                    const isLocked = assignedCard ? lockedCardIds.has(assignedCard.id) : false;

                    return (
                      <BayMatrixCard
                        key={`cw_${bay.id}`}
                        category="CAR_WASH"
                        bayNumber={bay.id}
                        bayName={bay.name}
                        card={assignedCard}
                        loading={loading}
                        isLocked={isLocked}
                        onMoveBay={handleMoveBay}
                        onUpdateStatus={handleUpdateStatus}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2, 3, 4: CARDS / CLOSED / ARCHIVE DATABASE */}
        {activeTab !== 'matrix' && activeTab !== 'tracker' && (
          <div
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03] dark:border-slate-800 dark:bg-[#050915] dark:shadow-black/10"
          >
            <p className="px-4 pt-3 text-[11px] text-slate-500 dark:text-slate-400 sm:hidden">
              Swipe left or right to view all columns.
            </p>
            <div
              role="region"
              aria-label="Scrollable job card table"
              tabIndex={0}
              className="workshop-table-scroll min-w-0 w-full max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400"
            >
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#020617] dark:text-slate-300">
                    <th className="whitespace-nowrap px-4 py-3">RO #</th>
                    <th className="whitespace-nowrap px-4 py-3">Plate No</th>
                    <th className="whitespace-nowrap px-4 py-3">Make &amp; Model</th>
                    <th className="whitespace-nowrap px-4 py-3">Customer</th>
                    <th className="whitespace-nowrap px-4 py-3">Assigned Bay</th>
                    <th className="whitespace-nowrap px-4 py-3">Status</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Net Payable</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800/60 dark:bg-slate-900/30">
                  {loading && jobCards.length === 0
                    ? Array.from({ length: REGISTRY_PAGE_SIZE }, (_, index) => (
                        <tr key={`loading-${index}`} aria-hidden="true">
                          {Array.from({ length: 8 }, (_, cellIndex) => (
                            <td key={cellIndex} className="px-4 py-4">
                              <div className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-700/60" />
                            </td>
                          ))}
                        </tr>
                      ))
                    : visibleRegistry.map((card, index) => {
                    const isReady = card.status === 'READY_FOR_DELIVERY';
                    const isClosed = card.status === 'CLOSED_PAID';

                    return (
                      <tr
                        key={card.id}
                        className="workshop-registry-row transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-amber-600 dark:text-amber-400">
                          {card.job_card_number}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                          <span className="rounded-md border border-amber-700/50 bg-amber-500/10 px-2 py-1 text-amber-800 dark:bg-amber-950/90 dark:text-amber-400">
                            {card.plate_number}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                          {card.make_model} {card.variant ? `(${card.variant})` : ''}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{card.customer_name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {card.customer_phone}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                          {card.bay_category === 'CAR_WASH' ? 'Wash Bay' : 'Workshop Bay'}{' '}
                          {card.bay_number}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isReady
                                ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-400 animate-pulse'
                                : isClosed
                                ? 'bg-blue-500/15 text-blue-700 border border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-400'
                                : 'bg-amber-500/15 text-amber-700 border border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {card.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                          {(card.net_payable || 0).toLocaleString()} PKR
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <Link
                              href={`/workshop/job-card/${card.id}`}
                              className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              Edit / Print
                            </Link>

                            {!isClosed && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(card.id, 'CLOSED_PAID', card.updated_at)}
                                className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                                title="Settle & Mark Paid"
                              >
                                Settle
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {!loading && filteredRegistry.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 italic">
                        {searchQuery.trim()
                          ? 'No job cards match that search. Check the plate number and try again.'
                          : 'No records match the current filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                {loading && jobCards.length === 0
                  ? 'Loading job cards...'
                  : `Showing ${firstVisibleRegistryItem}–${lastVisibleRegistryItem} of ${filteredRegistry.length} job cards`}
              </p>
              {filteredRegistry.length > REGISTRY_PAGE_SIZE && (
                <nav aria-label="Job card pages" className="flex flex-wrap items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRegistryPage((current) => Math.max(1, current - 1))}
                    disabled={currentRegistryPage === 1}
                    className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Previous
                  </button>
                  {visiblePageNumbers.map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => setRegistryPage(pageNumber)}
                      aria-label={`Go to page ${pageNumber}`}
                      aria-current={currentRegistryPage === pageNumber ? 'page' : undefined}
                      className={`min-h-9 min-w-9 rounded-lg border px-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        currentRegistryPage === pageNumber
                          ? 'border-amber-500 bg-amber-500 text-slate-950'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setRegistryPage((current) => Math.min(totalRegistryPages, current + 1))
                    }
                    disabled={currentRegistryPage === totalRegistryPages}
                    className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Next
                  </button>
                </nav>
              )}
            </div>
          </div>
        )}
        </div>
      </main>
      </div>

      {/* Settings Modal */}
      {settingsModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 dark:bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl dark:bg-[#0f1425] dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Settings className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                Workshop &amp; AI / TV Configuration
              </h3>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Close settings"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                  Appearance Mode
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    aria-pressed={theme === 'light'}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                      theme === 'light'
                        ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="h-4 w-4 text-amber-500" />
                    Light Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    aria-pressed={theme === 'dark'}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                      theme === 'dark'
                        ? 'bg-slate-800 text-white shadow-sm ring-1 ring-slate-700'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="h-4 w-4 text-sky-400" />
                    Dark Mode
                  </button>
                </div>
                <span className="text-[10px] text-slate-500 mt-1.5 block">
                  Saved automatically in this browser for future visits.
                </span>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  YouTube Playlist ID (60" Lounge TV)
                </label>
                <input
                  type="text"
                  value={youtubePlaylistId}
                  onChange={(e) => setYoutubePlaylistId(e.target.value)}
                  placeholder="e.g. PLw-VjHDlEOgs658kAHR_LAaILBXb-s6Q5"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono dark:bg-slate-950 dark:border-slate-700 dark:text-white"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Configured YouTube IFrame Player list for lounge media stream.
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                AI diagnostics use the server-side GEMINI_API_KEY configuration. API keys are never entered or stored in this browser.
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
