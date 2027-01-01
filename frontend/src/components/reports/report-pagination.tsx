import { Button } from "@/components/ui/button";
import type { ReportPagination } from "@/types/report";

interface ReportPaginationFooterProps {
  pagination: ReportPagination | undefined;
  page: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}

export function ReportPaginationFooter({
  pagination,
  page,
  onPageChange,
  itemLabel = "records",
}: ReportPaginationFooterProps) {
  if (!pagination || pagination.total_pages <= 1) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground print:hidden">
      <span>
        Page {pagination.page} of {pagination.total_pages} (
        {pagination.total.toLocaleString()} {itemLabel})
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="rounded-md"
        >
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page >= pagination.total_pages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-md"
        >
          Next
        </Button>
      </div>
    </div>
  );
}
