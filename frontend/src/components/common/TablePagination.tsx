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
 * Neo-Brutalist pagination bar displaying record range, Previous/Next controls,
 * and numbered page buttons.
 */
export function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  entityLabel = "records",
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startEntry = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endEntry = Math.min(safePage * pageSize, totalItems);
  const tokens = buildPageTokens(safePage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <p className="m-0 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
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
          className="nb-button h-8 !bg-[var(--surface)] px-2.5 text-xs hover:!bg-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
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
              className={`nb-button h-8 min-w-8 px-2 font-mono text-xs tabular-nums ${
                tok === safePage
                  ? ""
                  : "!bg-[var(--surface)] !font-medium hover:!bg-[var(--accent)]"
              }`}
            >
              {tok}
            </button>
          ) : (
            <span
              key={tok}
              aria-hidden="true"
              className="px-1 font-mono text-xs text-[var(--ink-muted)]"
            >
              &hellip;
            </span>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="nb-button h-8 !bg-[var(--surface)] px-2.5 text-xs hover:!bg-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </nav>
    </div>
  );
}
