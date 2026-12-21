"""Independent schedule validator checking every hard and soft rule."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Dict, List, Optional, Set, Tuple

from algorithms.graph import ConflictGraph, ShiftVertex, classify_conflict
from services.data_loader import HospitalDataset


def _longest_consecutive_streak(dates: List[str]) -> Tuple[int, List[str]]:
    if not dates:
        return 0, []
    unique_sorted = sorted(date.fromisoformat(d) for d in set(dates))
    best_streak = [unique_sorted[0]]
    current = [unique_sorted[0]]
    for i in range(1, len(unique_sorted)):
        if unique_sorted[i] == unique_sorted[i - 1] + timedelta(days=1):
            current.append(unique_sorted[i])
        else:
            if len(current) > len(best_streak):
                best_streak = current
            current = [unique_sorted[i]]
    if len(current) > len(best_streak):
        best_streak = current
    return len(best_streak), [d.isoformat() for d in best_streak]


def validate_schedule(
    dataset: HospitalDataset,
    graphs: Dict[str, ConflictGraph],
    assignments_by_prof: Dict[str, Dict[str, Optional[str]]],
    max_shifts_override: Optional[int] = None,
    max_consecutive_override: Optional[int] = None,
    min_rest_override: Optional[float] = None,
) -> Dict[str, object]:
    """Validate all hard scheduling rules independently of the coloring engine."""
    violations: List[Dict[str, object]] = []
    rule_counts: Dict[str, int] = {
        "profession_match": 0,
        "unit_qualification": 0,
        "availability": 0,
        "no_overlap": 0,
        "min_rest_hours": 0,
        "max_shifts_per_week": 0,
        "max_consecutive_days": 0,
        "graph_proper_coloring": 0,
        "unfilled_slots": 0,
    }

    staff_assigned_vertices: Dict[str, List[ShiftVertex]] = {
        s.staff_id: [] for s in dataset.staff_members
    }
    total_slots = 0
    filled_slots = 0
    primary_unit_matches = 0

    for profession, graph in graphs.items():
        assignments = assignments_by_prof.get(profession, {})

        # Check proper graph coloring on every edge
        for edge in graph.edges:
            cu = assignments.get(edge.source)
            cv = assignments.get(edge.target)
            if cu is not None and cv is not None and cu == cv:
                rule_counts["graph_proper_coloring"] += 1
                violations.append(
                    {
                        "rule": "graph_proper_coloring",
                        "severity": "error",
                        "staff_id": cu,
                        "vertices": [edge.source, edge.target],
                        "message": f"Konflik pewarnaan graf: {cu} ditugaskan ke dua simpul bertetangga ({edge.source} & {edge.target}, tipe={edge.edge_type}).",
                    }
                )

        # Check per-vertex rules
        for vid, vertex in graph.vertices.items():
            total_slots += 1
            sid = assignments.get(vid)
            if sid is None:
                rule_counts["unfilled_slots"] += 1
                violations.append(
                    {
                        "rule": "unfilled_slots",
                        "severity": "warning",
                        "staff_id": None,
                        "vertices": [vid],
                        "message": f"Slot {vid} ({vertex.profession}, {vertex.unit}, {vertex.date} {vertex.shift_id}) belum terisi (Unfilled).",
                    }
                )
                continue

            filled_slots += 1
            staff = dataset.staff_by_id.get(sid)
            if staff is None:
                rule_counts["profession_match"] += 1
                violations.append(
                    {
                        "rule": "profession_match",
                        "severity": "error",
                        "staff_id": sid,
                        "vertices": [vid],
                        "message": f"staff_id '{sid}' tidak ditemukan di dataset.",
                    }
                )
                continue

            staff_assigned_vertices[sid].append(vertex)

            if staff.profession != vertex.profession:
                rule_counts["profession_match"] += 1
                violations.append(
                    {
                        "rule": "profession_match",
                        "severity": "error",
                        "staff_id": sid,
                        "vertices": [vid],
                        "message": f"{sid} ({staff.profession}) ditugaskan ke slot {vertex.profession} ({vid}).",
                    }
                )

            if vertex.unit not in staff.qualified_units:
                rule_counts["unit_qualification"] += 1
                violations.append(
                    {
                        "rule": "unit_qualification",
                        "severity": "error",
                        "staff_id": sid,
                        "vertices": [vid],
                        "message": f"{sid} tidak memiliki kualifikasi untuk unit {vertex.unit} ({vid}).",
                    }
                )
            elif staff.primary_unit == vertex.unit:
                primary_unit_matches += 1

            if not dataset.availability_map.get((sid, vertex.date, vertex.shift_id), False):
                rule_counts["availability"] += 1
                violations.append(
                    {
                        "rule": "availability",
                        "severity": "error",
                        "staff_id": sid,
                        "vertices": [vid],
                        "message": f"{sid} tidak tersedia pada {vertex.date} shift {vertex.shift_id} ({vid}).",
                    }
                )

    # Check per-staff rules (overlap, rest, weekly cap, consecutive days)
    for staff in dataset.staff_members:
        assigned = sorted(staff_assigned_vertices[staff.staff_id], key=lambda v: v.start_dt)
        max_shifts = max_shifts_override if max_shifts_override is not None else staff.max_shifts_per_week
        max_consec = (
            max_consecutive_override if max_consecutive_override is not None else staff.max_consecutive_days
        )
        min_rest = min_rest_override if min_rest_override is not None else staff.min_rest_hours

        if len(assigned) > max_shifts:
            rule_counts["max_shifts_per_week"] += 1
            violations.append(
                {
                    "rule": "max_shifts_per_week",
                    "severity": "error",
                    "staff_id": staff.staff_id,
                    "vertices": [v.vertex_id for v in assigned],
                    "message": f"{staff.staff_id} memiliki {len(assigned)} shift (batas maksimal {max_shifts}).",
                }
            )

        streak_len, streak_dates = _longest_consecutive_streak([v.date for v in assigned])
        if streak_len > max_consec:
            rule_counts["max_consecutive_days"] += 1
            violations.append(
                {
                    "rule": "max_consecutive_days",
                    "severity": "error",
                    "staff_id": staff.staff_id,
                    "vertices": streak_dates,
                    "message": f"{staff.staff_id} bekerja {streak_len} hari berturut-turut (batas {max_consec}).",
                }
            )

        for i in range(len(assigned)):
            for j in range(i + 1, len(assigned)):
                va, vb = assigned[i], assigned[j]
                edge_type, gap_hours = classify_conflict(va, vb, min_rest)
                if edge_type == "overlap":
                    rule_counts["no_overlap"] += 1
                    violations.append(
                        {
                            "rule": "no_overlap",
                            "severity": "error",
                            "staff_id": staff.staff_id,
                            "vertices": [va.vertex_id, vb.vertex_id],
                            "message": f"{staff.staff_id} memiliki shift tumpang tindih: {va.vertex_id} dan {vb.vertex_id}.",
                        }
                    )
                elif edge_type in ("back_to_back", "rest_violation"):
                    rule_counts["min_rest_hours"] += 1
                    violations.append(
                        {
                            "rule": "min_rest_hours",
                            "severity": "error",
                            "staff_id": staff.staff_id,
                            "vertices": [va.vertex_id, vb.vertex_id],
                            "message": f"{staff.staff_id} jeda istirahat {gap_hours:.1f} jam < {min_rest:.1f} jam antara {va.vertex_id} dan {vb.vertex_id}.",
                        }
                    )

    hard_error_count = sum(1 for v in violations if v["severity"] == "error")

    checks = [
        {
            "key": "profession_match",
            "label": "Kesesuaian Profesi (Dokter/Perawat)",
            "passed": rule_counts["profession_match"] == 0,
            "violations": rule_counts["profession_match"],
            "description": "Dokter hanya mengisi slot Dokter, Perawat hanya mengisi slot Perawat.",
        },
        {
            "key": "unit_qualification",
            "label": "Kualifikasi Unit",
            "passed": rule_counts["unit_qualification"] == 0,
            "violations": rule_counts["unit_qualification"],
            "description": "Staf hanya ditempatkan pada unit yang tercantum di kualifikasinya.",
        },
        {
            "key": "availability",
            "label": "Ketersediaan Staf",
            "passed": rule_counts["availability"] == 0,
            "violations": rule_counts["availability"],
            "description": "Staf tidak dijadwalkan saat cuti atau tidak tersedia (is_available=False).",
        },
        {
            "key": "no_overlap",
            "label": "Tanpa Shift Tumpang Tindih",
            "passed": rule_counts["no_overlap"] == 0,
            "violations": rule_counts["no_overlap"],
            "description": "Tidak ada staf yang bekerja di dua tempat pada waktu bersamaan.",
        },
        {
            "key": "min_rest_hours",
            "label": f"Jeda Istirahat Minimum (≥ {min_rest_override if min_rest_override is not None else dataset.rules.get('min_rest_hours', 11)} jam)",
            "passed": rule_counts["min_rest_hours"] == 0,
            "violations": rule_counts["min_rest_hours"],
            "description": "Jeda antara akhir shift sebelumnya dan awal shift berikutnya memenuhi batas minimum.",
        },
        {
            "key": "max_shifts_per_week",
            "label": f"Batas Shift Mingguan (≤ {max_shifts_override if max_shifts_override is not None else dataset.rules.get('max_shifts_per_week', 5)} shift)",
            "passed": rule_counts["max_shifts_per_week"] == 0,
            "violations": rule_counts["max_shifts_per_week"],
            "description": "Jumlah penugasan per staf dalam 7 hari tidak melebihi batas maksimal.",
        },
        {
            "key": "max_consecutive_days",
            "label": f"Batas Hari Berturut-turut (≤ {max_consecutive_override if max_consecutive_override is not None else dataset.rules.get('max_consecutive_days', 5)} hari)",
            "passed": rule_counts["max_consecutive_days"] == 0,
            "violations": rule_counts["max_consecutive_days"],
            "description": "Tidak ada staf yang bekerja melebihi batas hari kerja berturut-turut.",
        },
        {
            "key": "graph_proper_coloring",
            "label": "Pewarnaan Graf Valid (Proper Coloring)",
            "passed": rule_counts["graph_proper_coloring"] == 0,
            "violations": rule_counts["graph_proper_coloring"],
            "description": "Tidak ada dua simpul bertetangga pada conflict graph yang memiliki warna (staff_id) sama.",
        },
        {
            "key": "coverage",
            "label": "Kelengkapan Pengisian Slot (189 Posisi)",
            "passed": rule_counts["unfilled_slots"] == 0,
            "violations": rule_counts["unfilled_slots"],
            "description": "Seluruh kebutuhan posisi terisi tanpa mengorbankan aturan (slot gagal ditandai Unfilled).",
        },
    ]

    return {
        "is_valid": hard_error_count == 0,
        "is_complete": rule_counts["unfilled_slots"] == 0,
        "hard_error_count": hard_error_count,
        "unfilled_count": rule_counts["unfilled_slots"],
        "total_slots": total_slots,
        "filled_slots": filled_slots,
        "fill_rate_pct": round((filled_slots / total_slots) * 100, 2) if total_slots else 0.0,
        "primary_unit_match_count": primary_unit_matches,
        "primary_unit_match_pct": round((primary_unit_matches / filled_slots) * 100, 2) if filled_slots else 0.0,
        "checks": checks,
        "violations": violations,
    }
