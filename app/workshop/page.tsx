'use client';

import { useState, useMemo, useEffect } from 'react';
import type { JobCard, BayCategory } from '@/types';
import { WORKSHOP_BAYS, CAR_WASH_BAYS } from '@/types';
import BayMatrixCard from '@/components/BayMatrixCard';
import AuthSessionButton from '@/components/AuthSessionButton';
import {
  Wrench,
  Droplets,
  Tv,
  Smartphone,
  PlusCircle,
  Search,
  RefreshCw,
  Archive,
  Layers,
  Settings,
  Car,
  CreditCard,
  FileText,
  FileDown,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  AlertTriangle,
  Clock3,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useJobCards } from '@/hooks/useJobCards';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import DateRangeFilter from '@/components/DateRangeFilter';
import ClosedTimeFilter from '@/components/ClosedTimeFilter';
import CustomerTrackPage from '@/components/CustomerTrackPage';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const BUSINESS_TIME_ZONE = 'Asia/Karachi';
const REGISTRY_PAGE_SIZE = 10;
const DELETED_RETENTION_MS = 3 * 24 * 60 * 60 * 1000;
const BUSINESS_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const BUSINESS_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const ARCHIVE_CLOSED_AT_FORMATTER = new Intl.DateTimeFormat('en-PK', {
  timeZone: BUSINESS_TIME_ZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function businessDateKey(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return BUSINESS_DATE_FORMATTER.format(date);
}

function formatHours(hours: number) {
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  return `${hours.toFixed(1)} Hrs`;
}

function formatArchiveClosedAt(value?: string | null) {
  if (!value) return 'Date not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not recorded';

  return ARCHIVE_CLOSED_AT_FORMATTER.format(date);
}

function formatDeletionTimeRemaining(deletedAt?: string | null) {
  if (!deletedAt) return 'Deletion time unavailable';

  const remainingMs = new Date(deletedAt).getTime() + DELETED_RETENTION_MS - Date.now();
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 'Permanent deletion is due';

  const totalMinutes = Math.ceil(remainingMs / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h remaining`;
  if (hours > 0) return `${hours}h ${minutes}m remaining`;
  return `${minutes}m remaining`;
}

function matchesClosedDateRange(card: JobCard, fromDate: string, toDate: string) {
  const closedDate = businessDateKey(card.closed_at || card.updated_at);
  if (!closedDate) return false;
  if (fromDate && closedDate < fromDate) return false;
  if (toDate && closedDate > toDate) return false;
  return true;
}

function businessTimeKey(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return BUSINESS_TIME_FORMATTER.format(date);
}

function matchesClosedTimeRange(card: JobCard, fromTime: string, toTime: string) {
  const closedTime = businessTimeKey(card.closed_at || card.updated_at);
  if (!closedTime) return false;
  if (fromTime && closedTime < fromTime) return false;
  if (toTime && closedTime > toTime) return false;
  return true;
}

function csvCell(value: string | number) {
  const text = String(value);
  const safeText =
    typeof value === 'string' && /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export default function WorkshopDashboard() {
  const { jobCards, loading, loadJobCards } = useJobCards();
  const { theme = 'dark', setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'matrix' | 'cards' | 'closed' | 'archive' | 'tracker' | 'settings'>('matrix');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [selectedBayFilter, setSelectedBayFilter] = useState<'ALL' | 'WORKSHOP' | 'CAR_WASH'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [archiveFromDate, setArchiveFromDate] = useState('');
  const [archiveToDate, setArchiveToDate] = useState('');
  const [closedFromTime, setClosedFromTime] = useState('');
  const [closedToTime, setClosedToTime] = useState('');
  const [registryPage, setRegistryPage] = useState(1);
  const [jobCardListTab, setJobCardListTab] = useState<'active' | 'deleted'>('active');
  const [lockedCardIds, setLockedCardIds] = useState<Set<string>>(new Set());
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settlementDialogCard, setSettlementDialogCard] = useState<JobCard | null>(null);
  const [isSettlementSaving, setIsSettlementSaving] = useState(false);
  const [deleteDialogCard, setDeleteDialogCard] = useState<JobCard | null>(null);
  const [isDeleteSaving, setIsDeleteSaving] = useState(false);
  const [restoringCardId, setRestoringCardId] = useState<string | null>(null);
  const [youtubePlaylistId, setYoutubePlaylistId] = useState('PLfWI-z1AjtsA');

  useEffect(() => {
    setRegistryPage(1);
  }, [
    activeTab,
    jobCardListTab,
    searchQuery,
    archiveFromDate,
    archiveToDate,
    closedFromTime,
    closedToTime,
  ]);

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

  const handleDeleteJobCard = async () => {
    if (!deleteDialogCard || isDeleteSaving) return;

    setIsDeleteSaving(true);
    try {
      const response = await fetch('/api/jobcards', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: deleteDialogCard.id,
          lastUpdatedAt: deleteDialogCard.updated_at,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to delete job card.');

      toast.success('Job card moved to Deleted.');
      setDeleteDialogCard(null);
      await loadJobCards();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete job card.');
    } finally {
      setIsDeleteSaving(false);
    }
  };

  const handleRestoreJobCard = async (card: JobCard) => {
    if (restoringCardId) return;

    setRestoringCardId(card.id);
    try {
      const response = await fetch('/api/jobcards', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: card.id, deletedAt: card.deleted_at }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to restore job card.');

      toast.success('Job card restored to Active.');
      await loadJobCards();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to restore job card.');
    } finally {
      setRestoringCardId(null);
    }
  };

  const {
    activeCards,
    deletedCards,
    activeCardsByBay,
    readyCards,
    closedTodayCards,
    totalInvoicedRevenue,
    averageTurnaroundHours,
    aiFirstPassRate,
  } = useMemo(() => {
    const today = businessDateKey(new Date().toISOString());
    const activeCards: JobCard[] = [];
    const deletedCards: JobCard[] = [];
    const activeCardsByBay = new Map<string, JobCard>();
    const readyCards: JobCard[] = [];
    const closedTodayCards: JobCard[] = [];
    let totalInvoicedRevenue = 0;
    let totalTurnaroundHours = 0;
    let completedTurnaroundCount = 0;
    let cardsWithConcern = 0;
    let diagnosesCompleted = 0;

    for (const card of jobCards) {
      if (card.deleted_at) {
        deletedCards.push(card);
        continue;
      }

      if (card.status !== 'CLOSED_PAID') {
        activeCards.push(card);

        const bayKey = `${card.bay_category}:${Number(card.bay_number)}`;
        if (!activeCardsByBay.has(bayKey)) activeCardsByBay.set(bayKey, card);
      }

      if (card.status === 'READY_FOR_DELIVERY') readyCards.push(card);

      if (card.customer_concern?.trim()) {
        cardsWithConcern += 1;
        if (card.ai_diagnosis_result) diagnosesCompleted += 1;
      }

      if (
        card.status !== 'CLOSED_PAID' ||
        businessDateKey(card.closed_at || card.updated_at) !== today
      ) {
        continue;
      }

      closedTodayCards.push(card);
      totalInvoicedRevenue += Number(card.net_payable) || 0;

      const startedAt = new Date(card.created_at).getTime();
      const completedAt = new Date(card.closed_at || card.updated_at).getTime();
      const duration = completedAt - startedAt;
      if (Number.isFinite(duration) && duration >= 0) {
        totalTurnaroundHours += duration / 3_600_000;
        completedTurnaroundCount += 1;
      }
    }

    return {
      activeCards,
      deletedCards,
      activeCardsByBay,
      readyCards,
      closedTodayCards,
      totalInvoicedRevenue,
      averageTurnaroundHours:
        completedTurnaroundCount > 0
          ? totalTurnaroundHours / completedTurnaroundCount
          : null,
      aiFirstPassRate:
        cardsWithConcern > 0 ? (diagnosesCompleted / cardsWithConcern) * 100 : null,
    };
  }, [jobCards]);

  const registryCards = useMemo(() => {
    if (activeTab === 'cards') {
      return jobCardListTab === 'active' ? activeCards : deletedCards;
    }
    if (activeTab === 'closed') {
      return closedFromTime || closedToTime
        ? closedTodayCards.filter(
            (card) => matchesClosedTimeRange(card, closedFromTime, closedToTime)
          )
        : closedTodayCards;
    }
    if (activeTab === 'archive') {
      return jobCards.filter(
        (card) =>
          card.status === 'CLOSED_PAID' &&
          matchesClosedDateRange(card, archiveFromDate, archiveToDate)
      );
    }
    return [];
  }, [
    jobCards,
    activeTab,
    jobCardListTab,
    activeCards,
    deletedCards,
    closedTodayCards,
    archiveFromDate,
    archiveToDate,
    closedFromTime,
    closedToTime,
  ]);

  const filteredRegistry = useMemo(() => {
    if (!searchQuery.trim()) return registryCards;

    const q = searchQuery.trim().toLowerCase();
    const plateQuery = q.replace(/[^a-z0-9]/g, '');
    return registryCards.filter((c) => {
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
  }, [registryCards, searchQuery]);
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

  const handleDownloadArchiveCsv = () => {
    const header = [
      'RO #',
      'Plate No',
      'Make & Model',
      'Customer',
      'Phone',
      'Assigned Bay',
      'Closed At',
      'Status',
      'Net Payable (PKR)',
    ];
    const rows = filteredRegistry.map((card) => [
      card.job_card_number,
      card.plate_number,
      `${card.make_model}${card.variant ? ` (${card.variant})` : ''}`,
      card.customer_name,
      card.customer_phone,
      `${card.bay_category === 'CAR_WASH' ? 'Wash Bay' : 'Workshop Bay'} ${card.bay_number}`,
      formatArchiveClosedAt(card.closed_at || card.updated_at),
      card.status.replace(/_/g, ' '),
      Number.isFinite(card.net_payable) ? card.net_payable : 0,
    ]);
    const csv = `\uFEFF${[header, ...rows]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n')}`;

    try {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `archive-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.success(`Downloaded ${filteredRegistry.length} archive records as CSV.`);
    } catch {
      toast.error('Unable to download the archive as CSV. Please try again.');
    }
  };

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
            aria-busy={loading}
            className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-amber-500/50 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-slate-700/80 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            title={loading ? 'Refreshing data...' : 'Refresh data'}
            aria-label={loading ? 'Refreshing data' : 'Refresh data'}
          >
            <RefreshCw
              aria-hidden="true"
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
            />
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
          <Card className="workshop-stat-card min-h-24 min-w-0 justify-between border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800/90 dark:bg-[#0f1425] dark:shadow-black/10">
            <CardContent className="flex h-full flex-col justify-between p-0">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Active in Workshop
            </span>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                {activeCards.length}
              </span>
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Bays Engaged</span>
            </div>
            </CardContent>
          </Card>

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
        <>
          {activeTab === 'matrix' && (
            <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-2 shadow-sm shadow-slate-900/[0.03] dark:border-slate-800/90 dark:bg-[#0c1323] dark:shadow-black/10 sm:flex-row sm:items-center sm:justify-between">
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
            </div>
          )}

          <Dialog
            open={Boolean(settlementDialogCard)}
            onOpenChange={(open) => {
              if (!open && !isSettlementSaving) setSettlementDialogCard(null);
            }}
          >
            {settlementDialogCard && (
              <DialogContent
                className="max-w-md rounded-2xl border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#0f1425] sm:p-6"
                onEscapeKeyDown={(event) => {
                  if (isSettlementSaving) event.preventDefault();
                }}
                onInteractOutside={(event) => {
                  if (isSettlementSaving) event.preventDefault();
                }}
              >
                <DialogHeader className="mb-1 flex-row items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <CreditCard className="h-5 w-5" />
                  </span>
                  <div className="pr-7">
                    <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                      Settle Job Card
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {settlementDialogCard.job_card_number} · {settlementDialogCard.customer_name}
                    </DialogDescription>
                  </div>
                </DialogHeader>

                <p className="mb-5 text-sm text-slate-600 dark:text-slate-300">
                  Choose whether to open the PDF print dialog after marking this job card as paid.
                </p>

                <DialogFooter className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    onClick={() => void handleSettlementChoice(true)}
                    disabled={isSettlementSaving}
                    className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60"
                  >
                    <FileText className="h-4 w-4" />
                    {isSettlementSaving ? 'Updating...' : 'Save PDF & Close'}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void handleSettlementChoice(false)}
                    disabled={isSettlementSaving}
                    variant="outline"
                    className="min-h-11 rounded-xl border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-200 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    Just Update
                  </Button>
                </DialogFooter>
              </DialogContent>
            )}
          </Dialog>

          <Dialog
            open={Boolean(deleteDialogCard)}
            onOpenChange={(open) => {
              if (!open && !isDeleteSaving) setDeleteDialogCard(null);
            }}
          >
            {deleteDialogCard && (
              <DialogContent
                className="max-w-md rounded-2xl border-red-300 bg-white p-5 shadow-2xl dark:border-red-900/80 dark:bg-[#100c10] sm:p-6"
                onEscapeKeyDown={(event) => {
                  if (isDeleteSaving) event.preventDefault();
                }}
                onInteractOutside={(event) => {
                  if (isDeleteSaving) event.preventDefault();
                }}
              >
                <DialogHeader className="mb-1 flex-row items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300">
                    <AlertTriangle className="h-5 w-5" />
                  </span>
                  <div className="pr-7">
                    <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                      Delete Job Card?
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {deleteDialogCard.job_card_number} · {deleteDialogCard.customer_name}
                    </DialogDescription>
                  </div>
                </DialogHeader>

                <div className="mb-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  <p>This job card will move to the Deleted section and become inactive immediately.</p>
                  <p>
                    It will be permanently deleted from the database after 3 days. After that,
                    its data cannot be recovered.
                  </p>
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300">
                    This action results in permanent data loss when the retention period ends.
                  </p>
                </div>

                <DialogFooter className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    onClick={() => setDeleteDialogCard(null)}
                    disabled={isDeleteSaving}
                    variant="outline"
                    className="min-h-11 rounded-xl border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-200 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void handleDeleteJobCard()}
                    disabled={isDeleteSaving}
                    className="min-h-11 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-600 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" />
                    {isDeleteSaving ? 'Deleting...' : 'Delete Job Card'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            )}
          </Dialog>
        </>
        )}

        {activeTab === 'tracker' && (
          <CustomerTrackPage embedded />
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
                    const assignedCard = activeCardsByBay.get(`WORKSHOP:${bay.id}`);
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
                    const assignedCard = activeCardsByBay.get(`CAR_WASH:${bay.id}`);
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
            {(activeTab === 'closed' || activeTab === 'archive') && (
              <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 dark:border-slate-800 dark:bg-[#020617] sm:px-5 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-col gap-2 md:w-full md:flex-row md:items-center md:justify-between">
                  {activeTab === 'archive' ? (
                    <DateRangeFilter
                      fromDate={archiveFromDate}
                      toDate={archiveToDate}
                      onFromDateChange={setArchiveFromDate}
                      onToDateChange={setArchiveToDate}
                    />
                  ) : (
                    <ClosedTimeFilter
                      fromTime={closedFromTime}
                      toTime={closedToTime}
                      onFromTimeChange={setClosedFromTime}
                      onToTimeChange={setClosedToTime}
                    />
                  )}
                  <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row md:w-auto md:flex-none">
                    {activeTab === 'archive' && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleDownloadArchiveCsv}
                        disabled={loading || filteredRegistry.length === 0}
                        className="h-10 w-full gap-2 border-slate-300 text-slate-700 hover:border-amber-500 hover:bg-amber-50 hover:text-slate-900 focus-visible:ring-amber-400 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-amber-500/10 dark:hover:text-amber-300 sm:w-auto"
                      >
                        <FileDown className="h-4 w-4" />
                        Download CSV
                      </Button>
                    )}
                    <div className="relative w-full min-w-0 md:w-72 md:flex-none">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        aria-label="Search job cards by plate number, customer, or job card number"
                        placeholder="Search plate number, customer, RO..."
                        className="w-full cursor-text rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-[#020617] dark:text-white dark:placeholder-slate-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'cards' && (
              <>
                <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    role="tablist"
                    aria-label="Job card status"
                    className="inline-flex w-fit rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#020617]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={jobCardListTab === 'active'}
                      onClick={() => setJobCardListTab('active')}
                      className={`min-h-9 rounded-lg px-4 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        jobCardListTab === 'active'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Active <span className="ml-1 tabular-nums">{activeCards.length}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={jobCardListTab === 'deleted'}
                      onClick={() => setJobCardListTab('deleted')}
                      className={`min-h-9 rounded-lg px-4 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${
                        jobCardListTab === 'deleted'
                          ? 'bg-red-700 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Deleted <span className="ml-1 tabular-nums">{deletedCards.length}</span>
                    </button>
                  </div>
                  <div className="relative w-full sm:ml-auto sm:max-w-xs">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      aria-label="Search job cards by plate number, customer, or job card number"
                      placeholder="Search plate number, customer, RO..."
                      className="w-full cursor-text rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-[#020617] dark:text-white dark:placeholder-slate-500"
                    />
                  </div>
                </div>
                {jobCardListTab === 'deleted' && (
                  <div
                    role="status"
                    className="flex items-start gap-3 border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
                  >
                    <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      Deleted job cards are permanently removed from the database 3 days after deletion.
                      The remaining time is shown for each card. Restore a card before the retention period ends.
                    </p>
                  </div>
                )}
              </>
            )}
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
                    {activeTab === 'archive' && (
                      <th className="whitespace-nowrap px-4 py-3">Closed At</th>
                    )}
                    <th className="whitespace-nowrap px-4 py-3">Status</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Net Payable</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800/60 dark:bg-slate-900/30">
                  {loading && jobCards.length === 0
                    ? Array.from({ length: REGISTRY_PAGE_SIZE }, (_, index) => (
                        <tr key={`loading-${index}`} aria-hidden="true">
                          {Array.from({ length: activeTab === 'archive' ? 9 : 8 }, (_, cellIndex) => (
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
                        {activeTab === 'archive' && (
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                            {formatArchiveClosedAt(card.closed_at || card.updated_at)}
                          </td>
                        )}
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              jobCardListTab === 'deleted' && activeTab === 'cards'
                                ? 'border border-red-500/40 bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                : isReady
                                ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-400 animate-pulse'
                                : isClosed
                                ? 'bg-blue-500/15 text-blue-700 border border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-400'
                                : 'bg-amber-500/15 text-amber-700 border border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {jobCardListTab === 'deleted' && activeTab === 'cards'
                              ? 'INACTIVE · DELETED'
                              : card.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                          {(card.net_payable || 0).toLocaleString()} PKR
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {activeTab === 'cards' && jobCardListTab === 'deleted' ? (
                              <>
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-300">
                                  <Clock3 className="h-3.5 w-3.5" />
                                  {formatDeletionTimeRemaining(card.deleted_at)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleRestoreJobCard(card)}
                                  disabled={restoringCardId !== null}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-wait disabled:opacity-60 dark:border-emerald-900/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
                                  title="Restore this job card to Active"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  {restoringCardId === card.id ? 'Restoring...' : 'Restore'}
                                </button>
                              </>
                            ) : (
                              <>
                                <Link
                                  href={`/workshop/job-card/${card.id}`}
                                  className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                >
                                  Edit / Print
                                </Link>

                                {!isClosed && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateStatus(card.id, 'CLOSED_PAID', card.updated_at)}
                                      className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                                      title="Settle & Mark Paid"
                                    >
                                      Settle
                                    </button>
                                    {activeTab === 'cards' && jobCardListTab === 'active' && (
                                      <button
                                        type="button"
                                        onClick={() => setDeleteDialogCard(card)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-800 transition hover:border-red-400 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:border-red-900/80 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                                        title="Move active job card to Deleted"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Delete
                                      </button>
                                    )}
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {!loading && filteredRegistry.length === 0 && (
                    <tr>
                      <td colSpan={activeTab === 'archive' ? 9 : 8} className="py-8 text-center text-slate-500 italic">
                        {searchQuery.trim()
                          ? 'No job cards match that search. Check the plate number or customer and try again.'
                          : archiveFromDate || archiveToDate
                          ? 'No paid and closed job cards match the selected date range.'
                          : 'No records match the current filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-[#020617] sm:flex-row sm:items-center sm:justify-between">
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

      <Dialog open={settingsModalOpen} onOpenChange={setSettingsModalOpen}>
        <DialogContent className="max-w-md space-y-5 rounded-2xl border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-[#0f1425] dark:text-white">
          <DialogHeader className="border-b border-slate-200 pb-3 dark:border-slate-800">
            <DialogTitle className="flex items-center gap-2 pr-7 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              <Settings className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              Workshop &amp; AI / TV Configuration
            </DialogTitle>
            <DialogDescription className="sr-only">
              Update appearance and lounge display settings.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-xs">
            <div>
              <label className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
                Appearance Mode
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
                <Button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  variant="ghost"
                  className={`h-auto w-full justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition hover:bg-transparent ${
                    theme === 'light'
                      ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <Sun className="h-4 w-4 text-amber-500" />
                  Light Mode
                </Button>
                <Button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  variant="ghost"
                  className={`h-auto w-full justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition hover:bg-transparent ${
                    theme === 'dark'
                      ? 'bg-slate-800 text-white shadow-sm ring-1 ring-slate-700'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <Moon className="h-4 w-4 text-sky-400" />
                  Dark Mode
                </Button>
              </div>
              <span className="mt-1.5 block text-[10px] text-slate-500">
                Saved automatically in this browser for future visits.
              </span>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                YouTube Playlist ID (60&quot; Lounge TV)
              </label>
              <input
                type="text"
                value={youtubePlaylistId}
                onChange={(e) => setYoutubePlaylistId(e.target.value)}
                placeholder="e.g. PLw-VjHDlEOgs658kAHR_LAaILBXb-s6Q5"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <span className="mt-1 block text-[10px] text-slate-500">
                Configured YouTube IFrame Player list for lounge media stream.
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              AI diagnostics use the server-side GEMINI_API_KEY configuration. API keys are never entered or stored in this browser.
            </p>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              onClick={() => setSettingsModalOpen(false)}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
