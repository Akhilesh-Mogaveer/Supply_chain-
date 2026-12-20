import type { ReactNode } from "react";
import { EmptyState } from "./AsyncStates";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  emptyTitle = "No records found",
  emptyMessage = "Try broadening the active filters.",
}: {
  caption: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyMessage?: string;
}) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }

  return (
    <div className="nb-panel overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--ink)] uppercase">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-3.5 py-2.5 whitespace-nowrap ${
                  col.align === "right" ? "text-right" : "text-left"
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ink)]/20">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="transition-colors hover:bg-[var(--surface-alt)]">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3.5 py-2.5 align-middle text-[var(--ink)] ${
                    col.align === "right" ? "text-right font-mono tabular-nums" : "text-left"
                  }`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface FilterOption {
  label: string;
  value: string;
}

export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Filter records...",
  selects = [],
  actions,
}: {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  selects?: Array<{
    id: string;
    label: string;
    value: string;
    onChange: (val: string) => void;
    options: FilterOption[];
  }>;
  actions?: ReactNode;
}) {
  return (
    <div className="nb-panel flex flex-wrap items-end justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-end gap-3">
        {onSearchChange !== undefined ? (
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="sccs-filter-search" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Search
            </label>
            <input
              id="sccs-filter-search"
              type="search"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="nb-input h-9 w-full max-w-[240px] min-w-[160px] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>
        ) : null}

        {selects.map((sel) => (
          <div key={sel.id} className="flex min-w-0 max-w-full flex-col gap-1">
            <label htmlFor={sel.id} className="text-[11px] font-semibold text-[var(--ink-soft)]">
              {sel.label}
            </label>
            <select
              id={sel.id}
              value={sel.value}
              onChange={(e) => sel.onChange(e.target.value)}
              className="nb-input h-9 w-full max-w-full min-w-0 px-3 text-xs text-[var(--ink)]"
            >
              {sel.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
