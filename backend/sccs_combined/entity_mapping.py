"""Explicit entity and identity reconciliation between SCCS structural and operational datasets."""

from __future__ import annotations

import re
from collections import defaultdict
from typing import Any, Dict, Iterable, List, Mapping, Optional, Set, Tuple

from sccs_combined.schemas import EntityMappingRecord, MappingStatus
from sccs_operational.schemas import CompanyRecord

_LEGAL_SUFFIXES: Set[str] = {
    "inc",
    "incorporated",
    "corp",
    "corporation",
    "co",
    "company",
    "ltd",
    "limited",
    "plc",
    "sa",
    "ag",
    "nv",
    "group",
    "holdings",
    "holding",
    "the",
    "international",
    "technologies",
    "technology",
    "systems",
    "services",
}


def normalize_company_tokens(name: Optional[str]) -> Tuple[str, ...]:
    """Extract normalized non-generic name tokens for conservative ambiguity detection only."""
    if not name:
        return ()
    cleaned = re.sub(r"[^a-z0-9\s]+", " ", str(name).lower())
    tokens = [tok for tok in cleaned.split() if tok and tok not in _LEGAL_SUFFIXES]
    return tuple(tokens)


def _find_name_overlap_candidates(
    op_company: CompanyRecord,
    structural_nodes: Mapping[str, Dict[str, Any]],
    already_claimed_structural: Set[str],
) -> Tuple[List[str], List[str]]:
    """
    Identify candidate structural IDs with matching ID or strong normalized name similarity.
    Used ONLY to flag `ambiguous` / `requires_review`, NEVER to silently auto-merge.
    """
    op_id_lower = op_company.company_id.lower()
    op_tokens = set(normalize_company_tokens(op_company.official_name))
    id_matches: List[str] = []
    name_matches: List[str] = []

    for struct_id, attrs in structural_nodes.items():
        if struct_id in already_claimed_structural:
            continue
        struct_id_lower = str(struct_id).lower()
        if struct_id_lower == op_id_lower:
            id_matches.append(str(struct_id))
            continue

        struct_name = str(attrs.get("name", ""))
        struct_tokens = set(normalize_company_tokens(struct_name))
        if not op_tokens or not struct_tokens:
            continue
        if op_tokens == struct_tokens:
            name_matches.append(str(struct_id))
            continue

        shared = op_tokens & struct_tokens
        if shared:
            longest_shared = max(len(tok) for tok in shared)
            if len(shared) >= 2 or (len(shared) == 1 and longest_shared >= 6 and (len(op_tokens) == 1 or len(struct_tokens) == 1)):
                name_matches.append(str(struct_id))

    return sorted(id_matches), sorted(name_matches)


def reconcile_entities(
    structural_nodes: Mapping[str, Dict[str, Any]],
    operational_companies: Iterable[CompanyRecord],
) -> Tuple[List[EntityMappingRecord], Dict[str, int]]:
    """
    Reconcile structural graph nodes and operational pilot companies without silent merging.

    Detects:
    - `matched`: verified explicit operational-to-structural link with valid structural node.
    - `unmatched`: structural-only or operational-only entity with no conflicting overlap.
    - `ambiguous`: duplicate operational IDs, multiple operational records claiming one
      structural node, or multiple plausible structural name candidates.
    - `requires_review`: unverified structural reference, missing verification status,
      or unlinked company having a single ID/name collision that was NOT auto-merged.
    """
    op_list = list(operational_companies)

    # Detect duplicate operational company_id records
    op_by_id: Dict[str, List[CompanyRecord]] = defaultdict(list)
    # Detect multiple operational records pointing to the same explicit structural_company_id
    op_by_declared_struct: Dict[str, List[CompanyRecord]] = defaultdict(list)
    for co in op_list:
        op_by_id[co.company_id].append(co)
        if co.structural_company_id:
            op_by_declared_struct[co.structural_company_id].append(co)

    cleanly_matched_struct_ids: Set[str] = set()
    for struct_id, claimants in op_by_declared_struct.items():
        if (
            len(claimants) == 1
            and struct_id in structural_nodes
            and claimants[0].identity_match_status == "matched_existing"
            and claimants[0].identity_verification_status == "verified"
            and len(op_by_id[claimants[0].company_id]) == 1
        ):
            cleanly_matched_struct_ids.add(struct_id)

    records: List[EntityMappingRecord] = []
    handled_struct_ids: Set[str] = set()
    struct_collision_candidates: Dict[str, Set[str]] = defaultdict(set)

    for co in sorted(op_list, key=lambda c: c.company_id):
        dup_op_records = op_by_id[co.company_id]
        declared_struct = co.structural_company_id
        struct_exists = bool(declared_struct and declared_struct in structural_nodes)
        same_struct_claimants = (
            op_by_declared_struct[declared_struct] if declared_struct else []
        )

        # Case 1: Duplicate operational_company_id in operational table
        if len(dup_op_records) > 1:
            records.append(
                EntityMappingRecord(
                    canonical_entity_id=f"review_{co.company_id}_{len(records)}",
                    display_name=co.official_name,
                    structural_company_id=declared_struct if struct_exists else None,
                    operational_company_id=co.company_id,
                    structural_name=(
                        str(structural_nodes[declared_struct].get("name"))
                        if struct_exists and declared_struct
                        else None
                    ),
                    operational_name=co.official_name,
                    structural_sector=(
                        structural_nodes[declared_struct].get("sector")
                        if struct_exists and declared_struct
                        else None
                    ),
                    operational_industry=co.industry,
                    country=co.country,
                    mapping_status="ambiguous",
                    mapping_confidence="low",
                    mapping_method="duplicate_operational_id_audit",
                    evidence=f"Duplicate operational_company_id '{co.company_id}' detected ({len(dup_op_records)} rows).",
                    ambiguity_reason=(
                        f"Repeated operational record for '{co.company_id}' prevents automatic reconciliation."
                    ),
                    candidate_structural_ids=[declared_struct] if declared_struct else [],
                    candidate_operational_ids=sorted({c.company_id for c in dup_op_records}),
                    source_provenance=[co.source_id, "companies_master.csv"],
                )
            )
            if declared_struct and declared_struct in structural_nodes:
                handled_struct_ids.add(declared_struct)
            continue

        # Case 2: Multiple operational records claim the same structural_company_id
        if declared_struct and len(same_struct_claimants) > 1:
            candidate_ops = sorted({c.company_id for c in same_struct_claimants})
            records.append(
                EntityMappingRecord(
                    canonical_entity_id=f"ambiguous_{co.company_id}",
                    display_name=co.official_name,
                    structural_company_id=None,
                    operational_company_id=co.company_id,
                    structural_name=(
                        str(structural_nodes[declared_struct].get("name"))
                        if struct_exists
                        else None
                    ),
                    operational_name=co.official_name,
                    structural_sector=(
                        structural_nodes[declared_struct].get("sector")
                        if struct_exists
                        else None
                    ),
                    operational_industry=co.industry,
                    country=co.country,
                    mapping_status="ambiguous",
                    mapping_confidence="low",
                    mapping_method="structural_target_collision",
                    evidence=co.public_evidence_summary or co.source_id,
                    ambiguity_reason=(
                        f"Multiple operational entities ({', '.join(candidate_ops)}) claim structural_company_id "
                        f"'{declared_struct}'; automatic merge blocked."
                    ),
                    candidate_structural_ids=[declared_struct] if struct_exists else [],
                    candidate_operational_ids=candidate_ops,
                    source_provenance=[co.source_id, "companies_master.csv"],
                )
            )
            continue

        # Case 3: Explicit structural_company_id reference
        if declared_struct:
            if not struct_exists:
                records.append(
                    EntityMappingRecord(
                        canonical_entity_id=co.company_id,
                        display_name=co.official_name,
                        structural_company_id=None,
                        operational_company_id=co.company_id,
                        structural_name=None,
                        operational_name=co.official_name,
                        structural_sector=None,
                        operational_industry=co.industry,
                        country=co.country,
                        mapping_status="requires_review",
                        mapping_confidence="low",
                        mapping_method="explicit_link_missing_structural_node",
                        evidence=co.public_evidence_summary or co.source_id,
                        ambiguity_reason=(
                            f"Operational record references structural_company_id '{declared_struct}', "
                            "which does not exist in the active structural graph."
                        ),
                        candidate_structural_ids=[declared_struct],
                        candidate_operational_ids=[co.company_id],
                        source_provenance=[co.source_id, "companies_master.csv"],
                    )
                )
                continue

            struct_attrs = structural_nodes[declared_struct]
            if (
                co.identity_match_status == "matched_existing"
                and co.identity_verification_status == "verified"
            ):
                handled_struct_ids.add(declared_struct)
                records.append(
                    EntityMappingRecord(
                        canonical_entity_id=declared_struct,
                        display_name=str(struct_attrs.get("name", co.official_name)),
                        structural_company_id=declared_struct,
                        operational_company_id=co.company_id,
                        structural_name=str(struct_attrs.get("name", declared_struct)),
                        operational_name=co.official_name,
                        structural_sector=struct_attrs.get("sector"),
                        operational_industry=co.industry,
                        country=co.country or struct_attrs.get("country"),
                        mapping_status="matched",
                        mapping_confidence="high",
                        mapping_method="verified_curated_link",
                        evidence=co.public_evidence_summary or f"Verified link to structural node '{declared_struct}'.",
                        ambiguity_reason=None,
                        candidate_structural_ids=[declared_struct],
                        candidate_operational_ids=[co.company_id],
                        source_provenance=[
                            co.source_id,
                            "companies_master.csv",
                            "clean_companies.csv",
                        ],
                    )
                )
            else:
                handled_struct_ids.add(declared_struct)
                records.append(
                    EntityMappingRecord(
                        canonical_entity_id=co.company_id,
                        display_name=co.official_name,
                        structural_company_id=None,
                        operational_company_id=co.company_id,
                        structural_name=str(struct_attrs.get("name", declared_struct)),
                        operational_name=co.official_name,
                        structural_sector=struct_attrs.get("sector"),
                        operational_industry=co.industry,
                        country=co.country,
                        mapping_status="requires_review",
                        mapping_confidence="medium",
                        mapping_method="unverified_explicit_link",
                        evidence=co.public_evidence_summary or co.source_id,
                        ambiguity_reason=(
                            f"Candidate structural link '{declared_struct}' has verification/match status "
                            f"({co.identity_verification_status}/{co.identity_match_status}); manual sign-off required."
                        ),
                        candidate_structural_ids=[declared_struct],
                        candidate_operational_ids=[co.company_id],
                        source_provenance=[co.source_id, "companies_master.csv"],
                    )
                )
            continue

        # Case 4: No explicit structural_company_id -> detect possible ID or name overlaps WITHOUT auto-merging
        id_candidates, name_candidates = _find_name_overlap_candidates(
            co,
            structural_nodes=structural_nodes,
            already_claimed_structural=cleanly_matched_struct_ids,
        )
        all_candidates = sorted(set(id_candidates + name_candidates))
        if all_candidates:
            for cand_sid in all_candidates:
                struct_collision_candidates[cand_sid].add(co.company_id)
            status: MappingStatus = "ambiguous" if len(all_candidates) > 1 else "requires_review"
            records.append(
                EntityMappingRecord(
                    canonical_entity_id=f"op_{co.company_id}",
                    display_name=co.official_name,
                    structural_company_id=None,
                    operational_company_id=co.company_id,
                    structural_name=None,
                    operational_name=co.official_name,
                    structural_sector=None,
                    operational_industry=co.industry,
                    country=co.country,
                    mapping_status=status,
                    mapping_confidence="low",
                    mapping_method="conservative_name_id_collision_check",
                    evidence=co.public_evidence_summary or co.source_id,
                    ambiguity_reason=(
                        f"Operational entity '{co.official_name}' has unlinked candidate structural match(es) "
                        f"[{', '.join(all_candidates)}]; never merged solely by name/ID similarity."
                    ),
                    candidate_structural_ids=all_candidates,
                    candidate_operational_ids=[co.company_id],
                    source_provenance=[co.source_id, "companies_master.csv", "clean_companies.csv"],
                )
            )
            continue

        # Case 5: Cleanly operational-only entity absent from structural graph
        records.append(
            EntityMappingRecord(
                canonical_entity_id=co.company_id,
                display_name=co.official_name,
                structural_company_id=None,
                operational_company_id=co.company_id,
                structural_name=None,
                operational_name=co.official_name,
                structural_sector=None,
                operational_industry=co.industry,
                country=co.country,
                mapping_status="unmatched",
                mapping_confidence="none",
                mapping_method="operational_only_entity",
                evidence=(
                    f"{co.public_evidence_summary or co.source_id}; not present in the 250-company structural graph."
                ),
                ambiguity_reason=None,
                candidate_structural_ids=[],
                candidate_operational_ids=[co.company_id],
                source_provenance=[co.source_id, "companies_master.csv"],
            )
        )

    # Emit structural nodes that had a structural target collision as ambiguous records
    for struct_id, claimants in sorted(op_by_declared_struct.items()):
        if len(claimants) > 1 and struct_id in structural_nodes and struct_id not in handled_struct_ids:
            handled_struct_ids.add(struct_id)
            attrs = structural_nodes[struct_id]
            candidate_ops = sorted({c.company_id for c in claimants})
            records.append(
                EntityMappingRecord(
                    canonical_entity_id=struct_id,
                    display_name=str(attrs.get("name", struct_id)),
                    structural_company_id=struct_id,
                    operational_company_id=None,
                    structural_name=str(attrs.get("name", struct_id)),
                    operational_name=None,
                    structural_sector=attrs.get("sector"),
                    operational_industry=None,
                    country=attrs.get("country"),
                    mapping_status="ambiguous",
                    mapping_confidence="low",
                    mapping_method="structural_target_claimed_by_multiple_operational_records",
                    evidence=f"Structural node '{struct_id}' is claimed by multiple operational records.",
                    ambiguity_reason=(
                        f"Multiple operational entities ({', '.join(candidate_ops)}) reference '{struct_id}'."
                    ),
                    candidate_structural_ids=[struct_id],
                    candidate_operational_ids=candidate_ops,
                    source_provenance=["clean_companies.csv", "companies_master.csv"],
                )
            )

    # Emit remaining structural-only nodes cleanly as unmatched (or collision-flagged if applicable)
    for struct_id in sorted(structural_nodes.keys()):
        if struct_id in handled_struct_ids:
            continue
        attrs = structural_nodes[struct_id]
        colliding_ops = sorted(struct_collision_candidates.get(str(struct_id), set()))
        if colliding_ops:
            records.append(
                EntityMappingRecord(
                    canonical_entity_id=str(struct_id),
                    display_name=str(attrs.get("name", struct_id)),
                    structural_company_id=str(struct_id),
                    operational_company_id=None,
                    structural_name=str(attrs.get("name", struct_id)),
                    operational_name=None,
                    structural_sector=attrs.get("sector"),
                    operational_industry=None,
                    country=attrs.get("country"),
                    mapping_status="ambiguous" if len(colliding_ops) > 1 else "requires_review",
                    mapping_confidence="low",
                    mapping_method="conservative_name_id_collision_check",
                    evidence=(
                        f"Structural node '{struct_id}' has unverified operational name/ID overlap with "
                        f"[{', '.join(colliding_ops)}]."
                    ),
                    ambiguity_reason=(
                        f"Potential match with operational company record(s) [{', '.join(colliding_ops)}] "
                        "not merged automatically without LEI/CIK curation."
                    ),
                    candidate_structural_ids=[str(struct_id)],
                    candidate_operational_ids=colliding_ops,
                    source_provenance=["clean_companies.csv", "companies_master.csv"],
                )
            )
            continue
        records.append(
            EntityMappingRecord(
                canonical_entity_id=str(struct_id),
                display_name=str(attrs.get("name", struct_id)),
                structural_company_id=str(struct_id),
                operational_company_id=None,
                structural_name=str(attrs.get("name", struct_id)),
                operational_name=None,
                structural_sector=attrs.get("sector"),
                operational_industry=None,
                country=attrs.get("country"),
                mapping_status="unmatched",
                mapping_confidence="none",
                mapping_method="structural_only_entity",
                evidence=(
                    f"Structural node '{struct_id}' is recorded in the structural graph only and is "
                    "outside the 30-company Phase O1-O5 operational pilot scope."
                ),
                ambiguity_reason=None,
                candidate_structural_ids=[str(struct_id)],
                candidate_operational_ids=[],
                source_provenance=["clean_companies.csv"],
            )
        )

    status_counts: Dict[str, int] = {
        "matched": 0,
        "unmatched": 0,
        "ambiguous": 0,
        "requires_review": 0,
    }
    for rec in records:
        status_counts[rec.mapping_status] = status_counts.get(rec.mapping_status, 0) + 1

    return records, status_counts
