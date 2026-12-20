export const BRAND_NAME = "SupplySight";
export const BRAND_SUBTITLE = "Supply Chain Intelligence";
export const BRAND_ICON_SRC = "/assets/branding/supply-chain-atlas-icon.png";

interface BrandLogoProps {
  variant?: "icon" | "full";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

const ICON_SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "h-7 w-7",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

/**
 * Centralized SupplySight brand mark rendering the official globe/network
 * logo asset in either icon-only or horizontal wordmark lockup form.
 */
export function BrandLogo({
  variant = "full",
  size = "md",
  subtitle,
}: BrandLogoProps) {
  const iconEl = (
    <img
      src={BRAND_ICON_SRC}
      alt={variant === "icon" ? BRAND_NAME : ""}
      aria-hidden={variant === "full" ? true : undefined}
      className={`${ICON_SIZE_CLASSES[size]} shrink-0 object-contain`}
    />
  );

  if (variant === "icon") {
    return iconEl;
  }

  return (
    <span className="inline-flex items-center gap-2.5">
      {iconEl}
      <span
        aria-hidden="true"
        className="h-6 w-0.5 shrink-0 bg-[var(--ink)]"
      />
      <span className="flex flex-col text-left leading-tight">
        <span className="font-[family-name:var(--font-display)] text-sm font-bold tracking-tight text-[var(--ink)] sm:text-base">
          Supply
          <span className="ml-0.5 rounded-[4px] bg-[var(--accent)] px-1 text-[var(--ink)]">
            Sight
          </span>
        </span>
        {subtitle ? (
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">{subtitle}</span>
        ) : null}
      </span>
    </span>
  );
}
