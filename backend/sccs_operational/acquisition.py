"""
Public dataset acquisition and canonical Phase O1 normalization pipeline.

Downloads open public records from GLEIF, SEC EDGAR, OpenFDA, NHTSA vPIC, and
UN Comtrade Public Preview into `data/operational/raw/`, reconciles the 30-company
multi-industry master against `data/processed/clean_companies.csv`, writes schema-validated
CSVs under `data/operational/processed/` and `data/operational/scenarios/`, and generates
Phase O1 coverage/quality reports.
"""

from __future__ import annotations

import json
import re
import time
from datetime import date
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
import pandas as pd

from sccs_operational.ingestion import export_models_to_csv
from sccs_operational.paths import (
    get_operational_subdir,
    get_structural_companies_path,
    get_structural_relations_path,
)
from sccs_operational.profiling import OperationalProfileBundle, profile_operational_datasets
from sccs_operational.reporting import write_phase_o1_reports
from sccs_operational.schemas import (
    BuyerRequirementRecord,
    CompanyRecord,
    ComponentRecord,
    FacilityRecord,
    IndustryType,
    InventoryRecord,
    ProductBomItemRecord,
    ProductRecord,
    SourceRegistryEntry,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
    normalize_identifier,
)

PILOT_COMPANIES_SPEC: List[Dict[str, str]] = [
    # Electronics (8)
    {
        "company_id": "nvda",
        "ticker": "NVDA",
        "official_name": "NVIDIA Corporation",
        "gleif_query": "NVIDIA CORPORATION",
        "industry": "electronics",
        "business_role": "Fabless GPU & AI Accelerator Semiconductor Designer",
        "country": "USA",
        "website": "https://www.nvidia.com",
    },
    {
        "company_id": "amd",
        "ticker": "AMD",
        "official_name": "Advanced Micro Devices, Inc.",
        "gleif_query": "ADVANCED MICRO DEVICES, INC.",
        "industry": "electronics",
        "business_role": "Fabless CPU, GPU & Adaptive Compute Semiconductor Designer",
        "country": "USA",
        "website": "https://www.amd.com",
    },
    {
        "company_id": "intc",
        "ticker": "INTC",
        "official_name": "Intel Corporation",
        "gleif_query": "INTEL CORPORATION",
        "industry": "electronics",
        "business_role": "Integrated Device Manufacturer (IDM) & Semiconductor Foundry",
        "country": "USA",
        "website": "https://www.intel.com",
    },
    {
        "company_id": "mu",
        "ticker": "MU",
        "official_name": "Micron Technology, Inc.",
        "gleif_query": "MICRON TECHNOLOGY, INC.",
        "industry": "electronics",
        "business_role": "DRAM & NAND Flash Memory Semiconductor Manufacturer",
        "country": "USA",
        "website": "https://www.micron.com",
    },
    {
        "company_id": "txn",
        "ticker": "TXN",
        "official_name": "Texas Instruments Incorporated",
        "gleif_query": "TEXAS INSTRUMENTS INCORPORATED",
        "industry": "electronics",
        "business_role": "Analog & Embedded Processing Semiconductor IDM",
        "country": "USA",
        "website": "https://www.ti.com",
    },
    {
        "company_id": "avgo",
        "ticker": "AVGO",
        "official_name": "Broadcom Inc.",
        "gleif_query": "Broadcom Inc.",
        "industry": "electronics",
        "business_role": "Infrastructure & Networking Semiconductor Supplier",
        "country": "USA",
        "website": "https://www.broadcom.com",
    },
    {
        "company_id": "dell",
        "ticker": "DELL",
        "official_name": "Dell Technologies Inc.",
        "gleif_query": "Dell Technologies Inc.",
        "industry": "electronics",
        "business_role": "Enterprise Server, Storage & PC Hardware OEM",
        "country": "USA",
        "website": "https://www.dell.com",
    },
    {
        "company_id": "tsm",
        "ticker": "TSM",
        "official_name": "Taiwan Semiconductor Manufacturing Company Limited",
        "gleif_query": "Taiwan Semiconductor Manufacturing Company Limited",
        "industry": "electronics",
        "business_role": "Pure-Play Semiconductor Wafer Foundry",
        "country": "Taiwan",
        "website": "https://www.tsmc.com",
    },
    # Automotive (8)
    {
        "company_id": "tsla",
        "ticker": "TSLA",
        "official_name": "Tesla, Inc.",
        "gleif_query": "Tesla, Inc.",
        "industry": "automotive",
        "business_role": "Battery Electric Vehicle & Energy Systems OEM",
        "country": "USA",
        "website": "https://www.tesla.com",
        "nhtsa_query": "Tesla",
    },
    {
        "company_id": "f",
        "ticker": "F",
        "official_name": "Ford Motor Company",
        "gleif_query": "FORD MOTOR COMPANY",
        "industry": "automotive",
        "business_role": "Global Light & Commercial Vehicle OEM",
        "country": "USA",
        "website": "https://www.ford.com",
        "nhtsa_query": "Ford",
    },
    {
        "company_id": "gm",
        "ticker": "GM",
        "official_name": "General Motors Company",
        "gleif_query": "General Motors Company",
        "industry": "automotive",
        "business_role": "Global Vehicle OEM",
        "country": "USA",
        "website": "https://www.gm.com",
        "nhtsa_query": "General Motors",
    },
    {
        "company_id": "tm",
        "ticker": "TM",
        "official_name": "Toyota Motor Corporation",
        "gleif_query": "TOYOTA MOTOR CORPORATION",
        "industry": "automotive",
        "business_role": "Global Vehicle OEM",
        "country": "Japan",
        "website": "https://global.toyota",
        "nhtsa_query": "Toyota",
    },
    {
        "company_id": "aptv",
        "ticker": "APTV",
        "official_name": "Aptiv PLC",
        "gleif_query": "Aptiv PLC",
        "industry": "automotive",
        "business_role": "Tier-1 Electrical Architecture & Vehicle Compute Supplier",
        "country": "Ireland",
        "website": "https://www.aptiv.com",
    },
    {
        "company_id": "bwa",
        "ticker": "BWA",
        "official_name": "BorgWarner Inc.",
        "gleif_query": "BORGWARNER INC.",
        "industry": "automotive",
        "business_role": "Tier-1 Drivetrain & e-Propulsion Systems Supplier",
        "country": "USA",
        "website": "https://www.borgwarner.com",
    },
    {
        "company_id": "lea",
        "ticker": "LEA",
        "official_name": "Lear Corporation",
        "gleif_query": "LEAR CORPORATION",
        "industry": "automotive",
        "business_role": "Tier-1 Automotive Seating & E-Systems Supplier",
        "country": "USA",
        "website": "https://www.lear.com",
    },
    {
        "company_id": "alv",
        "ticker": "ALV",
        "official_name": "Autoliv, Inc.",
        "gleif_query": "AUTOLIV, INC.",
        "industry": "automotive",
        "business_role": "Tier-1 Automotive Passive Safety Systems Supplier",
        "country": "Sweden",
        "website": "https://www.autoliv.com",
    },
    # Pharmaceuticals (7)
    {
        "company_id": "pfe",
        "ticker": "PFE",
        "official_name": "Pfizer Inc.",
        "gleif_query": "PFIZER INC.",
        "industry": "pharmaceuticals",
        "business_role": "Biopharmaceutical & Vaccine Manufacturer",
        "country": "USA",
        "website": "https://www.pfizer.com",
        "fda_labeler": "Pfizer",
    },
    {
        "company_id": "jnj",
        "ticker": "JNJ",
        "official_name": "Johnson & Johnson",
        "gleif_query": "JOHNSON & JOHNSON",
        "industry": "pharmaceuticals",
        "business_role": "Biopharmaceutical & Medical Technology Manufacturer",
        "country": "USA",
        "website": "https://www.jnj.com",
        "fda_labeler": "Janssen",
    },
    {
        "company_id": "mrk",
        "ticker": "MRK",
        "official_name": "Merck & Co., Inc.",
        "gleif_query": "Merck & Co., Inc.",
        "industry": "pharmaceuticals",
        "business_role": "Biopharmaceutical & Vaccine Manufacturer",
        "country": "USA",
        "website": "https://www.merck.com",
        "fda_labeler": "Merck",
    },
    {
        "company_id": "lly",
        "ticker": "LLY",
        "official_name": "Eli Lilly and Company",
        "gleif_query": "ELI LILLY AND COMPANY",
        "industry": "pharmaceuticals",
        "business_role": "Biopharmaceutical & Metabolic Therapeutics Manufacturer",
        "country": "USA",
        "website": "https://www.lilly.com",
        "fda_labeler": "Lilly",
    },
    {
        "company_id": "tmo",
        "ticker": "TMO",
        "official_name": "Thermo Fisher Scientific Inc.",
        "gleif_query": "THERMO FISHER SCIENTIFIC INC.",
        "industry": "pharmaceuticals",
        "business_role": "Biopharma Instruments, Reagents & CDMO Services Supplier",
        "country": "USA",
        "website": "https://www.thermofisher.com",
    },
    {
        "company_id": "wst",
        "ticker": "WST",
        "official_name": "West Pharmaceutical Services, Inc.",
        "gleif_query": "WEST PHARMACEUTICAL SERVICES, INC.",
        "industry": "pharmaceuticals",
        "business_role": "Injectable Drug Primary Containment & Delivery Supplier",
        "country": "USA",
        "website": "https://www.westpharma.com",
    },
    {
        "company_id": "mck",
        "ticker": "MCK",
        "official_name": "McKesson Corporation",
        "gleif_query": "MCKESSON CORPORATION",
        "industry": "pharmaceuticals",
        "business_role": "Pharmaceutical Wholesale Distributor & Cold-Chain Logistics",
        "country": "USA",
        "website": "https://www.mckesson.com",
    },
    # Food & Agriculture (7)
    {
        "company_id": "adm",
        "ticker": "ADM",
        "official_name": "Archer-Daniels-Midland Company",
        "gleif_query": "ARCHER-DANIELS-MIDLAND COMPANY",
        "industry": "food_agriculture",
        "business_role": "Agricultural Origination, Oilseed & Food Ingredient Processor",
        "country": "USA",
        "website": "https://www.adm.com",
    },
    {
        "company_id": "bg",
        "ticker": "BG",
        "official_name": "Bunge Global SA",
        "gleif_query": "Bunge Global SA",
        "industry": "food_agriculture",
        "business_role": "Global Oilseed Crushing & Grain Logistics Processor",
        "country": "Switzerland",
        "website": "https://www.bunge.com",
    },
    {
        "company_id": "tsn",
        "ticker": "TSN",
        "official_name": "Tyson Foods, Inc.",
        "gleif_query": "TYSON FOODS, INC.",
        "industry": "food_agriculture",
        "business_role": "Integrated Protein & Prepared Food Processor",
        "country": "USA",
        "website": "https://www.tysonfoods.com",
    },
    {
        "company_id": "de",
        "ticker": "DE",
        "official_name": "Deere & Company",
        "gleif_query": "DEERE & COMPANY",
        "industry": "food_agriculture",
        "business_role": "Agricultural Machinery & Precision Farming Equipment OEM",
        "country": "USA",
        "website": "https://www.deere.com",
    },
    {
        "company_id": "ntr",
        "ticker": "NTR",
        "official_name": "Nutrien Ltd.",
        "gleif_query": "Nutrien Ltd.",
        "industry": "food_agriculture",
        "business_role": "Potash, Nitrogen & Phosphate Crop Input Producer",
        "country": "Canada",
        "website": "https://www.nutrien.com",
    },
    {
        "company_id": "ctva",
        "ticker": "CTVA",
        "official_name": "Corteva, Inc.",
        "gleif_query": "Corteva, Inc.",
        "industry": "food_agriculture",
        "business_role": "Agricultural Seed & Crop Protection Producer",
        "country": "USA",
        "website": "https://www.corteva.com",
    },
    {
        "company_id": "pep",
        "ticker": "PEP",
        "official_name": "PepsiCo, Inc.",
        "gleif_query": "PEPSICO, INC.",
        "industry": "food_agriculture",
        "business_role": "Global Packaged Food & Beverage CPG Manufacturer",
        "country": "USA",
        "website": "https://www.pepsico.com",
    },
]

_SEC_HEADERS = {"User-Agent": "SCCS-Operational-PhaseO1 sccs-research@example.org", "Accept": "application/json"}
_STD_HEADERS = {"User-Agent": "SCCS-Operational-PhaseO1/0.1"}


def _slug(value: str, max_len: int = 48) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", value.strip().lower()).strip("_")
    return (cleaned[:max_len] or "item").strip("_")


def build_default_source_registry(today_iso: str) -> List[SourceRegistryEntry]:
    """Return canonical SourceRegistry entries with exact licenses and usage attribution."""
    return [
        SourceRegistryEntry(
            source_id="src_gleif_api",
            source_name="GLEIF Global Legal Entity Identifier API v1",
            source_url="https://api.gleif.org/api/v1/lei-records",
            publisher="Global Legal Entity Identifier Foundation (GLEIF)",
            license="CC0 1.0 Universal (Public Domain Dedication)",
            access_method="Public REST JSON API (GET)",
            retrieval_date=today_iso,
            dataset_version="api-v1-live",
            usage_restrictions="None; open public legal entity registry",
            attribution_requirements="Attribute Global Legal Entity Identifier Foundation (GLEIF)",
            access_status="acquired",
        ),
        SourceRegistryEntry(
            source_id="src_sec_edgar",
            source_name="SEC EDGAR Submissions & XBRL CompanyFacts API",
            source_url="https://data.sec.gov/submissions/",
            publisher="U.S. Securities and Exchange Commission",
            license="Public Domain (U.S. Federal Government Work)",
            access_method="Public REST JSON API with User-Agent declaration",
            retrieval_date=today_iso,
            dataset_version="edgar-xbrl-live",
            usage_restrictions="Rate-limit compliant <=10 req/s with declared User-Agent",
            attribution_requirements="Cite U.S. SEC EDGAR Form 10-K / 20-F XBRL filings",
            access_status="acquired",
        ),
        SourceRegistryEntry(
            source_id="src_openfda_ndc",
            source_name="openFDA National Drug Code (NDC) Directory API",
            source_url="https://api.fda.gov/drug/ndc.json",
            publisher="U.S. Food and Drug Administration (FDA)",
            license="CC0 1.0 Universal (Public Domain)",
            access_method="Public REST JSON API",
            retrieval_date=today_iso,
            dataset_version="openfda-ndc-live",
            usage_restrictions="Do not use for clinical decisions; unvalidated drug labeling caveat",
            attribution_requirements="Data provided by U.S. FDA openFDA (https://open.fda.gov)",
            access_status="acquired",
        ),
        SourceRegistryEntry(
            source_id="src_nhtsa_vpic",
            source_name="NHTSA vPIC World Manufacturer Identifier (WMI) Registry",
            source_url="https://vpic.nhtsa.dot.gov/api/",
            publisher="U.S. Department of Transportation — NHTSA",
            license="Public Domain (U.S. Federal Government Work)",
            access_method="Public REST JSON API",
            retrieval_date=today_iso,
            dataset_version="vpic-api-live",
            usage_restrictions="No restriction; public domain U.S. federal DOT data",
            attribution_requirements="Cite U.S. DOT NHTSA Product Information Catalog (vPIC)",
            access_status="acquired",
        ),
        SourceRegistryEntry(
            source_id="src_un_comtrade_preview",
            source_name="UN Comtrade Public Preview Trade Flow API",
            source_url="https://comtradeapi.un.org/public/v1/preview/C/A/HS",
            publisher="United Nations Statistics Division",
            license="UN Comtrade Open Public Preview (Max 500 records/call)",
            access_method="Public REST JSON API (preview endpoint)",
            retrieval_date=today_iso,
            dataset_version="comtrade-v1-preview",
            usage_restrictions="Preview tier limited to 500 records/request without subscription key",
            attribution_requirements="Attribution required: United Nations Comtrade Database",
            access_status="acquired",
        ),
        SourceRegistryEntry(
            source_id="src_sectivia_relations",
            source_name="SCCS Existing Structural Dataset (Sectivia Companies & Relations)",
            source_url="repo://data/processed/clean_relations.csv",
            publisher="Sectivia / SCCS Repository Baseline",
            license="Internal Research Dataset (Existing SCCS Baseline)",
            access_method="Local repository processed CSV",
            retrieval_date=today_iso,
            dataset_version="sccs-baseline-250x445",
            usage_restrictions="Unweighted binary candidate dependencies only; no volumes or contract terms",
            attribution_requirements="Cite SCCS clean_companies.csv & clean_relations.csv",
            access_status="acquired",
        ),
        SourceRegistryEntry(
            source_id="src_open_supply_hub",
            source_name="Open Supply Hub Facility Registry",
            source_url="https://opensupplyhub.org/",
            publisher="Open Supply Hub",
            license="CC BY-SA 4.0 (Portal download / API token required)",
            access_method="Manual portal login or authenticated API v1 token",
            retrieval_date=today_iso,
            dataset_version="os-hub-2026",
            usage_restrictions="Anonymous API endpoint returned HTTP 401; account/API registration required",
            attribution_requirements="Attribute Open Supply Hub under CC BY-SA 4.0 when downloaded manually",
            access_status="manual_acquisition_required",
            notes="Direct anonymous HTTP GET to https://opensupplyhub.org/api/facilities/ returned HTTP 401.",
        ),
        SourceRegistryEntry(
            source_id="src_phase_o1_scenario",
            source_name="SCCS Phase O1 Segregated Illustrative Scenario Assumptions",
            source_url="repo://data/operational/scenarios/",
            publisher="SCCS Phase O1 Research Harness",
            license="Internal Synthetic Scenario Only",
            access_method="Segregated local scenario CSV",
            retrieval_date=today_iso,
            dataset_version="o1-scenario-v1",
            usage_restrictions="SCENARIO-ONLY: never classify or import into verified/disclosed datasets",
            attribution_requirements="Clearly display as scenario-only stress-test assumption",
            access_status="acquired",
        ),
    ]


def _extract_latest_sec_inventory(facts_json: dict) -> Optional[Tuple[float, str, str, str]]:
    """Extract latest annual/audited USD inventory balance from SEC XBRL companyfacts JSON."""
    facts = facts_json.get("facts", {})
    candidates = [
        ("us-gaap", "InventoryNet"),
        ("us-gaap", "Inventories"),
        ("us-gaap", "InventoryFinishedGoodsNetOfReserves"),
        ("ifrs-full", "Inventories"),
    ]
    best_entry: Optional[Tuple[str, float, str, str]] = None
    for tax, tag in candidates:
        tag_obj = facts.get(tax, {}).get(tag, {})
        usd_list = tag_obj.get("units", {}).get("USD", [])
        for obs in usd_list:
            form = str(obs.get("form", ""))
            if form not in {"10-K", "20-F", "10-Q"}:
                continue
            val = obs.get("val")
            end_dt = str(obs.get("end", ""))
            accn = str(obs.get("accn", ""))
            if val is None or not end_dt or float(val) < 0:
                continue
            # Prefer 10-K/20-F over 10-Q on equal or newer end date
            is_annual = 1 if form in {"10-K", "20-F"} else 0
            key = f"{end_dt}_{is_annual}"
            if best_entry is None or key > best_entry[0]:
                best_entry = (key, float(val), end_dt, f"{form} ({accn}) [{tax}:{tag}]")
    if best_entry is None:
        return None
    _, val, end_dt, prov = best_entry
    return val, "USD", end_dt, prov


def acquire_and_process_phase_o1(
    base_dir: Optional[Path] = None,
    download_live: bool = True,
) -> OperationalProfileBundle:
    """
    Execute full Phase O1 acquisition, normalization, scenario segregation,
    profiling, and report generation under `data/operational/`.
    """
    today_iso = date.today().isoformat()
    raw_dir = get_operational_subdir("raw", base_dir=base_dir)
    proc_dir = get_operational_subdir("processed", base_dir=base_dir)
    scen_dir = get_operational_subdir("scenarios", base_dir=base_dir)

    structural_companies = pd.read_csv(get_structural_companies_path(base_dir=base_dir))
    structural_id_set = {str(cid).strip().lower() for cid in structural_companies["id"]}

    manifest: Dict[str, Any] = {"retrieval_date": today_iso, "downloads": {}}

    # 1. SEC EDGAR downloads
    sec_tickers_path = raw_dir / "sec_company_tickers.json"
    sec_sub_path = raw_dir / "sec_edgar_submissions.json"
    sec_inv_path = raw_dir / "sec_edgar_inventory_facts.json"

    by_ticker: Dict[str, dict] = {}
    submissions_by_cid: Dict[str, dict] = {}
    facts_by_cid: Dict[str, dict] = {}

    if download_live:
        with httpx.Client(headers=_SEC_HEADERS, timeout=20.0, follow_redirects=True) as sec_client:
            r_tick = sec_client.get("https://www.sec.gov/files/company_tickers.json")
            r_tick.raise_for_status()
            sec_tickers_path.write_bytes(r_tick.content)
            raw_tickers = r_tick.json()
            by_ticker = {v["ticker"].upper(): v for v in raw_tickers.values()}
            manifest["downloads"]["sec_company_tickers"] = {
                "url": "https://www.sec.gov/files/company_tickers.json",
                "status": r_tick.status_code,
                "bytes": len(r_tick.content),
            }

            for spec in PILOT_COMPANIES_SPEC:
                tk = spec["ticker"]
                cid = spec["company_id"]
                info = by_ticker.get(tk)
                if not info:
                    continue
                cik10 = str(info["cik_str"]).zfill(10)
                time.sleep(0.12)
                rs = sec_client.get(f"https://data.sec.gov/submissions/CIK{cik10}.json")
                if rs.status_code == 200:
                    submissions_by_cid[cid] = rs.json()
                time.sleep(0.12)
                rf = sec_client.get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik10}.json")
                if rf.status_code == 200:
                    facts_by_cid[cid] = rf.json()

            sec_sub_path.write_text(json.dumps(submissions_by_cid, indent=2), encoding="utf-8")
            sec_inv_path.write_text(json.dumps(facts_by_cid, indent=2), encoding="utf-8")
            manifest["downloads"]["sec_edgar_submissions"] = {
                "url": "https://data.sec.gov/submissions/CIK{cik}.json",
                "companies_fetched": len(submissions_by_cid),
                "bytes": sec_sub_path.stat().st_size,
            }
            manifest["downloads"]["sec_edgar_inventory_facts"] = {
                "url": "https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json",
                "companies_fetched": len(facts_by_cid),
                "bytes": sec_inv_path.stat().st_size,
            }
    else:
        if sec_tickers_path.exists():
            raw_tickers = json.loads(sec_tickers_path.read_text(encoding="utf-8"))
            by_ticker = {v["ticker"].upper(): v for v in raw_tickers.values()}
        if sec_sub_path.exists():
            submissions_by_cid = json.loads(sec_sub_path.read_text(encoding="utf-8"))
        if sec_inv_path.exists():
            facts_by_cid = json.loads(sec_inv_path.read_text(encoding="utf-8"))

    # 2. GLEIF downloads
    gleif_path = raw_dir / "gleif_lei_records.json"
    gleif_by_cid: Dict[str, Any] = {}
    if download_live:
        with httpx.Client(headers=_STD_HEADERS, timeout=20.0, follow_redirects=True) as gl_client:
            for spec in PILOT_COMPANIES_SPEC:
                cid = spec["company_id"]
                q = spec["gleif_query"]
                try:
                    rg = gl_client.get(
                        "https://api.gleif.org/api/v1/lei-records",
                        params={"filter[entity.legalName]": q, "page[size]": 3},
                    )
                    if rg.status_code == 200:
                        items = rg.json().get("data", [])
                        if not items:
                            rf = gl_client.get(
                                "https://api.gleif.org/api/v1/lei-records",
                                params={"filter[fulltext]": q, "page[size]": 3},
                            )
                            if rf.status_code == 200:
                                items = rf.json().get("data", [])
                        if items:
                            gleif_by_cid[cid] = items[0]
                except Exception:
                    pass
                time.sleep(0.08)
        gleif_path.write_text(json.dumps(gleif_by_cid, indent=2), encoding="utf-8")
        manifest["downloads"]["gleif_lei_records"] = {
            "url": "https://api.gleif.org/api/v1/lei-records",
            "companies_matched": len(gleif_by_cid),
            "bytes": gleif_path.stat().st_size,
        }
    elif gleif_path.exists():
        gleif_by_cid = json.loads(gleif_path.read_text(encoding="utf-8"))

    # 3. OpenFDA Drug NDC downloads (Pharmaceuticals)
    fda_path = raw_dir / "openfda_drug_ndc.json"
    fda_by_cid: Dict[str, List[dict]] = {}
    if download_live:
        with httpx.Client(headers=_STD_HEADERS, timeout=20.0, follow_redirects=True) as fda_client:
            for spec in PILOT_COMPANIES_SPEC:
                labeler = spec.get("fda_labeler")
                if not labeler:
                    continue
                try:
                    rfda = fda_client.get(
                        "https://api.fda.gov/drug/ndc.json",
                        params={"search": f"labeler_name:{labeler}", "limit": 8},
                    )
                    if rfda.status_code == 200:
                        fda_by_cid[spec["company_id"]] = rfda.json().get("results", [])
                except Exception:
                    pass
        fda_path.write_text(json.dumps(fda_by_cid, indent=2), encoding="utf-8")
        manifest["downloads"]["openfda_drug_ndc"] = {
            "url": "https://api.fda.gov/drug/ndc.json",
            "companies_fetched": len(fda_by_cid),
            "bytes": fda_path.stat().st_size,
        }
    elif fda_path.exists():
        fda_by_cid = json.loads(fda_path.read_text(encoding="utf-8"))

    # 4. NHTSA vPIC WMI downloads (Automotive OEMs)
    nhtsa_path = raw_dir / "nhtsa_vpic_wmi.json"
    nhtsa_by_cid: Dict[str, List[dict]] = {}
    if download_live:
        with httpx.Client(headers=_STD_HEADERS, timeout=20.0, follow_redirects=True) as nh_client:
            for spec in PILOT_COMPANIES_SPEC:
                nq = spec.get("nhtsa_query")
                if not nq:
                    continue
                try:
                    rnh = nh_client.get(
                        f"https://vpic.nhtsa.dot.gov/api/vehicles/GetWMIsForManufacturer/{nq}",
                        params={"format": "json"},
                    )
                    if rnh.status_code == 200:
                        nhtsa_by_cid[spec["company_id"]] = rnh.json().get("Results", [])[:15]
                except Exception:
                    pass
        nhtsa_path.write_text(json.dumps(nhtsa_by_cid, indent=2), encoding="utf-8")
        manifest["downloads"]["nhtsa_vpic_wmi"] = {
            "url": "https://vpic.nhtsa.dot.gov/api/vehicles/GetWMIsForManufacturer/{name}?format=json",
            "companies_fetched": len(nhtsa_by_cid),
            "bytes": nhtsa_path.stat().st_size,
        }
    elif nhtsa_path.exists():
        nhtsa_by_cid = json.loads(nhtsa_path.read_text(encoding="utf-8"))

    # 5. UN Comtrade Public Preview HS commodity macro trade reference
    comtrade_path = raw_dir / "un_comtrade_hs_preview.json"
    comtrade_records: List[dict] = []
    hs_industry_map = {
        "8542": ("electronics", "Electronic integrated circuits (HS 8542)"),
        "8708": ("automotive", "Motor vehicle parts and accessories (HS 8708)"),
        "3004": ("pharmaceuticals", "Packaged medicaments (HS 3004)"),
        "1001": ("food_agriculture", "Wheat and meslin grain (HS 1001)"),
        "1201": ("food_agriculture", "Soybeans oilseeds (HS 1201)"),
        "3102": ("food_agriculture", "Mineral or chemical nitrogenous fertilizers (HS 3102)"),
    }
    if download_live:
        try:
            rc = httpx.get(
                "https://comtradeapi.un.org/public/v1/preview/C/A/HS",
                params={
                    "reporterCode": "842",
                    "period": "2023",
                    "cmdCode": ",".join(hs_industry_map.keys()),
                    "flowCode": "M",
                    "maxRecords": 50,
                },
                headers=_STD_HEADERS,
                timeout=20.0,
            )
            if rc.status_code == 200:
                comtrade_records = rc.json().get("data", [])
        except Exception:
            pass
        comtrade_path.write_text(json.dumps(comtrade_records, indent=2), encoding="utf-8")
        manifest["downloads"]["un_comtrade_hs_preview"] = {
            "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS",
            "records": len(comtrade_records),
            "bytes": comtrade_path.stat().st_size,
        }
    elif comtrade_path.exists():
        comtrade_records = json.loads(comtrade_path.read_text(encoding="utf-8"))

    # 6. Build normalized processed entities
    registry_entries = build_default_source_registry(today_iso)
    company_records: List[CompanyRecord] = []
    facility_records: List[FacilityRecord] = []
    product_records: List[ProductRecord] = []
    component_map: Dict[str, ComponentRecord] = {}
    bom_records: List[ProductBomItemRecord] = []
    inventory_records: List[InventoryRecord] = []

    for spec in PILOT_COMPANIES_SPEC:
        cid = spec["company_id"]
        sub = submissions_by_cid.get(cid, {})
        gleif_obj = gleif_by_cid.get(cid, {})
        gl_attr = gleif_obj.get("attributes", {}) if isinstance(gleif_obj, dict) else {}
        lei = gleif_obj.get("id") if isinstance(gleif_obj, dict) else None
        cik_raw = by_ticker.get(spec["ticker"], {}).get("cik_str")
        cik = str(cik_raw).zfill(10) if cik_raw else sub.get("cik")
        sic_desc = sub.get("sicDescription")

        in_structural = cid in structural_id_set
        match_status = "matched_existing" if in_structural else "new_operational_entity"
        ev_parts = []
        if lei:
            ev_parts.append(f"GLEIF LEI {lei}")
        if cik:
            ev_parts.append(f"SEC EDGAR CIK {cik}" + (f" ({sic_desc})" if sic_desc else ""))
        if in_structural:
            ev_parts.append(f"Matched existing SCCS node '{cid}'")

        company_records.append(
            CompanyRecord(
                company_id=cid,
                official_name=sub.get("name") or spec["official_name"],
                industry=spec["industry"],  # type: ignore[arg-type]
                business_role=spec["business_role"],
                country=spec["country"],
                website=spec["website"],
                identity_verification_status="verified" if (lei or cik) else "candidate",
                structural_company_id=cid if in_structural else None,
                identity_match_status=match_status,
                lei=lei,
                cik=cik,
                public_evidence_summary="; ".join(ev_parts) or "Public corporate registry pending",
                source_id="src_gleif_api" if lei else "src_sec_edgar",
                retrieval_date=today_iso,
                evidence_status="verified" if (lei or cik) else "candidate",
            )
        )

        # Registered headquarters facility from GLEIF or SEC business address
        hq = gl_attr.get("entity", {}).get("headquartersAddress", {}) if gl_attr else {}
        sec_addr = sub.get("addresses", {}).get("business", {}) if sub else {}
        if hq.get("country") or sec_addr.get("country") or sec_addr.get("city"):
            country = str(hq.get("country") or sec_addr.get("stateOrCountryDescription") or spec["country"])
            city = hq.get("city") or sec_addr.get("city")
            region = hq.get("region") or sec_addr.get("stateOrCountry")
            lines = hq.get("addressLines") or []
            addr_text = ", ".join(str(x) for x in lines if x) or sec_addr.get("street1")
            facility_records.append(
                FacilityRecord(
                    facility_id=f"fac_{cid}_hq",
                    company_id=cid,
                    facility_name=f"{spec['official_name']} Registered Headquarters",
                    facility_type="Corporate Headquarters / Registered Legal Office",
                    country=country,
                    region=region,
                    city=city,
                    address=addr_text,
                    registry_identifier=lei or cik,
                    capacity_value=None,
                    capacity_unit=None,
                    capacity_status="unknown",
                    source_id="src_gleif_api" if hq.get("country") else "src_sec_edgar",
                    retrieval_date=today_iso,
                    evidence_status="verified",
                )
            )

        # Audited financial inventory from SEC XBRL companyfacts (no fabrication)
        facts = facts_by_cid.get(cid)
        extracted_inv = _extract_latest_sec_inventory(facts) if facts else None
        if extracted_inv is not None:
            val, unit, end_dt, prov = extracted_inv
            inventory_records.append(
                InventoryRecord(
                    inventory_id=f"inv_{cid}_sec_latest",
                    company_id=cid,
                    facility_id=f"fac_{cid}_hq" if (hq.get("country") or sec_addr.get("city")) else None,
                    item_id=None,
                    item_type="Corporate aggregate reported inventory balance",
                    quantity_or_value=val,
                    unit=unit,
                    period=end_dt,
                    measurement_status="disclosed",
                    source_id="src_sec_edgar",
                    retrieval_date=today_iso,
                    provenance_note=f"SEC EDGAR {prov}",
                )
            )
        else:
            inventory_records.append(
                InventoryRecord(
                    inventory_id=f"inv_{cid}_unknown",
                    company_id=cid,
                    facility_id=f"fac_{cid}_hq" if (hq.get("country") or sec_addr.get("city")) else None,
                    item_id=None,
                    item_type="Corporate aggregate inventory balance",
                    quantity_or_value=None,
                    unit=None,
                    period="point_in_time",
                    measurement_status="unknown",
                    source_id="src_sec_edgar",
                    retrieval_date=today_iso,
                    provenance_note="No standardized us-gaap/ifrs Inventory tag present in retrieved XBRL facts",
                )
            )

    # OpenFDA NDC pharmaceutical products, API components, and BOM mappings
    seen_p_ids = set()
    seen_bom_ids = set()
    for cid, ndc_list in fda_by_cid.items():
        for rec in ndc_list:
            pndc = str(rec.get("product_ndc", "")).strip()
            pname = str(
                rec.get("brand_name")
                or rec.get("generic_name")
                or rec.get("proprietary_name")
                or rec.get("nonproprietary_name")
                or ""
            ).strip()
            if not pndc or not pname:
                continue
            pid = normalize_identifier(f"prod_{cid}_{_slug(pndc, 28)}", "product_id")
            if pid in seen_p_ids:
                continue
            seen_p_ids.add(pid)
            product_records.append(
                ProductRecord(
                    product_id=pid,
                    company_id=cid,
                    product_name=pname,
                    industry="pharmaceuticals",
                    product_code=pndc,
                    code_system="FDA_NDC",
                    dosage_or_variant=str(rec.get("dosage_form") or "").strip() or None,
                    unit_of_measure="dosage_unit",
                    source_id="src_openfda_ndc",
                    retrieval_date=today_iso,
                    evidence_status="verified",
                )
            )
            for ing in rec.get("active_ingredients", []) or []:
                ing_name = str(ing.get("name") or "").strip()
                if not ing_name:
                    continue
                comp_id = normalize_identifier(f"comp_api_{_slug(ing_name, 36)}", "component_id")
                if comp_id not in component_map:
                    component_map[comp_id] = ComponentRecord(
                        component_id=comp_id,
                        component_name=ing_name.title(),
                        component_category="Active Pharmaceutical Ingredient",
                        industry="pharmaceuticals",
                        standard_code=None,
                        unit_of_measure="mg_or_mL_dosage_strength",
                        source_id="src_openfda_ndc",
                        retrieval_date=today_iso,
                        evidence_status="verified",
                    )
                bom_id = normalize_identifier(f"bom_{pid}_{comp_id}"[:60], "bom_item_id")
                if bom_id in seen_bom_ids:
                    continue
                seen_bom_ids.add(bom_id)
                strength_str = str(ing.get("strength") or "")
                m_qty = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?)\s*([a-zA-Z/%]+)", strength_str)
                bom_records.append(
                    ProductBomItemRecord(
                        bom_item_id=bom_id,
                        product_id=pid,
                        component_id=comp_id,
                        company_id=cid,
                        quantity_per_unit=float(m_qty.group(1)) if m_qty else None,
                        quantity_unit=m_qty.group(2) if m_qty else None,
                        measurement_status="verified" if m_qty else "unknown",
                        source_id="src_openfda_ndc",
                        retrieval_date=today_iso,
                        evidence_status="verified",
                    )
                )

    # NHTSA vPIC automotive vehicle types (distinct by company + vehicle type)
    seen_auto_prod = set()
    for cid, wmis in nhtsa_by_cid.items():
        for wmi in wmis:
            vtype = str(wmi.get("VehicleType") or "").strip()
            wmi_code = str(wmi.get("WMI") or "").strip()
            if not vtype or (cid, vtype) in seen_auto_prod:
                continue
            seen_auto_prod.add((cid, vtype))
            pid = normalize_identifier(f"prod_{cid}_{_slug(vtype, 28)}", "product_id")
            if pid not in seen_p_ids:
                seen_p_ids.add(pid)
                product_records.append(
                    ProductRecord(
                        product_id=pid,
                        company_id=cid,
                        product_name=f"{vtype} ({cid.upper()})",
                        industry="automotive",
                        product_code=wmi_code or None,
                        code_system="NHTSA_WMI",
                        dosage_or_variant=wmi.get("Name"),
                        unit_of_measure="vehicle_unit",
                        source_id="src_nhtsa_vpic",
                        retrieval_date=today_iso,
                        evidence_status="verified",
                    )
                )

    # UN Comtrade HS commodity classifications as registered industry component baselines
    for hs_code, (ind, desc) in hs_industry_map.items():
        comp_id = normalize_identifier(f"comp_hs_{hs_code}", "component_id")
        if comp_id not in component_map:
            component_map[comp_id] = ComponentRecord(
                component_id=comp_id,
                component_name=desc,
                component_category="HS Harmonized Trade Commodity Benchmark",
                industry=ind,  # type: ignore[arg-type]
                standard_code=f"HS-{hs_code}",
                unit_of_measure="kg_or_USD_trade",
                source_id="src_un_comtrade_preview",
                retrieval_date=today_iso,
                evidence_status="verified",
            )

    # Existing Sectivia supply relationships exclusively connecting matched pilot firms
    rel_df = pd.read_csv(get_structural_relations_path(base_dir=base_dir))
    pilot_matched_ids = {c.structural_company_id for c in company_records if c.structural_company_id}
    supply_relationships: List[SupplyRelationshipRecord] = []
    for idx, row in rel_df.iterrows():
        sup = str(row["supplier_id"]).strip().lower()
        cust = str(row["customer_id"]).strip().lower()
        if sup in pilot_matched_ids and cust in pilot_matched_ids and sup != cust:
            supply_relationships.append(
                SupplyRelationshipRecord(
                    relationship_id=f"rel_sec_{sup}_{cust}",
                    supplier_id=sup,
                    customer_id=cust,
                    component_id=None,
                    product_id=None,
                    evidence_status="candidate",
                    relationship_scope="Existing SCCS structural dependency catalog",
                    source_id="src_sectivia_relations",
                    retrieval_date=today_iso,
                    period=None,
                    provenance_note=f"Matched from clean_relations.csv row {idx} ({row['supplier_name']} -> {row['customer_name']})",
                )
            )

    # Write processed CSV files cleanly
    export_models_to_csv(registry_entries, proc_dir / "source_registry.csv", SourceRegistryEntry)
    export_models_to_csv(company_records, proc_dir / "companies_master.csv", CompanyRecord)
    export_models_to_csv(facility_records, proc_dir / "facilities.csv", FacilityRecord)
    export_models_to_csv(product_records, proc_dir / "products.csv", ProductRecord)
    export_models_to_csv(list(component_map.values()), proc_dir / "components.csv", ComponentRecord)
    export_models_to_csv(bom_records, proc_dir / "product_bom_items.csv", ProductBomItemRecord)
    export_models_to_csv([], proc_dir / "supplier_capabilities.csv", SupplierCapabilityRecord)
    export_models_to_csv(supply_relationships, proc_dir / "supply_relationships.csv", SupplyRelationshipRecord)
    export_models_to_csv(inventory_records, proc_dir / "inventory.csv", InventoryRecord)
    export_models_to_csv([], proc_dir / "buyer_requirements.csv", BuyerRequirementRecord)

    # Write segregated illustrative scenario datasets under data/operational/scenarios/
    scenario_rels = [
        SupplyRelationshipRecord(
            relationship_id="scen_rel_tsm_nvda",
            supplier_id="tsm",
            customer_id="nvda",
            component_id="comp_hs_8542",
            product_id=None,
            evidence_status="scenario-only",
            relationship_scope="Illustrative wafer fabrication dependency assumption",
            source_id="src_phase_o1_scenario",
            retrieval_date=today_iso,
            period="2026",
            provenance_note="Scenario stress-test assumption only (not contracted disclosure)",
        ),
        SupplyRelationshipRecord(
            relationship_id="scen_rel_aptv_f",
            supplier_id="aptv",
            customer_id="f",
            component_id="comp_hs_8708",
            product_id=None,
            evidence_status="scenario-only",
            relationship_scope="Illustrative Tier-1 harness dependency assumption",
            source_id="src_phase_o1_scenario",
            retrieval_date=today_iso,
            period="2026",
            provenance_note="Scenario stress-test assumption only",
        ),
        SupplyRelationshipRecord(
            relationship_id="scen_rel_ntr_adm",
            supplier_id="ntr",
            customer_id="adm",
            component_id="comp_hs_3102",
            product_id=None,
            evidence_status="scenario-only",
            relationship_scope="Illustrative crop input upstream assumption",
            source_id="src_phase_o1_scenario",
            retrieval_date=today_iso,
            period="2026",
            provenance_note="Scenario stress-test assumption only",
        ),
    ]
    scenario_caps = [
        SupplierCapabilityRecord(
            capability_id="scen_cap_tsm_8542",
            company_id="tsm",
            component_id="comp_hs_8542",
            product_id=None,
            capability_type="Illustrative foundry wafer slice allocation",
            annual_capacity_value=100000.0,
            capacity_unit="wafer_equivalents",
            period="2026",
            measurement_status="scenario",
            lead_time_days=90.0,
            lead_time_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date=today_iso,
            evidence_status="scenario-only",
        )
    ]
    scenario_reqs = [
        BuyerRequirementRecord(
            requirement_id="scen_req_nvda_8542",
            buyer_company_id="nvda",
            component_id="comp_hs_8542",
            product_id=None,
            demand_value=50000.0,
            unit="wafer_equivalents",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date=today_iso,
            provenance_note="Scenario demand assumption only",
        )
    ]

    export_models_to_csv(scenario_rels, scen_dir / "scenario_supply_relationships.csv", SupplyRelationshipRecord)
    export_models_to_csv(scenario_caps, scen_dir / "scenario_supplier_capabilities.csv", SupplierCapabilityRecord)
    export_models_to_csv([], scen_dir / "scenario_inventory.csv", InventoryRecord)
    export_models_to_csv(scenario_reqs, scen_dir / "scenario_buyer_requirements.csv", BuyerRequirementRecord)

    manifest_path = raw_dir / "acquisition_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    bundle = profile_operational_datasets(base_dir=base_dir)
    write_phase_o1_reports(bundle, raw_manifest=manifest, base_dir=base_dir)
    return bundle
