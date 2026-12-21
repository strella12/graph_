"""Scheduling service orchestrating graph construction, greedy coloring,
validation, workload analytics, and algorithm comparison.
"""

from __future__ import annotations

import statistics
import time
from typing import Dict, List, Optional, Tuple

from algorithms.graph import ConflictGraph, build_conflict_graph
from algorithms.greedy_coloring import ColoringResult, run_greedy_coloring
from services.data_loader import HospitalDataset
from services.validator import validate_schedule


def _build_graphs(
    dataset: HospitalDataset,
    min_rest_hours: float,
    include_rest_edges: bool,
) -> Dict[str, ConflictGraph]:
    return {
        "Dokter": build_conflict_graph(
            dataset.vertices_by_profession.get("Dokter", []),
            profession="Dokter",
            min_rest_hours=min_rest_hours,
            include_rest_edges=include_rest_edges,
        ),
        "Perawat": build_conflict_graph(
            dataset.vertices_by_profession.get("Perawat", []),
            profession="Perawat",
            min_rest_hours=min_rest_hours,
            include_rest_edges=include_rest_edges,
        ),
    }


def _compute_staff_workload(
    dataset: HospitalDataset,
    graphs: Dict[str, ConflictGraph],
    assignments_by_prof: Dict[str, Dict[str, Optional[str]]],
    max_shifts_override: Optional[int],
) -> Tuple[List[Dict[str, object]], Dict[str, Dict[str, object]]]:
    assigned_map: Dict[str, List[Dict[str, object]]] = {s.staff_id: [] for s in dataset.staff_members}

    for prof, graph in graphs.items():
        assignments = assignments_by_prof.get(prof, {})
        for vid, sid in assignments.items():
            if sid is None:
                continue
            v = graph.vertices[vid]
            assigned_map[sid].append(
                {
                    "vertex_id": vid,
                    "date": v.date,
                    "unit": v.unit,
                    "shift_id": v.shift_id,
                    "shift_name": v.shift_name,
                    "start_time": v.start_time,
                    "end_time": v.end_time,
                    "is_primary_unit": dataset.staff_by_id[sid].primary_unit == v.unit,
                }
            )

    workload_rows: List[Dict[str, object]] = []
    for staff in dataset.staff_members:
        shifts_list = sorted(
            assigned_map[staff.staff_id],
            key=lambda x: (str(x["date"]), {"PAGI": 0, "SORE": 1, "MALAM": 2}.get(str(x["shift_id"]), 9)),
        )
        max_cap = max_shifts_override if max_shifts_override is not None else staff.max_shifts_per_week
        shift_dist = {"PAGI": 0, "SORE": 0, "MALAM": 0}
        unit_dist: Dict[str, int] = {u: 0 for u in dataset.units}
        primary_count = 0
        for item in shifts_list:
            shift_dist[str(item["shift_id"])] += 1
            unit_dist[str(item["unit"])] = unit_dist.get(str(item["unit"]), 0) + 1
            if item["is_primary_unit"]:
                primary_count += 1

        unavail_count = sum(
            1
            for d in dataset.dates
            for sh in dataset.shifts
            if not dataset.availability_map.get((staff.staff_id, d, sh["shift_id"]), False)
        )

        workload_rows.append(
            {
                "staff_id": staff.staff_id,
                "staff_name": staff.staff_name,
                "profession": staff.profession,
                "primary_unit": staff.primary_unit,
                "qualified_units": sorted(staff.qualified_units),
                "assigned_shifts": len(shifts_list),
                "max_shifts_per_week": max_cap,
                "utilization_pct": round((len(shifts_list) / max_cap) * 100, 1) if max_cap else 0.0,
                "primary_unit_shifts": primary_count,
                "unavailable_slots": unavail_count,
                "shift_distribution": shift_dist,
                "unit_distribution": unit_dist,
                "assignments": shifts_list,
            }
        )

    def _stats_for(prof: str) -> Dict[str, object]:
        counts = [r["assigned_shifts"] for r in workload_rows if r["profession"] == prof]
        if not counts:
            return {"min": 0, "max": 0, "mean": 0.0, "std": 0.0}
        return {
            "min": min(counts),
            "max": max(counts),
            "mean": round(statistics.mean(counts), 2),
            "std": round(statistics.pstdev(counts), 2),
        }

    fairness = {
        "Dokter": _stats_for("Dokter"),
        "Perawat": _stats_for("Perawat"),
    }
    return workload_rows, fairness


def _serialize_graph_payload(
    graph: ConflictGraph,
    result: ColoringResult,
    dataset: HospitalDataset,
    date_filter: Optional[str] = None,
    unit_filter: Optional[str] = None,
) -> Dict[str, object]:
    """Serialize vertices & edges for interactive React Flow visualization."""
    selected_vids = set()
    nodes: List[Dict[str, object]] = []

    for vid, v in sorted(
        graph.vertices.items(),
        key=lambda item: (item[1].day_index, item[1].shift_order, item[1].unit, item[1].slot_index),
    ):
        if date_filter and v.date != date_filter:
            continue
        if unit_filter and v.unit != unit_filter:
            continue
        selected_vids.add(vid)
        sid = result.assignments.get(vid)
        staff = dataset.staff_by_id.get(sid) if sid else None
        nodes.append(
            {
                **v.to_dict(),
                "degree": graph.degree(vid),
                "color_staff_id": sid,
                "color_staff_name": staff.staff_name if staff else None,
                "is_primary_unit": (staff.primary_unit == v.unit) if staff else False,
                "status": "assigned" if sid else "unfilled",
                "neighbor_ids": sorted(graph.neighbors(vid)),
            }
        )

    edges: List[Dict[str, object]] = []
    for edge in graph.edges:
        if edge.source in selected_vids and edge.target in selected_vids:
            edges.append(edge.to_dict())

    return {
        "summary": graph.summary(),
        "filtered": {
            "date": date_filter,
            "unit": unit_filter,
            "num_nodes": len(nodes),
            "num_edges": len(edges),
        },
        "nodes": nodes,
        "edges": edges,
    }


def generate_schedule(
    dataset: HospitalDataset,
    algorithm: str = "welsh_powell",
    color_strategy: str = "balanced",
    include_rest_edges: bool = True,
    max_shifts_override: Optional[int] = None,
    max_consecutive_override: Optional[int] = None,
    min_rest_override: Optional[float] = None,
) -> Dict[str, object]:
    """Run the complete HospitalShiftScheduler pipeline for both professions."""
    t0 = time.perf_counter()

    effective_min_rest = (
        float(min_rest_override)
        if min_rest_override is not None
        else float(dataset.rules.get("min_rest_hours", 11))
    )

    graphs = _build_graphs(
        dataset=dataset,
        min_rest_hours=effective_min_rest,
        include_rest_edges=include_rest_edges,
    )

    results: Dict[str, ColoringResult] = {}
    assignments_by_prof: Dict[str, Dict[str, Optional[str]]] = {}

    for prof in ("Dokter", "Perawat"):
        res = run_greedy_coloring(
            graph=graphs[prof],
            staff_pool=dataset.staff_members,
            availability=dataset.availability_map,
            algorithm=algorithm,
            color_strategy=color_strategy,
            max_shifts_override=max_shifts_override,
            max_consecutive_override=max_consecutive_override,
            min_rest_override=min_rest_override,
        )
        results[prof] = res
        assignments_by_prof[prof] = res.assignments

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

    validation = validate_schedule(
        dataset=dataset,
        graphs=graphs,
        assignments_by_prof=assignments_by_prof,
        max_shifts_override=max_shifts_override,
        max_consecutive_override=max_consecutive_override,
        min_rest_override=min_rest_override,
    )

    workload_rows, fairness = _compute_staff_workload(
        dataset=dataset,
        graphs=graphs,
        assignments_by_prof=assignments_by_prof,
        max_shifts_override=max_shifts_override,
    )

    # Flat assignment records for schedule table / matrix / CSV export
    flat_assignments: List[Dict[str, object]] = []
    for prof in ("Dokter", "Perawat"):
        graph = graphs[prof]
        for vid, v in sorted(
            graph.vertices.items(),
            key=lambda item: (item[1].day_index, item[1].shift_order, item[1].unit, item[1].slot_index),
        ):
            sid = results[prof].assignments.get(vid)
            staff = dataset.staff_by_id.get(sid) if sid else None
            flat_assignments.append(
                {
                    **v.to_dict(),
                    "degree": graph.degree(vid),
                    "staff_id": sid,
                    "staff_name": staff.staff_name if staff else "Unfilled",
                    "primary_unit": staff.primary_unit if staff else None,
                    "is_primary_unit": (staff.primary_unit == v.unit) if staff else False,
                    "status": "assigned" if sid else "unfilled",
                }
            )

    # Daily coverage summary for Recharts
    daily_coverage: List[Dict[str, object]] = []
    for d in dataset.dates:
        day_rows = [r for r in flat_assignments if r["date"] == d]
        doc_rows = [r for r in day_rows if r["profession"] == "Dokter"]
        nur_rows = [r for r in day_rows if r["profession"] == "Perawat"]
        daily_coverage.append(
            {
                "date": d,
                "label": d[5:],  # MM-DD
                "dokter_filled": sum(1 for r in doc_rows if r["status"] == "assigned"),
                "dokter_required": len(doc_rows),
                "perawat_filled": sum(1 for r in nur_rows if r["status"] == "assigned"),
                "perawat_required": len(nur_rows),
                "unfilled": sum(1 for r in day_rows if r["status"] == "unfilled"),
            }
        )

    # Unit coverage summary for Recharts
    unit_coverage: List[Dict[str, object]] = []
    for u in dataset.units:
        u_rows = [r for r in flat_assignments if r["unit"] == u]
        filled = sum(1 for r in u_rows if r["status"] == "assigned")
        primary = sum(1 for r in u_rows if r["is_primary_unit"])
        unit_coverage.append(
            {
                "unit": u,
                "required": len(u_rows),
                "filled": filled,
                "unfilled": len(u_rows) - filled,
                "primary_match": primary,
                "secondary_match": filled - primary,
            }
        )

    return {
        "config": {
            "algorithm": algorithm,
            "color_strategy": color_strategy,
            "include_rest_edges": include_rest_edges,
            "max_shifts_per_week": (
                max_shifts_override if max_shifts_override is not None else int(dataset.rules.get("max_shifts_per_week", 5))
            ),
            "max_consecutive_days": (
                max_consecutive_override
                if max_consecutive_override is not None
                else int(dataset.rules.get("max_consecutive_days", 5))
            ),
            "min_rest_hours": effective_min_rest,
            "is_default_rules": (
                max_shifts_override is None
                and max_consecutive_override is None
                and min_rest_override is None
            ),
        },
        "execution_time_ms": elapsed_ms,
        "summary": {
            "total_slots": validation["total_slots"],
            "filled_slots": validation["filled_slots"],
            "unfilled_slots": validation["unfilled_count"],
            "fill_rate_pct": validation["fill_rate_pct"],
            "is_valid": validation["is_valid"],
            "hard_error_count": validation["hard_error_count"],
            "primary_unit_match_pct": validation["primary_unit_match_pct"],
            "colors_used": {
                "Dokter": len(results["Dokter"].colors_used),
                "Perawat": len(results["Perawat"].colors_used),
                "total": len(results["Dokter"].colors_used) + len(results["Perawat"].colors_used),
            },
            "fairness": fairness,
        },
        "graphs": {
            "Dokter": _serialize_graph_payload(graphs["Dokter"], results["Dokter"], dataset),
            "Perawat": _serialize_graph_payload(graphs["Perawat"], results["Perawat"], dataset),
        },
        "validation": validation,
        "assignments": flat_assignments,
        "workload": workload_rows,
        "analytics": {
            "daily_coverage": daily_coverage,
            "unit_coverage": unit_coverage,
        },
        "steps": {
            "Dokter": [s.to_dict() for s in results["Dokter"].steps],
            "Perawat": [s.to_dict() for s in results["Perawat"].steps],
        },
    }


def compare_algorithms(
    dataset: HospitalDataset,
    include_rest_edges: bool = True,
    max_shifts_override: Optional[int] = None,
    max_consecutive_override: Optional[int] = None,
    min_rest_override: Optional[float] = None,
) -> List[Dict[str, object]]:
    """Benchmark all combinations of ordering algorithm and color selection heuristic."""
    combos = [
        ("welsh_powell", "balanced", "Welsh-Powell + Balanced"),
        ("welsh_powell", "primary_first", "Welsh-Powell + Primary First"),
        ("welsh_powell", "lexicographic", "Welsh-Powell + Lexicographic"),
        ("dsatur", "balanced", "DSATUR + Balanced"),
        ("dsatur", "primary_first", "DSATUR + Primary First"),
        ("mrv_greedy", "balanced", "MRV (Smallest Domain) + Balanced"),
    ]
    rows: List[Dict[str, object]] = []
    for algo, strategy, label in combos:
        res = generate_schedule(
            dataset=dataset,
            algorithm=algo,
            color_strategy=strategy,
            include_rest_edges=include_rest_edges,
            max_shifts_override=max_shifts_override,
            max_consecutive_override=max_consecutive_override,
            min_rest_override=min_rest_override,
        )
        rows.append(
            {
                "label": label,
                "algorithm": algo,
                "color_strategy": strategy,
                "filled_slots": res["summary"]["filled_slots"],
                "unfilled_slots": res["summary"]["unfilled_slots"],
                "fill_rate_pct": res["summary"]["fill_rate_pct"],
                "hard_errors": res["summary"]["hard_error_count"],
                "is_valid": res["summary"]["is_valid"],
                "colors_used_dokter": res["summary"]["colors_used"]["Dokter"],
                "colors_used_perawat": res["summary"]["colors_used"]["Perawat"],
                "primary_unit_match_pct": res["summary"]["primary_unit_match_pct"],
                "dokter_std": res["summary"]["fairness"]["Dokter"]["std"],
                "perawat_std": res["summary"]["fairness"]["Perawat"]["std"],
                "execution_time_ms": res["execution_time_ms"],
            }
        )
    return rows
