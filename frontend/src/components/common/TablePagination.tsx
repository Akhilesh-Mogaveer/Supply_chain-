interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  entityLabel?: string;
  variant?: "default" | "executive";
}

type PageToken = number | "ellipsis-left" | "ellipsis-right";

function buildPageTokens(current: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(totalPages - 1, current + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis-left");
  }
  for (let p = windowStart; p <= windowEnd; p++) {
    tokens.push(p);
  }
  if (windowEnd < totalPages - 1) {
    tokens.push("ellipsis-right");
  }
  tokens.push(totalPages);
  return tokens;
}

/**
 * Shared dark cosmic/slate pagination bar displaying exact record range,
 * Previous/Next controls, and accessible compact page number buttons.
 */
export function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  entityLabel = "records",
  variant = "executive",
}: TablePaginationProps) {
  const isExecutive = variant === "executive";
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startEntry = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endEntry = Math.min(safePage * pageSize, totalItems);
  const tokens = buildPageTokens(safePage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <p
        className={`m-0 font-mono text-xs tabular-nums ${
          isExecutive ? "text-[#879AB8]" : "text-[#A8987D]"
        }`}
      >
        {totalItems > 0
          ? `Showing ${startEntry}–${endEntry} of ${totalItems} ${entityLabel}`
          : `Showing 0 of 0 ${entityLabel}`}
      </p>

      <nav
        aria-label={`Pagination for ${entityLabel}`}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            isExecutive
              ? "executive-control-gold text-[#DDE6F3] hover:text-[#F5D77F]"
              : "border-seam-strong bg-basalt text-slate-200 hover:border-[#D99B38] hover:text-white"
          }`}
        >
          Previous
        </button>

        {tokens.map((tok) =>
          typeof tok === "number" ? (
            <button
              key={tok}
              type="button"
              aria-label={`Page ${tok}`}
              aria-current={tok === safePage ? "page" : undefined}
              onClick={() => onPageChange(tok)}
              className={`min-w-8 h-8 rounded-md border px-2 font-mono text-xs tabular-nums transition-colors ${
                tok === safePage
                  ? isExecutive
                    ? "border-[#F5D77F] bg-[#E5B84B] font-semibold text-[#061020] shadow-[0_0_12px_rgba(229,184,75,0.28)]"
                    : "border-[#F5B841] bg-[#D99B38] font-semibold text-[#120D08]"
                  : isExecutive
                  ? "executive-control-gold text-[#C9D3E5] hover:text-[#F5D77F]"
                  : "border-seam-strong bg-basalt text-slate-300 hover:border-[#D99B38] hover:text-white"
              }`}
            >
              {tok}
            </button>
          ) : (
            <span
              key={tok}
              aria-hidden="true"
              className="px-1 font-mono text-xs text-slate-500"
            >
              &hellip;
            </span>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            isExecutive
              ? "executive-control-gold text-[#DDE6F3] hover:text-[#F5D77F]"
              : "border-seam-strong bg-basalt text-slate-200 hover:border-[#D99B38] hover:text-white"
          }`}
        >
          Next
        </button>
      </nav>
    </div>
  );
}
