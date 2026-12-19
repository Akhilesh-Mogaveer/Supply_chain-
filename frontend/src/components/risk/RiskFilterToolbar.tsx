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
      className="executive-panel rounded-xl px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex gap-1.5 rounded-lg border border-[#1A335C] bg-[#061020] p-1"
          role="tablist"
          aria-label="Risk analysis focus"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "criticality"}
            onClick={() => onSubTabChange("criticality")}
            className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors ${
              subTab === "criticality"
                ? "bg-[#E5B84B] text-[#061020] shadow-xs"
                : "text-[#B8C7DD] hover:text-[#F8F4EA]"
            }`}
          >
            Supplier Criticality ({critCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "vulnerability"}
            onClick={() => onSubTabChange("vulnerability")}
            className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors ${
              subTab === "vulnerability"
                ? "bg-[#E5B84B] text-[#061020] shadow-xs"
                : "text-[#B8C7DD] hover:text-[#F8F4EA]"
            }`}
          >
            Structural Vulnerability ({vulnCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#E5B84B]"
            />
            <input
              aria-label="Search suppliers"
              placeholder="Search companies..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-9 rounded-lg border border-[#284C85] bg-[#061020] pl-9 pr-3 text-xs text-[#F8F4EA] placeholder:text-[#7D92B2] focus:border-[#E5B84B] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by risk category"
            value={riskCategory}
            onChange={(e) => onRiskCategoryChange(e.target.value)}
            className="h-9 rounded-lg border border-[#284C85] bg-[#061020] px-3 text-xs text-[#F8F4EA] focus:border-[#E5B84B] focus:outline-none"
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
            className="h-9 rounded-lg border border-[#284C85] bg-[#061020] px-3 text-xs text-[#F8F4EA] focus:border-[#E5B84B] focus:outline-none"
          >
            <option value="desc">Rank: Highest first</option>
            <option value="asc">Rank: Lowest first</option>
          </select>

          {subTab === "criticality" ? (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#1A335C] bg-[#061020] px-3 py-1.5 text-xs text-[#C9D3E5]">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(e) => onActiveOnlyChange(e.target.checked)}
                className="accent-[#E5B84B]"
              />
              <span>Active suppliers only</span>
            </label>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#1A335C] bg-[#061020] px-3 py-1.5 text-xs text-[#C9D3E5]">
              <input
                type="checkbox"
                checked={singleSupplierOnly}
                onChange={(e) => onSingleSupplierOnlyChange(e.target.checked)}
                className="accent-[#E5B84B]"
              />
              <span>Single recorded supplier only</span>
            </label>
          )}
        </div>
      </div>
    </section>
  );
}
