import { useState, type ReactNode } from "react";
import { Table } from "lucide-react";

export interface BarDatum {
  id: string;
  label: string;
  value: number;
  secondaryValue?: number;
  subLabel?: string;
  color?: string;
  category?: string;
}

interface HorizontalBarChartProps {
  title: string;
  subtitle?: string;
  items: BarDatum[];
  maxValue?: number;
  unit?: string;
  onSelect?: (item: BarDatum) => void;
  selectedId?: string | null;
  secondaryLabel?: string;
  variant?: "default" | "cosmic" | "executive";
  icon?: ReactNode;
  glowBars?: boolean;
  className?: string;
}

export function HorizontalBarChart({
  title,
  subtitle,
  items,
  maxValue,
  unit = "",
  onSelect,
  selectedId,
  secondaryLabel,
  variant = "executive",
  icon,
  className = "",
}: HorizontalBarChartProps) {
  const [showTable, setShowTable] = useState(false);

  const computedMax =
    maxValue ??
    Math.max(
      1,
      ...items.map((it) => Math.max(it.value, it.secondaryValue ?? 0))
    );
  const valueDecimals = items.some((it) => it.value % 1 !== 0) ? 2 : 0;
  const secondaryDecimals = items.some(
    (it) => it.secondaryValue !== undefined && it.secondaryValue % 1 !== 0
  )
    ? 2
    : 0;

  const unitTrimmed = unit.trim();
  const isCompactUnit = !unitTrimmed || unitTrimmed === "%" || unitTrimmed.length <= 2;
  const formatVal = (val: number, decimals: number) =>
    val.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  const formatInlineUnit = () => {
    if (!unitTrimmed) return "";
    return unitTrimmed === "%" ? "%" : ` ${unitTrimmed}`;
  };

  return (
    <section
      aria-label={title}
      className={
        variant === "cosmic"
          ? `flex flex-col gap-3 ${className}`
          : `nb-panel flex flex-col gap-4 p-4 sm:p-5 ${className}`
      }
    >
      <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <div className="flex items-center gap-2">
            {icon ? <span className="shrink-0 text-[var(--ink)]">{icon}</span> : null}
            <h3 className="m-0 font-[family-name:var(--font-display)] text-sm font-bold tracking-[-0.02em] text-[var(--ink)] sm:text-base">
              {title}
            </h3>
          </div>
          {subtitle ? (
            <p className="mt-1 mb-0 text-xs leading-relaxed text-[var(--ink-soft)]">{subtitle}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="nb-button inline-flex h-8 shrink-0 items-center gap-1.5 !bg-[var(--surface)] px-2.5 text-xs hover:!bg-[var(--accent)]"
        >
          <Table size={15} strokeWidth={1.75} aria-hidden="true" className="text-[var(--ink)]" />
          <span>{showTable ? "Bar view" : "Table view"}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="m-0 text-xs text-[var(--ink-muted)]">
          No chart records available for the active filter.
        </p>
      ) : showTable ? (
        <div className="nb-well overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--ink)] uppercase">
                <th className="px-3.5 py-2.5">Entity</th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  Value{unit ? ` (${unit})` : ""}
                </th>
                {secondaryLabel ? (
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    {secondaryLabel}
                  </th>
                ) : null}
                {items.some((i) => i.category) ? <th className="px-3.5 py-2.5">Category</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedId === item.id
                      ? "bg-[var(--surface-alt)]"
                      : "transition-colors hover:bg-[var(--surface-alt)]"
                  }
                >
                  <td className="px-3.5 py-2.5 text-[var(--ink)]">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className="text-left font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 transition-colors hover:bg-[var(--accent)]"
                      >
                        {item.label}
                      </button>
                    ) : (
                      item.label
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--ink)]">
                    {formatVal(item.value, valueDecimals)}
                    {formatInlineUnit()}
                  </td>
                  {secondaryLabel ? (
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink-soft)]">
                      {item.secondaryValue !== undefined
                        ? `${formatVal(item.secondaryValue, secondaryDecimals)}${formatInlineUnit()}`
                        : "—"}
                    </td>
                  ) : null}
                  {items.some((i) => i.category) ? (
                    <td className="px-3.5 py-2.5 text-[var(--ink-soft)]">{item.category ?? "—"}</td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => {
            const pct = Math.max(0, Math.min(100, (item.value / computedMax) * 100));
            const secPct =
              item.secondaryValue !== undefined
                ? Math.max(0, Math.min(100, (item.secondaryValue / computedMax) * 100))
                : null;
            const isSelected = selectedId === item.id;
            const barColor = item.color ?? "var(--accent)";

            return (
              <div
                key={item.id}
                className={`grid items-center gap-2.5 px-2 py-1.5 transition-colors duration-100 sm:gap-3 sm:px-2.5 ${
                  variant === "cosmic"
                    ? "grid-cols-[minmax(95px,132px)_minmax(0,1fr)_auto]"
                    : "grid-cols-[minmax(88px,120px)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(120px,200px)_minmax(0,1fr)_auto]"
                } ${
                  isSelected
                    ? "border-2 border-[var(--ink)] bg-[var(--surface-alt)]"
                    : "border-2 border-transparent hover:bg-[var(--surface-alt)]"
                }`}
              >
                <div className="min-w-0">
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      title={item.label}
                      className="w-full truncate text-left text-xs font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 transition-colors hover:bg-[var(--accent)]"
                    >
                      {item.label}
                    </button>
                  ) : (
                    <div
                      className="truncate text-xs font-semibold text-[var(--ink)]"
                      title={item.label}
                    >
                      {item.label}
                    </div>
                  )}
                  {item.subLabel ? (
                    <div className="truncate text-[11px] text-[var(--ink-muted)]">
                      {item.subLabel}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <div
                    role="img"
                    aria-label={`${item.label}: ${item.value}${unit}`}
                    className="h-[14px] w-full overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper)]"
                  >
                    <div
                      className="h-full border-r-2 border-[var(--ink)] transition-[width] duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                  {secPct !== null ? (
                    <div className="h-[10px] w-full overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper)]">
                      <div
                        className="h-full border-r-2 border-[var(--ink)] bg-[var(--accent-2)] transition-[width] duration-200"
                        style={{
                          width: `${secPct}%`,
                        }}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="min-w-[52px] shrink-0 text-right font-mono text-xs font-bold tabular-nums text-[var(--ink)] sm:min-w-[64px]">
                  {isCompactUnit ? (
                    <>
                      {formatVal(item.value, valueDecimals)}
                      {formatInlineUnit()}
                    </>
                  ) : (
                    <div className="flex flex-col items-end leading-tight">
                      <span>{formatVal(item.value, valueDecimals)}</span>
                      <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                        {unitTrimmed}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
