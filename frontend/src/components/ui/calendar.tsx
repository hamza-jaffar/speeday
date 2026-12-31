import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { cn } from "cn";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-2", className)}
      classNames={{
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "flex flex-col gap-4",
        month_caption: "flex h-7 items-center justify-center px-8",
        caption_label: "text-sm font-semibold text-foreground",
        nav: "absolute inset-x-0 top-0 z-10 flex w-full items-center justify-between",
        button_previous:
          "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-accent hover:text-accent-foreground",
        button_next:
          "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-accent hover:text-accent-foreground",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday:
          "w-8 text-center text-[11px] font-medium text-muted-foreground",
        week: "mt-1 flex w-full",
        day: "relative h-8 w-8 p-0 text-center text-sm",
        day_button:
          "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-sm font-normal transition hover:bg-accent hover:text-accent-foreground focus:outline-none",
        selected:
          "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground [&>button]:font-semibold",
        today: "[&>button]:border [&>button]:border-primary/40",
        outside: "text-muted-foreground/50",
        disabled: "pointer-events-none opacity-40",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? (
            <ChevronLeftIcon className="h-4 w-4" />
          ) : (
            <ChevronRightIcon className="h-4 w-4" />
          ),
      }}
      {...props}
    />
  );
}

export { Calendar };
