"""
Run Phase O3 scenario consistency verification, refresh data quality & coverage reports,
and generate an explainable Phase O3 operational simulation summary across all 4 industries.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs_operational.paths import get_operational_subdir  # noqa: E402
from sccs_operational.profiling import profile_operational_datasets  # noqa: E402
from sccs_operational.reporting import write_phase_o1_reports  # noqa: E402
from sccs_operational.scenario_validation import validate_scenario_consistency  # noqa: E402
from sccs_operational.simulator import (  # noqa: E402
    OperationalSimulationRequest,
    run_operational_simulation,
)


def main() -> None:
    bundle = profile_operational_datasets()
    raw_dir = get_operational_subdir("raw")
    rep_dir = get_operational_subdir("reports")
    manifest_path = raw_dir / "acquisition_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}

    # Refresh O1/O2 quality & coverage counts to stay synchronized with corrected scenario files
    write_phase_o1_reports(bundle, raw_manifest=manifest)

    consistency = validate_scenario_consistency(
        companies=bundle.companies,
        products=bundle.products,
        components=bundle.components,
        bom_items=bundle.bom_items,
        real_relationships=bundle.relationships,
        scenario_relationships=bundle.scenario_relationships,
        scenario_capabilities=bundle.scenario_capabilities,
        scenario_inventories=bundle.scenario_inventories,
        scenario_requirements=bundle.scenario_requirements,
        strict=True,
    )

    demos = {
        "electronics_tsm_nvda_evidence_only": run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="electronics",
                disrupted_supplier_id="tsm",
                component_id="comp_semi_logic_wafer_euv",
                mode="evidence_only",
                required_spec_keywords=("EUV", "CoWoS"),
            ),
        ),
        "electronics_tsm_nvda_scenario": run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="electronics",
                disrupted_supplier_id="tsm",
                component_id="comp_semi_logic_wafer_euv",
                mode="scenario_stress_test",
                required_spec_keywords=("EUV", "CoWoS"),
            ),
        ),
        "electronics_mu_nvda_scenario": run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="electronics",
                disrupted_supplier_id="mu",
                component_id="comp_semi_hbm_dram",
                mode="scenario_stress_test",
            ),
        ),
        "automotive_bwa_oem_inverter_scenario": run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="automotive",
                disrupted_supplier_id="bwa",
                component_id="comp_auto_inverter",
                mode="scenario_stress_test",
            ),
        ),
        "pharmaceuticals_pfe_formulation_evidence_only": run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="pharmaceuticals",
                disrupted_supplier_id="pfe",
                product_id="prod_pfe_0069_6180",
                mode="evidence_only",
            ),
        ),
        "food_bg_adm_commodity_scenario": run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="food_agriculture",
                disrupted_supplier_id="bg",
                component_id="comp_food_raw_oilseed_grain",
                mode="scenario_stress_test",
            ),
        ),
    }

    report = {
        "phase": "O3",
        "scope": "Product-Aware Operational Disruption Simulation Engine",
        "quality_status": bundle.quality_summary["overall_status"],
        "validation_errors": bundle.quality_summary["total_validation_errors"],
        "scenario_consistency": consistency.to_dict(),
        "demonstrations": demos,
    }
    out_path = rep_dir / "phase_o3_simulation_report.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"Scenario consistency valid: {consistency.is_valid} ({len(consistency.pathways)} coherent pathways)")
    for name, sim in demos.items():
        scen = sim.get("totals_scenario_stress_test") or {}
        print(
            f"- {name}: mode={sim['mode']} buyers={sim['totals_actual_evidence']['affected_buyer_count']} "
            f"shortage={scen.get('total_residual_unmet_demand', 'unknown')} {scen.get('unit', '')}"
        )


if __name__ == "__main__":
    main()
