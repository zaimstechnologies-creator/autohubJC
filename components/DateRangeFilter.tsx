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
    <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
      <label className="flex min-w-[150px] flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        Closed from
        <Popover open={fromOpen} onOpenChange={setFromOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              aria-label="Filter by closed-from date"
              className="h-10 w-full cursor-pointer justify-start gap-2 border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#020617] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <CalendarDays className="h-4 w-4 text-slate-400" />
              {formatDateKey(fromDate)}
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
      </label>

      <label className="flex min-w-[150px] flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        Closed to
        <Popover open={toOpen} onOpenChange={setToOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              aria-label="Filter by closed-to date"
              className="h-10 w-full cursor-pointer justify-start gap-2 border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#020617] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <CalendarDays className="h-4 w-4 text-slate-400" />
              {formatDateKey(toDate)}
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
      </label>

      {(fromDate || toDate) && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onFromDateChange('');
            onToDateChange('');
          }}
          className="h-10 cursor-pointer rounded-xl border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Clear dates
        </Button>
      )}
    </div>
  );
}
