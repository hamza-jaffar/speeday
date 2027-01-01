import { useState } from "react";
import { ClockIcon } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TIME_SLOTS = [
  "08:00 AM",
  "08:30 AM",
  "09:00 AM",
  "09:30 AM",
  "10:00 AM",
  "10:30 AM",
  "11:00 AM",
  "11:30 AM",
  "12:00 PM",
  "12:30 PM",
  "01:00 PM",
  "01:30 PM",
  "02:00 PM",
  "02:30 PM",
  "03:00 PM",
  "03:30 PM",
  "04:00 PM",
  "04:30 PM",
  "05:00 PM",
  "05:30 PM",
  "06:00 PM",
  "06:30 PM",
  "07:00 PM",
  "07:30 PM",
  "08:00 PM",
  "08:30 PM",
  "09:00 PM",
];

const PRESET_RANGES = [
  "09:00 AM - 12:00 PM",
  "12:00 PM - 03:00 PM",
  "02:00 PM - 05:00 PM",
  "05:00 PM - 08:00 PM",
];

interface TimeRangePickerProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function TimeRangePicker({
  id,
  value = "",
  onChange,
  placeholder = "Select time window",
  disabled = false,
  className,
}: TimeRangePickerProps) {
  const [open, setOpen] = useState(false);

  const parts = value.split(" - ").map((p) => p.trim());
  const startTime =
    parts[0] && TIME_SLOTS.includes(parts[0]) ? parts[0] : "02:00 PM";
  const endTime =
    parts[1] && TIME_SLOTS.includes(parts[1]) ? parts[1] : "05:00 PM";

  const startIdx = TIME_SLOTS.indexOf(startTime);
  const validEndSlots = TIME_SLOTS.filter((_, idx) => idx > startIdx);

  const handleStartChange = (nextStart: string | null) => {
    if (!nextStart) return;
    const nextStartIdx = TIME_SLOTS.indexOf(nextStart);
    const currentEndIdx = TIME_SLOTS.indexOf(endTime);
    const nextEnd =
      currentEndIdx > nextStartIdx
        ? endTime
        : (TIME_SLOTS[Math.min(nextStartIdx + 6, TIME_SLOTS.length - 1)] ??
          TIME_SLOTS[TIME_SLOTS.length - 1]);
    onChange(`${nextStart} - ${nextEnd}`);
  };

  const handleEndChange = (nextEnd: string | null) => {
    if (!nextEnd) return;
    onChange(`${startTime} - ${nextEnd}`);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        type="button"
        disabled={disabled}
        className={cn(
          "flex h-8 w-full items-center justify-between gap-2 rounded-md border border-input bg-background/40 px-2.5 text-left text-sm outline-none transition focus:border-primary disabled:cursor-not-allowed disabled:opacity-50",
          !value && "text-muted-foreground",
          className,
        )}
      >
        <span className="truncate">{value || placeholder}</span>
        <ClockIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="start">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">
                From
              </Label>
              <Select value={startTime} onValueChange={handleStartChange}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue>{startTime}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.slice(0, -1).map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {slot}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">
                To
              </Label>
              <Select value={endTime} onValueChange={handleEndChange}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue>{endTime}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {validEndSlots.map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {slot}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-muted-foreground">
              Quick Presets
            </Label>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_RANGES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onChange(preset);
                    setOpen(false);
                  }}
                  className={cn(
                    "rounded-md border px-2 py-1.5 text-[11px] font-medium transition hover:bg-accent hover:text-accent-foreground",
                    value === preset
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background/60 text-foreground",
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-2.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="h-8 rounded-md px-3 text-xs"
            >
              Clear
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-8 rounded-md px-3 text-xs font-semibold"
            >
              Done
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
