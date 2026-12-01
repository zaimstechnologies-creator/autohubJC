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
    <div
      role="group"
      aria-label="Filter closed job cards by time range"
      className="flex w-full min-w-0 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm shadow-slate-900/[0.03] focus-within:border-amber-500/70 dark:border-slate-700 dark:bg-[#020617] sm:w-auto"
    >
      <div className="grid min-w-0 flex-1 grid-cols-2">
        <div className="min-w-0 px-3 py-2 transition-colors focus-within:bg-amber-500/[0.04]">
          <label
            htmlFor="closed-from-time"
            className="block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
          >
            From
          </label>
          <div className="relative mt-0.5">
            <Input
              ref={fromTimeInput}
              id="closed-from-time"
              type="time"
              step={60}
              value={fromTime}
              max={toTime || undefined}
              onChange={(event) => onFromTimeChange(event.target.value)}
              aria-label="Filter today's closed cards from time"
              className={`h-7 cursor-pointer rounded-none border-0 bg-transparent p-0 pr-8 text-sm font-medium shadow-none focus-visible:ring-0 dark:bg-transparent [&::-webkit-calendar-picker-indicator]:pointer-events-none [&::-webkit-calendar-picker-indicator]:opacity-0 ${
                fromTime ? 'text-slate-800 dark:text-slate-100' : 'text-transparent'
              }`}
            />
            {!fromTime && (
              <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-slate-500">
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
              className="absolute right-0 top-1/2 h-7 w-7 -translate-y-1/2 text-slate-500 hover:bg-transparent hover:text-slate-900 focus-visible:ring-amber-400 dark:text-slate-400 dark:hover:text-white"
            >
              <Clock3 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-w-0 border-l border-slate-200 px-3 py-2 transition-colors focus-within:bg-amber-500/[0.04] dark:border-slate-700">
          <label
            htmlFor="closed-to-time"
            className="block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
          >
            To
          </label>
          <div className="relative mt-0.5">
            <Input
              ref={toTimeInput}
              id="closed-to-time"
              type="time"
              step={60}
              value={toTime}
              min={fromTime || undefined}
              onChange={(event) => onToTimeChange(event.target.value)}
              aria-label="Filter today's closed cards to time"
              className={`h-7 cursor-pointer rounded-none border-0 bg-transparent p-0 pr-8 text-sm font-medium shadow-none focus-visible:ring-0 dark:bg-transparent [&::-webkit-calendar-picker-indicator]:pointer-events-none [&::-webkit-calendar-picker-indicator]:opacity-0 ${
                toTime ? 'text-slate-800 dark:text-slate-100' : 'text-transparent'
              }`}
            />
            {!toTime && (
              <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-slate-500">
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
              className="absolute right-0 top-1/2 h-7 w-7 -translate-y-1/2 text-slate-500 hover:bg-transparent hover:text-slate-900 focus-visible:ring-amber-400 dark:text-slate-400 dark:hover:text-white"
            >
              <Clock3 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {(fromTime || toTime) && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            onFromTimeChange('');
            onToTimeChange('');
          }}
          className="h-auto shrink-0 rounded-none border-l border-slate-200 px-3 text-[11px] font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-inset focus-visible:ring-amber-400 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          Clear
        </Button>
      )}
    </div>
  );
}
