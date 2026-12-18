import { useState } from "react";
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
  variant?: "default" | "cosmic";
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
  variant = "default",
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
          ? "flex flex-col gap-3"
          : "flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h3 className="m-0 font-display text-sm font-medium tracking-tight text-slate-100">
            {title}
          </h3>
          {subtitle ? (
            <p
              className={`mt-1 mb-0 text-xs leading-relaxed ${
                variant === "cosmic" ? "text-slate-300/85" : "text-[#8B9BB4]"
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
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 ${
            variant === "cosmic"
              ? "border-sky-300/22 bg-[#081A36]/65 text-slate-200 hover:border-cyan-300/45 hover:text-white"
              : "border-seam-strong bg-basalt text-slate-200 hover:border-white/25 hover:text-slate-100"
          }`}
        >
          <Table
            size={15}
            strokeWidth={1.5}
            aria-hidden="true"
            className={variant === "cosmic" ? "text-cyan-300/80" : "text-[#7C8CA4]"}
          />
          <span>{showTable ? "Bar view" : "Table view"}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="m-0 text-xs text-[#7C8CA4]">No chart records available for the active filter.</p>
      ) : showTable ? (
        <div
          className={`overflow-x-auto rounded-lg border ${
            variant === "cosmic" ? "border-sky-300/18 bg-[#051126]/45" : "border-seam"
          }`}
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className={`border-b text-xs ${
                  variant === "cosmic"
                    ? "border-sky-300/16 bg-[#081934]/65 text-slate-300"
                    : "border-seam bg-basalt text-[#8B9BB4]"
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
            <tbody
              className={
                variant === "cosmic" ? "divide-y divide-sky-300/10" : "divide-y divide-seam/60"
              }
            >
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedId === item.id ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                  }
                >
                  <td className="px-3 py-2.5 text-slate-200">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className={`text-left font-medium text-slate-100 underline underline-offset-4 transition-colors ${
                          variant === "cosmic"
                            ? "decoration-cyan-300/30 hover:text-cyan-200 hover:decoration-cyan-300/70"
                            : "decoration-white/20 hover:text-teal-300 hover:decoration-teal-400/50"
                        }`}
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
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-indigo-300">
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
            const barColor = item.color ?? "#2DD4BF";

            return (
              <div
                key={item.id}
                className={`grid items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors duration-150 sm:gap-3 sm:px-2.5 ${
                  variant === "cosmic"
                    ? "grid-cols-[minmax(95px,132px)_minmax(0,1fr)_auto]"
                    : "grid-cols-[minmax(88px,120px)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(120px,200px)_minmax(0,1fr)_auto]"
                } ${
                  isSelected
                    ? "bg-white/[0.06] ring-1 ring-white/20"
                    : variant === "cosmic"
                      ? "hover:bg-sky-400/[0.07]"
                      : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="min-w-0">
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      title={item.label}
                      className={`w-full truncate text-left text-xs font-medium text-slate-100 transition-colors ${
                        variant === "cosmic" ? "hover:text-cyan-200" : "hover:text-teal-300"
                      }`}
                    >
                      {item.label}
                    </button>
                  ) : (
                    <div className="truncate text-xs font-medium text-slate-100" title={item.label}>
                      {item.label}
                    </div>
                  )}
                  {item.subLabel ? (
                    <div
                      className={`truncate text-[11px] ${
                        variant === "cosmic" ? "text-slate-400" : "text-[#7C8CA4]"
                      }`}
                    >
                      {item.subLabel}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <div
                    role="img"
                    aria-label={`${item.label}: ${item.value}${unit}`}
                    className={`h-2 w-full overflow-hidden rounded-[3px] ${
                      variant === "cosmic"
                        ? "border border-sky-300/12 bg-[#040E22]/75"
                        : "bg-abyss"
                    }`}
                  >
                    <div
                      className="h-full rounded-[3px] transition-[width] duration-300"
                      style={{ width: `${pct}%`, backgroundColor: barColor }}
                    />
                  </div>
                  {secPct !== null ? (
                    <div
                      className={`h-1.5 w-full overflow-hidden rounded-[3px] ${
                        variant === "cosmic" ? "bg-[#040E22]/75" : "bg-abyss"
                      }`}
                    >
                      <div
                        className="h-full rounded-[3px] bg-indigo-400 transition-[width] duration-300"
                        style={{ width: `${secPct}%` }}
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
