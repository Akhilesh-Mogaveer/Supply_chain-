import { Search } from "lucide-react";

interface RiskFilterToolbarProps {
  subTab: "criticality" | "vulnerability";
  onSubTabChange: (tab: "criticality" | "vulnerability") => void;
  critCount: number;
  vulnCount: number;
  search: string;
  onSearchChange: (val: string) => void;
  riskCategory: string;
  onRiskCategoryChange: (val: string) => void;
  sortOrder: "desc" | "asc";
  onSortOrderChange: (val: "desc" | "asc") => void;
  activeOnly: boolean;
  onActiveOnlyChange: (checked: boolean) => void;
  singleSupplierOnly: boolean;
  onSingleSupplierOnlyChange: (checked: boolean) => void;
}

export function RiskFilterToolbar({
  subTab,
  onSubTabChange,
  critCount,
  vulnCount,
  search,
  onSearchChange,
  riskCategory,
  onRiskCategoryChange,
  sortOrder,
  onSortOrderChange,
  activeOnly,
  onActiveOnlyChange,
  singleSupplierOnly,
  onSingleSupplierOnlyChange,
}: RiskFilterToolbarProps) {
  return (
    <section
      aria-label="Risk Intelligence Filters"
      className="nb-panel px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex gap-1.5"
          role="tablist"
          aria-label="Risk analysis focus"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "criticality"}
            onClick={() => onSubTabChange("criticality")}
            className={`nb-button h-8 px-3 text-xs ${
              subTab === "criticality"
                ? ""
                : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
            }`}
          >
            Supplier Criticality ({critCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "vulnerability"}
            onClick={() => onSubTabChange("vulnerability")}
            className={`nb-button h-8 px-3 text-xs ${
              subTab === "vulnerability"
                ? ""
                : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
            }`}
          >
            Structural Vulnerability ({vulnCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              size={15}
              strokeWidth={1.8}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
            />
            <input
              aria-label="Search suppliers"
              placeholder="Search companies..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="nb-input h-9 pl-9 pr-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <select
            aria-label="Filter by risk category"
            value={riskCategory}
            onChange={(e) => onRiskCategoryChange(e.target.value)}
            className="nb-input h-9 px-3 text-xs text-[var(--ink)]"
          >
            <option value="">All categories</option>
            <option value="Critical">Critical (&ge;60)</option>
            <option value="High">High (40–60)</option>
            <option value="Moderate">Moderate (20–40)</option>
            <option value="Low">Low (&gt;0–20)</option>
          </select>

          <select
            aria-label="Sort rankings"
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as "desc" | "asc")}
            className="nb-input h-9 px-3 text-xs text-[var(--ink)]"
          >
            <option value="desc">Rank: Highest first</option>
            <option value="asc">Rank: Lowest first</option>
          </select>

          {subTab === "criticality" ? (
            <label
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-[4px] border-2 border-[var(--ink)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors ${
                activeOnly
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(e) => onActiveOnlyChange(e.target.checked)}
                className="accent-[var(--ink)]"
              />
              <span>Active suppliers only</span>
            </label>
          ) : (
            <label
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-[4px] border-2 border-[var(--ink)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors ${
                singleSupplierOnly
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              <input
                type="checkbox"
                checked={singleSupplierOnly}
                onChange={(e) => onSingleSupplierOnlyChange(e.target.checked)}
                className="accent-[var(--ink)]"
              />
              <span>Single recorded supplier only</span>
            </label>
          )}
        </div>
      </div>
    </section>
  );
}
