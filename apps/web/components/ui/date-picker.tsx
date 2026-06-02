"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  className?: string;
  max?: string;
  min?: string;
  name?: string;
  onChange: (value: string) => void;
  value: string;
}

const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

function parseDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);

  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    ? date
    : null;
}

function formatDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function sameDay(left: Date | null, right: Date) {
  return Boolean(
    left &&
      left.getFullYear() === right.getFullYear() &&
      left.getMonth() === right.getMonth() &&
      left.getDate() === right.getDate(),
  );
}

export function DatePicker({ className, max, min, name, onChange, value }: DatePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedDate = useMemo(() => parseDate(value), [value]);
  const minDate = useMemo(() => parseDate(min ?? ""), [min]);
  const maxDate = useMemo(() => parseDate(max ?? ""), [max]);
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => selectedDate ?? new Date());

  useEffect(() => {
    if (selectedDate) {
      setViewDate(selectedDate);
    }
  }, [selectedDate]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const days = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array.from({ length: firstDay }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1)),
    ];
  }, [viewDate]);

  function changeMonth(offset: number) {
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function isOutsideRange(date: Date) {
    return Boolean((minDate && date < minDate) || (maxDate && date > maxDate));
  }

  function handleTextChange(nextValue: string) {
    const nextDate = parseDate(nextValue);

    if (nextDate && isOutsideRange(nextDate)) {
      return;
    }

    onChange(nextValue);
  }

  return (
    <div className={cn("relative", className)} ref={containerRef}>
      <Input
        autoComplete="off"
        inputMode="numeric"
        max={max}
        min={min}
        name={name}
        onChange={(event) => handleTextChange(event.target.value)}
        placeholder="YYYY-MM-DD"
        value={value}
      />
      <Button
        aria-label="เปิดปฏิทิน"
        className="absolute right-0 top-0 h-9 w-9 px-0 text-neutral-500"
        onClick={() => setOpen((current) => !current)}
        title="เลือกวันที่"
        type="button"
        variant="ghost"
      >
        <CalendarDays className="h-4 w-4" />
      </Button>
      {open && (
        <div className="absolute left-0 top-11 z-50 w-72 rounded-md border border-neutral-200 bg-white p-3 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <Button
              aria-label="เดือนก่อนหน้า"
              className="h-8 w-8 px-0"
              onClick={() => changeMonth(-1)}
              type="button"
              variant="ghost"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-sm font-semibold text-neutral-950">
              {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
            </div>
            <Button
              aria-label="เดือนถัดไป"
              className="h-8 w-8 px-0"
              onClick={() => changeMonth(1)}
              type="button"
              variant="ghost"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs text-neutral-500">
            {WEEKDAYS.map((weekday) => (
              <div className="py-1" key={weekday}>
                {weekday}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {days.map((date, index) =>
              date ? (
                <Button
                  aria-label={`เลือกวันที่ ${formatDate(date)}`}
                  className={cn(
                    "h-8 w-8 px-0 text-xs",
                    sameDay(selectedDate, date) && "bg-neutral-900 text-white hover:bg-neutral-800",
                  )}
                  disabled={isOutsideRange(date)}
                  key={formatDate(date)}
                  onClick={() => {
                    onChange(formatDate(date));
                    setOpen(false);
                  }}
                  type="button"
                  variant={sameDay(selectedDate, date) ? "default" : "ghost"}
                >
                  {date.getDate()}
                </Button>
              ) : (
                <span className="h-8 w-8" key={`empty-${index}`} />
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}
