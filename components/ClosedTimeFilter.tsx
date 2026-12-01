'use client';

import { useRef } from 'react';
import { Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ClosedTimeFilterProps {
  fromTime: string;
  toTime: string;
  onFromTimeChange: (time: string) => void;
  onToTimeChange: (time: string) => void;
}

export default function ClosedTimeFilter({
  fromTime,
  toTime,
  onFromTimeChange,
  onToTimeChange,
}: ClosedTimeFilterProps) {
  const fromTimeInput = useRef<HTMLInputElement>(null);
  const toTimeInput = useRef<HTMLInputElement>(null);

  const openTimePicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      input.showPicker();
      return;
    }
    input.focus();
    input.click();
  };

  return (
    <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto">
      <div className="min-w-0 sm:min-w-[150px]">
        <label
          htmlFor="closed-from-time"
          className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
        >
          From time
        </label>
        <div className="relative">
          <Input
            ref={fromTimeInput}
            id="closed-from-time"
            type="time"
            step={60}
            value={fromTime}
            max={toTime || undefined}
            onChange={(event) => onFromTimeChange(event.target.value)}
            aria-label="Filter today's closed cards from time"
            className="h-10 cursor-pointer rounded-xl border-slate-200 bg-slate-50 px-3 pr-10 text-sm font-normal text-slate-700 dark:border-slate-700 dark:bg-[#020617] dark:text-slate-200 [&::-webkit-calendar-picker-indicator]:pointer-events-none [&::-webkit-calendar-picker-indicator]:opacity-0"
          />
          {!fromTime && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-slate-500">
              Select time
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => openTimePicker(fromTimeInput.current)}
            aria-label="Open time picker for start time"
            aria-controls="closed-from-time"
            className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-slate-500 hover:text-slate-900 focus-visible:ring-amber-400 dark:text-slate-400 dark:hover:text-white"
          >
            <Clock3 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="min-w-0 sm:min-w-[150px]">
        <label
          htmlFor="closed-to-time"
          className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
        >
          To time
        </label>
        <div className="relative">
          <Input
            ref={toTimeInput}
            id="closed-to-time"
            type="time"
            step={60}
            value={toTime}
            min={fromTime || undefined}
            onChange={(event) => onToTimeChange(event.target.value)}
            aria-label="Filter today's closed cards to time"
            className="h-10 cursor-pointer rounded-xl border-slate-200 bg-slate-50 px-3 pr-10 text-sm font-normal text-slate-700 dark:border-slate-700 dark:bg-[#020617] dark:text-slate-200 [&::-webkit-calendar-picker-indicator]:pointer-events-none [&::-webkit-calendar-picker-indicator]:opacity-0"
          />
          {!toTime && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-slate-500">
              Select time
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => openTimePicker(toTimeInput.current)}
            aria-label="Open time picker for end time"
            aria-controls="closed-to-time"
            className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-slate-500 hover:text-slate-900 focus-visible:ring-amber-400 dark:text-slate-400 dark:hover:text-white"
          >
            <Clock3 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {(fromTime || toTime) && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onFromTimeChange('');
            onToTimeChange('');
          }}
          className="col-span-2 h-10 cursor-pointer justify-self-start rounded-xl border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:col-span-1"
        >
          Clear times
        </Button>
      )}
    </div>
  );
}
