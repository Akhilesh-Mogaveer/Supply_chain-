import type {
  ApiResponse,
  CompanyDetailData,
  CompanySummaryItem,
  CriticalityDetailData,
  CriticalityItem,
  HealthData,
  MultiSimulationData,
  NetworkGraphData,
  NetworkSummaryData,
  RankStabilityItem,
  RecommendedScenarioItem,
  ResilienceSummaryData,
  ScenarioRiskComparisonItem,
  SensitivitySchemeItem,
  SingleSimulationData,
  ValidationSummaryData,
  VulnerabilityDetailData,
  VulnerabilityItem,
} from "../types/sccs";
import type {
  IndustryType,
  OperationalCatalogData,
  OperationalCompaniesData,
  OperationalCompatibilityData,
  OperationalCompatibilityRequest,
  OperationalOverviewData,
  OperationalScenarioValidationData,
  OperationalSimulationData,
  OperationalSimulationRequest,
} from "../types/operational";
import type {
  CombinedCompanyComparison,
  CombinedCompareRequest,
  CombinedCompareResponse,
  CombinedComponentListData,
  CombinedDataQualityReport,
  CombinedExposureListData,
  CombinedOverviewReport,
  ComparisonClassification,
  EvidenceProvenanceTier,
  MappingStatus,
} from "../types/combined";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const API_V1 = `${API_BASE}/api/v1`;

export class ApiClientError extends Error {
  status: number;
  errorCode: string;

  constructor(message: string, status: number, errorCode = "API_ERROR") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== "") {
      qs.set(key, String(val));
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_V1}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  let parsed: ApiResponse<T> | null = null;
  try {
    parsed = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError(
      `Unexpected non-JSON response (${response.status})`,
      response.status,
      "INVALID_JSON"
    );
  }

  if (!response.ok || !parsed.success) {
    throw new ApiClientError(
      parsed.message || `Request failed with status ${response.status}`,
      response.status,
      parsed.meta?.error_code || `HTTP_${response.status}`
    );
  }

  return parsed;
}

export const sccsApi = {
  getHealth(signal?: AbortSignal) {
    return requestJson<HealthData>("/health", { signal });
  },

  getNetworkSummary(signal?: AbortSignal) {
    return requestJson<NetworkSummaryData>("/network/summary", { signal });
  },

  getNetworkGraph(
    params: {
      limit?: number;
      offset?: number;
      sector?: string;
      search?: string;
      include_scores?: boolean;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<NetworkGraphData>(`/network/graph${buildQuery(params)}`, { signal });
  },

  getCompanies(
    params: {
      search?: string;
      sector?: string;
      country?: string;
      sort_by?: string;
      sort_order?: "asc" | "desc";
      page?: number;
      page_size?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<CompanySummaryItem[]>(`/companies${buildQuery(params)}`, { signal });
  },

  getCompanyDetail(companyId: string, signal?: AbortSignal) {
    return requestJson<CompanyDetailData>(`/companies/${encodeURIComponent(companyId)}`, {
      signal,
    });
  },

  getCriticalityRankings(
    params: {
      search?: string;
      risk_category?: string;
      active_suppliers_only?: boolean;
      sort_order?: "asc" | "desc";
      page?: number;
      page_size?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<CriticalityItem[]>(`/risks/criticality${buildQuery(params)}`, { signal });
  },

  getCriticalityDetail(companyId: string, signal?: AbortSignal) {
    return requestJson<CriticalityDetailData>(
      `/risks/criticality/${encodeURIComponent(companyId)}`,
      { signal }
    );
  },

  getVulnerabilityRankings(
    params: {
      search?: string;
      risk_category?: string;
      single_supplier_only?: boolean;
      sort_order?: "asc" | "desc";
      page?: number;
      page_size?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<VulnerabilityItem[]>(`/risks/vulnerability${buildQuery(params)}`, {
      signal,
    });
  },

  getVulnerabilityDetail(companyId: string, signal?: AbortSignal) {
    return requestJson<VulnerabilityDetailData>(
      `/risks/vulnerability/${encodeURIComponent(companyId)}`,
      { signal }
    );
  },

  runSingleSimulation(payload: { target_company_id: string; scenario_id?: string }) {
    return requestJson<SingleSimulationData>("/simulations/single", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  runMultiSimulation(payload: { target_company_ids: string[]; scenario_id?: string }) {
    return requestJson<MultiSimulationData>("/simulations/multiple", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getRecommendedScenarios(signal?: AbortSignal) {
    return requestJson<RecommendedScenarioItem[]>("/scenarios/recommended", { signal });
  },

  compareScenarios(
    params: { scenario_ids?: string[]; scenario_type?: "single" | "multi" } = {},
    signal?: AbortSignal
  ) {
    const qs = new URLSearchParams();
    if (params.scenario_ids && params.scenario_ids.length > 0) {
      for (const sid of params.scenario_ids) {
        qs.append("scenario_ids", sid);
      }
    }
    if (params.scenario_type) {
      qs.set("scenario_type", params.scenario_type);
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<ScenarioRiskComparisonItem[]>(`/scenarios/compare${suffix}`, { signal });
  },

  getCompanyResilience(companyId: string, signal?: AbortSignal) {
    return requestJson<ResilienceSummaryData>(
      `/resilience/${encodeURIComponent(companyId)}`,
      { signal }
    );
  },

  getValidationSummary(signal?: AbortSignal) {
    return requestJson<ValidationSummaryData>("/validation/summary", { signal });
  },

  getRankStability(
    params: {
      search?: string;
      consistently_top_10?: boolean;
      consistently_top_20?: boolean;
      page?: number;
      page_size?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<RankStabilityItem[]>(`/validation/rank-stability${buildQuery(params)}`, {
      signal,
    });
  },

  getSensitivity(signal?: AbortSignal) {
    return requestJson<SensitivitySchemeItem[]>("/validation/sensitivity", { signal });
  },

  // --- Phase O4 Operational Intelligence endpoints ---

  getOperationalOverview(params: { refresh?: boolean } = {}, signal?: AbortSignal) {
    return requestJson<OperationalOverviewData>(
      `/operational/overview${buildQuery(params)}`,
      { signal }
    );
  },

  getOperationalCompanies(
    params: {
      industry?: IndustryType;
      company_id?: string;
      search?: string;
      limit?: number;
      offset?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<OperationalCompaniesData>(
      `/operational/companies${buildQuery(params)}`,
      { signal }
    );
  },

  getOperationalCatalog(
    params: {
      industry?: IndustryType;
      product_id?: string;
      component_id?: string;
      include_scenario?: boolean;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<OperationalCatalogData>(
      `/operational/catalog${buildQuery(params)}`,
      { signal }
    );
  },

  validateOperationalScenarios(params: { refresh?: boolean } = {}, signal?: AbortSignal) {
    return requestJson<OperationalScenarioValidationData>(
      `/operational/scenarios/validate${buildQuery(params)}`,
      { signal }
    );
  },

  evaluateOperationalCompatibility(
    payload: OperationalCompatibilityRequest,
    signal?: AbortSignal
  ) {
    return requestJson<OperationalCompatibilityData>("/operational/compatibility", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    });
  },

  runOperationalSimulation(
    payload: OperationalSimulationRequest,
    signal?: AbortSignal
  ) {
    return requestJson<OperationalSimulationData>("/operational/simulate", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    });
  },

  // --- Phase O6 Combined Intelligence endpoints ---

  getCombinedOverview(
    params: { include_scenario?: boolean; refresh?: boolean } = {},
    signal?: AbortSignal
  ) {
    return requestJson<CombinedOverviewReport>(
      `/combined/overview${buildQuery(params)}`,
      { signal }
    );
  },

  getCombinedCompany(
    companyId: string,
    params: { include_scenario?: boolean } = {},
    signal?: AbortSignal
  ) {
    return requestJson<CombinedCompanyComparison>(
      `/combined/company/${encodeURIComponent(companyId)}${buildQuery(params)}`,
      { signal }
    );
  },

  getCombinedExposure(
    params: {
      industry?: IndustryType;
      sector?: string;
      classification?: ComparisonClassification;
      mapping_status?: MappingStatus;
      evidence_tier?: EvidenceProvenanceTier;
      include_scenario?: boolean;
      search?: string;
      limit?: number;
      offset?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<CombinedExposureListData>(
      `/combined/exposure${buildQuery(params)}`,
      { signal }
    );
  },

  getCombinedComponents(
    params: {
      industry?: IndustryType;
      component_id?: string;
      limited_alternatives_only?: boolean;
      include_scenario?: boolean;
      limit?: number;
      offset?: number;
    } = {},
    signal?: AbortSignal
  ) {
    return requestJson<CombinedComponentListData>(
      `/combined/components${buildQuery(params)}`,
      { signal }
    );
  },

  getCombinedDataQuality(params: { refresh?: boolean } = {}, signal?: AbortSignal) {
    return requestJson<CombinedDataQualityReport>(
      `/combined/data-quality${buildQuery(params)}`,
      { signal }
    );
  },

  compareCombinedCompanies(payload: CombinedCompareRequest, signal?: AbortSignal) {
    return requestJson<CombinedCompareResponse>("/combined/compare", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    });
  },
};

export const operationalApi = {
  getOverview: sccsApi.getOperationalOverview,
  getCompanies: sccsApi.getOperationalCompanies,
  getCatalog: sccsApi.getOperationalCatalog,
  validateScenarios: sccsApi.validateOperationalScenarios,
  evaluateCompatibility: sccsApi.evaluateOperationalCompatibility,
  runSimulation: sccsApi.runOperationalSimulation,
};

export const combinedApi = {
  getOverview: sccsApi.getCombinedOverview,
  getCompany: sccsApi.getCombinedCompany,
  getExposure: sccsApi.getCombinedExposure,
  getComponents: sccsApi.getCombinedComponents,
  getDataQuality: sccsApi.getCombinedDataQuality,
  compareCompanies: sccsApi.compareCombinedCompanies,
};
