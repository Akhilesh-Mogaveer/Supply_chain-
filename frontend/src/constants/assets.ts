/**
 * Centralized verified paths for SupplySight visual assets stored under
 * `frontend/public/assets/supplysight/`.
 */
export const SUPPLYSIGHT_ASSETS = {
  analytics: {
    commandCenter: "/assets/supplysight/analytics/supply-chain-command-center.png",
    analytics: "/assets/supplysight/analytics/supply-chain-analytics.png",
    disruption: "/assets/supplysight/analytics/supply-chain-disruption.png",
    resilienceAnalysis: "/assets/supplysight/analytics/risk-resilience-analysis.png",
    riskProtection: "/assets/supplysight/analytics/risk-protection.png",
  },
  backgrounds: {
    sidebar: "/assets/supplysight/backgrounds/dashboard-sidebar-background.png",
  },
  infrastructure: {
    digital: "/assets/supplysight/infrastructure/digital-infrastructure.png",
  },
  logistics: {
    global: "/assets/supplysight/logistics/global-logistics.png",
    smartWarehousing: "/assets/supplysight/logistics/smart-warehousing.png",
  },
  manufacturing: {
    semiconductor: "/assets/supplysight/manufacturing/semiconductor-manufacturing.png",
  },
  network: {
    geographicIntelligence: "/assets/supplysight/network/global-geographic-intelligence.png",
    globalBackground: "/assets/supplysight/network/global-network-background.png",
    supplierConnectivity: "/assets/supplysight/network/supplier-network-connectivity.png",
  },
} as const;
