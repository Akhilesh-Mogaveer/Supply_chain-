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
  glowBars = false,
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
        variant === "executive"
          ? "executive-panel executive-panel-gold-bright flex flex-col gap-4 rounded-xl p-4 sm:p-5"
          : variant === "cosmic"
          ? "flex flex-col gap-3"
          : "steampunk-panel flex flex-col gap-4 rounded-lg border border-seam bg-carbon p-5"
      }
    >
      <div
        className={`flex items-start justify-between gap-3 ${
          variant === "executive" ? "border-b border-[#E5B84B]/25 pb-3" : ""
        }`}
      >
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <div className="flex items-center gap-2">
            {icon ? <span className="shrink-0 text-[#E5B84B]">{icon}</span> : null}
            <h3
              className={
                variant === "executive"
                  ? "font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base"
                  : "font-industrial m-0 text-sm font-semibold tracking-[0.03em] text-[#F6ECD4]"
              }
            >
              {title}
            </h3>
          </div>
          {subtitle ? (
            <p
              className={`mt-1 mb-0 text-xs leading-relaxed ${
                variant === "executive" ? "text-[#879AB8]" : "text-slate-400"
              }`}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 ${
            variant === "executive"
              ? "executive-control-gold text-[#DDE6F3] hover:text-[#F5D77F]"
              : "border-seam-strong bg-basalt text-slate-200 hover:border-[#D99B38] hover:text-white"
          }`}
        >
          <Table
            size={15}
            strokeWidth={1.5}
            aria-hidden="true"
            className={variant === "executive" ? "text-[#E5B84B]" : "text-[#F5B841]"}
          />
          <span>{showTable ? "Bar view" : "Table view"}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="m-0 text-xs text-slate-400">No chart records available for the active filter.</p>
      ) : showTable ? (
        <div
          className={`overflow-x-auto rounded-lg border ${
            variant === "executive"
              ? "border-[#1A335C] bg-[#050C18]/80"
              : "border-seam bg-basalt"
          }`}
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className={`border-b text-xs ${
                  variant === "executive"
                    ? "border-[#1A335C] bg-[#071326] text-[#E5B84B]"
                    : "border-seam bg-basalt text-[#A8987D]"
                }`}
              >
                <th className="px-3.5 py-2.5 font-medium">Entity</th>
                <th className="px-3.5 py-2.5 text-right font-medium whitespace-nowrap">
                  Value{unit ? ` (${unit})` : ""}
                </th>
                {secondaryLabel ? (
                  <th className="px-3.5 py-2.5 text-right font-medium whitespace-nowrap">
                    {secondaryLabel}
                  </th>
                ) : null}
                {items.some((i) => i.category) ? (
                  <th className="px-3.5 py-2.5 font-medium">Category</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-seam/60">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedId === item.id
                      ? "bg-[#E5B84B]/14"
                      : "hover:bg-[#E5B84B]/[0.06]"
                  }
                >
                  <td className="px-3 py-2.5 text-slate-200">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className="text-left font-medium text-slate-100 underline decoration-[#E5B84B]/45 underline-offset-4 transition-colors hover:text-[#F5D77F] hover:decoration-[#F5D77F]"
                      >
                        {item.label}
                      </button>
                    ) : (
                      item.label
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-100">
                    {formatVal(item.value, valueDecimals)}
                    {formatInlineUnit()}
                  </td>
                  {secondaryLabel ? (
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-300">
                      {item.secondaryValue !== undefined
                        ? `${formatVal(item.secondaryValue, secondaryDecimals)}${formatInlineUnit()}`
                        : "—"}
                    </td>
                  ) : null}
                  {items.some((i) => i.category) ? (
                    <td className="px-3 py-2.5 text-slate-300">{item.category ?? "—"}</td>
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
            const barColor = item.color ?? "#D99B38";

            return (
              <div
                key={item.id}
                className={`grid items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors duration-150 sm:gap-3 sm:px-2.5 ${
                  variant === "cosmic"
                    ? "grid-cols-[minmax(95px,132px)_minmax(0,1fr)_auto]"
                    : "grid-cols-[minmax(88px,120px)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(120px,200px)_minmax(0,1fr)_auto]"
                } ${
                  isSelected
                    ? "bg-[#E5B84B]/14 ring-1 ring-[#E5B84B]/55"
                    : "hover:bg-[#E5B84B]/[0.06]"
                }`}
              >
                <div className="min-w-0">
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      title={item.label}
                      className="w-full truncate text-left text-xs font-medium text-slate-100 transition-colors hover:text-[#F5D77F]"
                    >
                      {item.label}
                    </button>
                  ) : (
                    <div className="truncate text-xs font-medium text-slate-100" title={item.label}>
                      {item.label}
                    </div>
                  )}
                  {item.subLabel ? (
                    <div className="truncate text-[11px] text-slate-400">
                      {item.subLabel}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <div
                    role="img"
                    aria-label={`${item.label}: ${item.value}${unit}`}
                    className={`h-2.5 w-full overflow-hidden rounded-full ${
                      variant === "executive" ? "bg-[#050C18]" : "bg-abyss"
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: barColor,
                        boxShadow: glowBars
                          ? barColor.toUpperCase() === "#10B981"
                            ? "0 0 12px rgba(16, 185, 129, 0.50), 0 0 4px rgba(52, 211, 153, 0.35)"
                            : `0 0 12px ${barColor}66`
                          : undefined,
                      }}
                    />
                  </div>
                  {secPct !== null ? (
                    <div
                      className={`h-1.5 w-full overflow-hidden rounded-full ${
                        variant === "executive" ? "bg-[#091529]" : "bg-abyss"
                      }`}
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-200 ${
                          variant === "executive" ? "bg-[#5B79A6]" : "bg-slate-500"
                        }`}
                        style={{
                          width: `${secPct}%`,
                          boxShadow:
                            glowBars && variant === "executive"
                              ? "0 0 10px rgba(96, 128, 178, 0.55)"
                              : undefined,
                        }}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="min-w-[52px] shrink-0 text-right font-mono text-xs font-medium tabular-nums text-slate-100 sm:min-w-[64px]">
                  {isCompactUnit ? (
                    <>
                      {formatVal(item.value, valueDecimals)}
                      {formatInlineUnit()}
                    </>
                  ) : (
                    <div className="flex flex-col items-end leading-tight">
                      <span>{formatVal(item.value, valueDecimals)}</span>
                      <span className="text-[10px] font-normal text-[#7C8CA4]">{unitTrimmed}</span>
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
