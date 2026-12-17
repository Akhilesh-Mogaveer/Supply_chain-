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
}: HorizontalBarChartProps) {
  const [showTable, setShowTable] = useState(false);

  const computedMax =
    maxValue ??
    Math.max(
      1,
      ...items.map((it) => Math.max(it.value, it.secondaryValue ?? 0))
    );

  return (
    <section
      aria-label={title}
      className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-100">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-[#8B9BB4]">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-seam-strong bg-graphite px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/50 hover:text-teal-200"
        >
          <Table size={13} aria-hidden="true" />
          <span>{showTable ? "Bar View" : "Table View"}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="m-0 text-xs text-[#8B9BB4]">No chart records available for the active filter.</p>
      ) : showTable ? (
        <div className="overflow-x-auto rounded-lg border border-seam">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                <th className="px-3 py-2 font-semibold">Entity</th>
                <th className="px-3 py-2 font-semibold">Value{unit ? ` (${unit})` : ""}</th>
                {secondaryLabel ? <th className="px-3 py-2 font-semibold">{secondaryLabel}</th> : null}
                {items.some((i) => i.category) ? (
                  <th className="px-3 py-2 font-semibold">Category</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-seam/60">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedId === item.id ? "bg-teal-400/12" : "hover:bg-teal-400/[0.05]"
                  }
                >
                  <td className="px-3 py-2 text-slate-200">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className="rounded border border-seam-strong bg-basalt px-2 py-0.5 text-left font-medium text-slate-100 hover:border-teal-400/50"
                      >
                        {item.label}
                      </button>
                    ) : (
                      item.label
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-100">
                    {item.value.toFixed(item.value % 1 === 0 ? 0 : 2)}
                    {unit}
                  </td>
                  {secondaryLabel ? (
                    <td className="px-3 py-2 font-mono tabular-nums text-indigo-300">
                      {item.secondaryValue !== undefined
                        ? `${item.secondaryValue.toFixed(item.secondaryValue % 1 === 0 ? 0 : 2)}${unit}`
                        : "—"}
                    </td>
                  ) : null}
                  {items.some((i) => i.category) ? (
                    <td className="px-3 py-2 text-slate-300">{item.category ?? "—"}</td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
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
                className={`grid grid-cols-[minmax(115px,200px)_minmax(0,1fr)_68px] items-center gap-3 rounded-lg px-2 py-1.5 transition-colors ${
                  isSelected ? "bg-teal-400/12 ring-1 ring-teal-400/35" : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="min-w-0">
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      title={item.label}
                      className="w-full truncate text-left text-xs font-semibold text-slate-100 hover:text-teal-300"
                    >
                      {item.label}
                    </button>
                  ) : (
                    <div className="truncate text-xs font-semibold text-slate-100" title={item.label}>
                      {item.label}
                    </div>
                  )}
                  {item.subLabel ? (
                    <div className="truncate text-[11px] text-[#8B9BB4]">{item.subLabel}</div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <div
                    role="img"
                    aria-label={`${item.label}: ${item.value}${unit}`}
                    className="h-2.5 w-full overflow-hidden rounded-full border border-seam bg-abyss"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: barColor }}
                    />
                  </div>
                  {secPct !== null ? (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-abyss">
                      <div
                        className="h-full rounded-full bg-indigo-400 transition-all duration-300"
                        style={{ width: `${secPct}%` }}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="text-right font-mono text-xs font-semibold tabular-nums text-slate-100">
                  {item.value.toFixed(item.value % 1 === 0 ? 0 : 2)}
                  {unit}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
