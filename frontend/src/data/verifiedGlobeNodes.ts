export type GlobeCategory =
  | "Manufacturing"
  | "Shipping"
  | "Suppliers"
  | "Aviation"
  | "Warehousing"
  | "Logistics";

export interface VerifiedGlobeNode {
  id: string;
  label: string;
  companyId: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  category: GlobeCategory;
  provenance: "operational_facility" | "structural_graph";
  highlightColor?: string;
}

export interface VerifiedGlobeArc {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label: string;
  evidenceStatus: "disclosed" | "candidate" | "structural";
}

/**
 * Verified SCCS geographic locations derived directly from:
 * - `data/operational/processed/facilities.csv` (verified manufacturing, warehouse & processing cities)
 * - `data/processed/clean_companies.csv` (recorded international structural hubs: UK, Ireland, Canada, USA)
 * Zero synthetic company locations or unverified routes are invented.
 */
export const VERIFIED_GLOBE_NODES: VerifiedGlobeNode[] = [
  {
    id: "tsm_hsinchu",
    label: "TSMC Fab — Hsinchu",
    companyId: "tsm",
    city: "Hsinchu",
    country: "TW",
    lat: 24.8138,
    lon: 120.9675,
    category: "Manufacturing",
    provenance: "operational_facility",
  },
  {
    id: "nvda_santa_clara",
    label: "NVIDIA — Santa Clara",
    companyId: "nvda",
    city: "Santa Clara, CA",
    country: "US",
    lat: 37.3541,
    lon: -121.9552,
    category: "Suppliers",
    provenance: "operational_facility",
  },
  {
    id: "mu_hiroshima",
    label: "Micron Fab — Hiroshima",
    companyId: "mu",
    city: "Hiroshima",
    country: "JP",
    lat: 34.3853,
    lon: 132.4553,
    category: "Manufacturing",
    provenance: "operational_facility",
  },
  {
    id: "mu_boise",
    label: "Micron Fab — Boise",
    companyId: "mu",
    city: "Boise, ID",
    country: "US",
    lat: 43.615,
    lon: -116.2023,
    category: "Manufacturing",
    provenance: "operational_facility",
  },
  {
    id: "intc_hillsboro",
    label: "Intel Fab — Hillsboro",
    companyId: "intc",
    city: "Hillsboro, OR",
    country: "US",
    lat: 45.5229,
    lon: -122.9898,
    category: "Manufacturing",
    provenance: "operational_facility",
  },
  {
    id: "tsm_phoenix",
    label: "TSMC Fab — Phoenix",
    companyId: "tsm",
    city: "Phoenix, AZ",
    country: "US",
    lat: 33.4484,
    lon: -112.074,
    category: "Manufacturing",
    provenance: "operational_facility",
  },
  {
    id: "bwa_auburn_hills",
    label: "BorgWarner — Auburn Hills",
    companyId: "bwa",
    city: "Auburn Hills, MI",
    country: "US",
    lat: 42.6875,
    lon: -83.2341,
    category: "Suppliers",
    provenance: "operational_facility",
  },
  {
    id: "gm_detroit",
    label: "General Motors — Detroit",
    companyId: "gm",
    city: "Detroit, MI",
    country: "US",
    lat: 42.3314,
    lon: -83.0458,
    category: "Logistics",
    provenance: "operational_facility",
  },
  {
    id: "tsla_berlin",
    label: "Tesla Gigafactory — Berlin",
    companyId: "tsla",
    city: "Grünheide, Berlin",
    country: "DE",
    lat: 52.4,
    lon: 13.8,
    category: "Manufacturing",
    provenance: "operational_facility",
  },
  {
    id: "tsla_austin",
    label: "Tesla Gigafactory — Austin",
    companyId: "tsla",
    city: "Austin, TX",
    country: "US",
    lat: 30.2672,
    lon: -97.7431,
    category: "Logistics",
    provenance: "operational_facility",
  },
  {
    id: "mck_irving",
    label: "McKesson Distribution — Irving",
    companyId: "mck",
    city: "Irving, TX",
    country: "US",
    lat: 32.814,
    lon: -96.9489,
    category: "Warehousing",
    provenance: "operational_facility",
  },
  {
    id: "wst_kinston",
    label: "West Pharma — Kinston",
    companyId: "wst",
    city: "Kinston, NC",
    country: "US",
    lat: 35.2627,
    lon: -77.5816,
    category: "Suppliers",
    provenance: "operational_facility",
  },
  {
    id: "adm_decatur",
    label: "ADM Processing — Decatur",
    companyId: "adm",
    city: "Decatur, IL",
    country: "US",
    lat: 39.8403,
    lon: -88.9548,
    category: "Shipping",
    provenance: "operational_facility",
  },
  {
    id: "ntr_saskatoon",
    label: "Nutrien — Saskatoon",
    companyId: "ntr",
    city: "Saskatoon, SK",
    country: "CA",
    lat: 52.1579,
    lon: -106.6702,
    category: "Shipping",
    provenance: "operational_facility",
  },
  {
    id: "aptv_dublin",
    label: "Aptiv / Accenture — Dublin",
    companyId: "acn",
    city: "Dublin",
    country: "IE",
    lat: 53.3498,
    lon: -6.2603,
    category: "Logistics",
    provenance: "structural_graph",
  },
  {
    id: "arm_uk",
    label: "Arm Holdings — Cambridge / UK",
    companyId: "arm",
    city: "United Kingdom",
    country: "GB",
    lat: 52.2053,
    lon: 0.1218,
    category: "Suppliers",
    provenance: "structural_graph",
  },
  {
    id: "amzn_seattle",
    label: "Amazon — US Cloud / Fulfillment Hub",
    companyId: "amzn",
    city: "Seattle, WA",
    country: "US",
    lat: 47.6062,
    lon: -122.3321,
    category: "Warehousing",
    provenance: "structural_graph",
  },
  {
    id: "boeing_arlington",
    label: "Boeing — Aerospace Defense Hub",
    companyId: "boeing",
    city: "Arlington, VA",
    country: "US",
    lat: 38.8816,
    lon: -77.091,
    category: "Aviation",
    provenance: "structural_graph",
  },
  {
    id: "lmt_bethesda",
    label: "Lockheed Martin — Aerospace Hub",
    companyId: "lmt",
    city: "Bethesda, MD",
    country: "US",
    lat: 38.9847,
    lon: -77.0947,
    category: "Aviation",
    provenance: "structural_graph",
  },
  {
    id: "qbts_canada",
    label: "D-Wave Quantum — Canada",
    companyId: "qbts",
    city: "Burnaby, BC",
    country: "CA",
    lat: 49.2488,
    lon: -122.9805,
    category: "Shipping",
    provenance: "structural_graph",
  },
];

/**
 * Verified directed connections backed exclusively by:
 * - Disclosed SEC filings (`data/operational/processed/supply_relationships.csv`)
 * - Recorded structural links (`data/processed/clean_relations.csv`)
 */
export const VERIFIED_GLOBE_ARCS: VerifiedGlobeArc[] = [
  {
    id: "rel_disc_tsm_nvda",
    fromNodeId: "tsm_hsinchu",
    toNodeId: "nvda_santa_clara",
    label: "TSMC (Hsinchu) -> NVIDIA (Santa Clara) [Disclosed]",
    evidenceStatus: "disclosed",
  },
  {
    id: "rel_disc_mu_nvda",
    fromNodeId: "mu_hiroshima",
    toNodeId: "nvda_santa_clara",
    label: "Micron (Hiroshima) -> NVIDIA (Santa Clara) [Disclosed]",
    evidenceStatus: "disclosed",
  },
  {
    id: "rel_disc_tsm_phx",
    fromNodeId: "tsm_hsinchu",
    toNodeId: "tsm_phoenix",
    label: "TSMC Taiwan -> Arizona Fab Expansion [Verified]",
    evidenceStatus: "disclosed",
  },
  {
    id: "rel_disc_bwa_gm",
    fromNodeId: "bwa_auburn_hills",
    toNodeId: "gm_detroit",
    label: "BorgWarner -> General Motors [Disclosed]",
    evidenceStatus: "disclosed",
  },
  {
    id: "rel_sec_nvda_tsla_de",
    fromNodeId: "nvda_santa_clara",
    toNodeId: "tsla_berlin",
    label: "NVIDIA -> Tesla Berlin Hub [Candidate]",
    evidenceStatus: "candidate",
  },
  {
    id: "rel_sec_nvda_tsla_tx",
    fromNodeId: "nvda_santa_clara",
    toNodeId: "tsla_austin",
    label: "NVIDIA -> Tesla Austin [Candidate]",
    evidenceStatus: "candidate",
  },
  {
    id: "rel_sec_mu_boise_nvda",
    fromNodeId: "mu_boise",
    toNodeId: "nvda_santa_clara",
    label: "Micron Boise -> NVIDIA [Disclosed]",
    evidenceStatus: "disclosed",
  },
  {
    id: "rel_sec_wst_mck",
    fromNodeId: "wst_kinston",
    toNodeId: "mck_irving",
    label: "Pharma Packaging -> Distribution [Candidate Chain]",
    evidenceStatus: "candidate",
  },
  {
    id: "rel_graph_arm_nvda",
    fromNodeId: "arm_uk",
    toNodeId: "nvda_santa_clara",
    label: "Arm Holdings (UK) -> NVIDIA [Recorded Graph]",
    evidenceStatus: "structural",
  },
  {
    id: "rel_graph_arm_amzn",
    fromNodeId: "arm_uk",
    toNodeId: "amzn_seattle",
    label: "Arm Holdings (UK) -> Amazon [Recorded Graph]",
    evidenceStatus: "structural",
  },
  {
    id: "rel_graph_nvda_acn",
    fromNodeId: "nvda_santa_clara",
    toNodeId: "aptv_dublin",
    label: "NVIDIA -> Accenture (Ireland) [Recorded Graph]",
    evidenceStatus: "structural",
  },
  {
    id: "rel_graph_intc_qbts",
    fromNodeId: "intc_hillsboro",
    toNodeId: "qbts_canada",
    label: "North America Semiconductor -> Canada Quantum Corridor [Recorded Graph]",
    evidenceStatus: "structural",
  },
  {
    id: "rel_graph_amzn_lmt",
    fromNodeId: "amzn_seattle",
    toNodeId: "lmt_bethesda",
    label: "Amazon -> Aerospace Hub [Recorded Graph]",
    evidenceStatus: "structural",
  },
  {
    id: "rel_graph_nvda_boeing",
    fromNodeId: "nvda_santa_clara",
    toNodeId: "boeing_arlington",
    label: "Semiconductor -> Aviation / Aerospace [Recorded Graph]",
    evidenceStatus: "structural",
  },
];
