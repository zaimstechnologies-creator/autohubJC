'use client';

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface DateRangeFilterProps {
  fromDate: string;
  toDate: string;
  onFromDateChange: (date: string) => void;
  onToDateChange: (date: string) => void;
}

function dateFromKey(value: string) {
  if (!value) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function dateKeyFromDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateKey(value: string) {
  const date = dateFromKey(value);
  if (!date) return 'Select date';
  return new Intl.DateTimeFormat('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default function DateRangeFilter({
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
}: DateRangeFilterProps) {
  const [fromOpen, setFromOpen] = useState(false);
  const [toOpen, setToOpen] = useState(false);
  const latestDate = dateFromKey(toDate);
  const earliestDate = dateFromKey(fromDate);

  return (
    <div
      role="group"
      aria-label="Filter closed job cards by date range"
      className="flex w-full min-w-0 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm shadow-slate-900/[0.03] focus-within:border-amber-500/70 dark:border-slate-700 dark:bg-[#020617] sm:w-auto sm:min-w-[320px]"
    >
      <div className="grid min-w-0 flex-1 grid-cols-2">
        <div className="min-w-0 px-3 py-2 transition-colors focus-within:bg-amber-500/[0.04]">
          <span
            id="closed-from-date-label"
            className="block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
          >
            Closed from
          </span>
          <Popover open={fromOpen} onOpenChange={setFromOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-labelledby="closed-from-date-label"
                aria-label={`Filter by closed-from date: ${formatDateKey(fromDate)}`}
                className="mt-0.5 h-7 w-full min-w-0 cursor-pointer justify-start gap-2 rounded-none border-0 bg-transparent p-0 text-sm font-medium text-slate-800 hover:bg-transparent hover:text-slate-950 dark:bg-transparent dark:text-slate-100 dark:hover:text-white [&_svg]:size-4"
              >
                <CalendarDays className="shrink-0 text-slate-400" />
                <span className="truncate">{formatDateKey(fromDate)}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="single"
                selected={dateFromKey(fromDate)}
                onSelect={(date) => {
                  if (!date) return;
                  onFromDateChange(dateKeyFromDate(date));
                  setFromOpen(false);
                }}
                disabled={latestDate ? (date) => date > latestDate : undefined}
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="min-w-0 border-l border-slate-200 px-3 py-2 transition-colors focus-within:bg-amber-500/[0.04] dark:border-slate-700">
          <span
            id="closed-to-date-label"
            className="block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
          >
            Closed to
          </span>
          <Popover open={toOpen} onOpenChange={setToOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-labelledby="closed-to-date-label"
                aria-label={`Filter by closed-to date: ${formatDateKey(toDate)}`}
                className="mt-0.5 h-7 w-full min-w-0 cursor-pointer justify-start gap-2 rounded-none border-0 bg-transparent p-0 text-sm font-medium text-slate-800 hover:bg-transparent hover:text-slate-950 dark:bg-transparent dark:text-slate-100 dark:hover:text-white [&_svg]:size-4"
              >
                <CalendarDays className="shrink-0 text-slate-400" />
                <span className="truncate">{formatDateKey(toDate)}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="single"
                selected={dateFromKey(toDate)}
                onSelect={(date) => {
                  if (!date) return;
                  onToDateChange(dateKeyFromDate(date));
                  setToOpen(false);
                }}
                disabled={earliestDate ? (date) => date < earliestDate : undefined}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {(fromDate || toDate) && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            onFromDateChange('');
            onToDateChange('');
          }}
          className="h-auto shrink-0 rounded-none border-l border-slate-200 px-3 text-[11px] font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-inset focus-visible:ring-amber-400 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          Clear
        </Button>
      )}
    </div>
  );
}
