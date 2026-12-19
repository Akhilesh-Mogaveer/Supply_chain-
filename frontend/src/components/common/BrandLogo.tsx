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
        className="h-6 w-px shrink-0 bg-cyan-400/35"
      />
      <span className="flex flex-col leading-tight text-left">
        <span className="text-sm font-semibold tracking-tight text-white sm:text-base">
          Supply<span className="text-cyan-400">Sight</span>
        </span>
        {subtitle ? (
          <span className="text-[11px] font-medium text-slate-400">{subtitle}</span>
        ) : null}
      </span>
    </span>
  );
}
