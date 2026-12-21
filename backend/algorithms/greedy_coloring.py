"""Manual Greedy Graph Coloring algorithms for HospitalShiftScheduler.

Implements three classic vertex-ordering heuristics without any external
optimization solver (no OR-Tools, no PuLP, no NetworkX coloring):

1. Welsh-Powell (Largest Degree First) with scarcity tie-breaking
2. DSATUR (Degree of Saturation)
3. Minimum Remaining Values (MRV / Smallest Available Domain First)

Colors represent staff members (staff_id) of the matching profession.
Hard constraints enforced strictly during color assignment:
- Matching profession
- Unit qualification
- Availability for (date, shift_id)
- Graph coloring constraint: no adjacent vertex holds the same staff_id
  (automatically guarantees no time overlap and respects min_rest_hours)
- Weekly shift limit: assigned_count < max_shifts_per_week
- Consecutive working days limit: <= max_consecutive_days
- Direct rest check (safety check if include_rest_edges is disabled)

If no feasible staff member exists for a vertex, it is honestly left Unfilled
with a detailed breakdown of why candidates were rejected.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Dict, List, Optional, Set, Tuple

from algorithms.graph import ConflictGraph, ShiftVertex, classify_conflict


@dataclass
class StaffMember:
    staff_id: str
    staff_name: str
    profession: str
    primary_unit: str
    qualified_units: Set[str]
    max_shifts_per_week: int
    max_consecutive_days: int
    min_rest_hours: float


@dataclass
class ColoringStep:
    step_number: int
    vertex_id: str
    date: str
    unit: str
    shift_id: str
    slot_index: int
    degree: int
    saturation_degree: int
    eligible_pool_size: int
    feasible_candidates_count: int
    assigned_staff_id: Optional[str]
    assigned_staff_name: Optional[str]
    is_primary_unit: bool
    status: str  # "assigned" | "unfilled"
    forbidden_neighbor_colors: List[str]
    rejection_summary: Dict[str, int]
    reason: str

    def to_dict(self) -> Dict[str, object]:
        return {
            "step_number": self.step_number,
            "vertex_id": self.vertex_id,
            "date": self.date,
            "unit": self.unit,
            "shift_id": self.shift_id,
            "slot_index": self.slot_index,
            "degree": self.degree,
            "saturation_degree": self.saturation_degree,
            "eligible_pool_size": self.eligible_pool_size,
            "feasible_candidates_count": self.feasible_candidates_count,
            "assigned_staff_id": self.assigned_staff_id,
            "assigned_staff_name": self.assigned_staff_name,
            "is_primary_unit": self.is_primary_unit,
            "status": self.status,
            "forbidden_neighbor_colors": self.forbidden_neighbor_colors,
            "rejection_summary": self.rejection_summary,
            "reason": self.reason,
        }


@dataclass
class ColoringResult:
    algorithm: str
    color_strategy: str
    profession: str
    assignments: Dict[str, Optional[str]] = field(default_factory=dict)
    steps: List[ColoringStep] = field(default_factory=list)
    unfilled_vertices: List[str] = field(default_factory=list)
    colors_used: Set[str] = field(default_factory=set)

    @property
    def total_vertices(self) -> int:
        return len(self.assignments)

    @property
    def filled_count(self) -> int:
        return sum(1 for val in self.assignments.values() if val is not None)

    @property
    def unfilled_count(self) -> int:
        return len(self.unfilled_vertices)


def _max_consecutive_streak(dates: Set[str]) -> int:
    """Compute the longest streak of consecutive ISO date strings."""
    if not dates:
        return 0
    parsed = sorted(date.fromisoformat(d) for d in dates)
    best = 1
    current = 1
    for i in range(1, len(parsed)):
        if parsed[i] == parsed[i - 1] + timedelta(days=1):
            current += 1
            if current > best:
                best = current
        else:
            current = 1
    return best


def _get_base_eligible_staff(
    vertex: ShiftVertex,
    staff_pool: List[StaffMember],
    availability: Dict[Tuple[str, str, str], bool],
) -> List[StaffMember]:
    """Staff matching profession, unit qualification, and availability for vertex."""
    eligible: List[StaffMember] = []
    for staff in staff_pool:
        if staff.profession != vertex.profession:
            continue
        if vertex.unit not in staff.qualified_units:
            continue
        if not availability.get((staff.staff_id, vertex.date, vertex.shift_id), False):
            continue
        eligible.append(staff)
    return eligible


def _evaluate_candidates(
    vertex: ShiftVertex,
    graph: ConflictGraph,
    staff_pool: List[StaffMember],
    availability: Dict[Tuple[str, str, str], bool],
    assignments: Dict[str, Optional[str]],
    staff_vertices: Dict[str, List[ShiftVertex]],
    staff_dates: Dict[str, Set[str]],
    max_shifts_override: Optional[int],
    max_consecutive_override: Optional[int],
    min_rest_override: Optional[float],
) -> Tuple[List[StaffMember], Set[str], Dict[str, int]]:
    """Return (feasible_candidates, forbidden_neighbor_colors, rejection_summary)."""
    neighbor_colors: Set[str] = set()
    for nb in graph.neighbors(vertex.vertex_id):
        assigned = assignments.get(nb)
        if assigned is not None:
            neighbor_colors.add(assigned)

    rejection: Dict[str, int] = {
        "unit_unqualified": 0,
        "unavailable": 0,
        "neighbor_conflict": 0,
        "rest_violation": 0,
        "max_shifts_reached": 0,
        "max_consecutive_days": 0,
    }
    feasible: List[StaffMember] = []

    for staff in staff_pool:
        if staff.profession != vertex.profession:
            continue

        if vertex.unit not in staff.qualified_units:
            rejection["unit_unqualified"] += 1
            continue

        if not availability.get((staff.staff_id, vertex.date, vertex.shift_id), False):
            rejection["unavailable"] += 1
            continue

        # 1. Core Graph Coloring constraint: neighbor cannot share color
        if staff.staff_id in neighbor_colors:
            rejection["neighbor_conflict"] += 1
            continue

        # 2. Direct overlap/rest check (protects against per-staff min_rest_hours
        #    or when graph was built in overlap-only mode)
        required_rest = min_rest_override if min_rest_override is not None else staff.min_rest_hours
        rest_conflict = False
        for existing_v in staff_vertices.get(staff.staff_id, []):
            edge_type, _ = classify_conflict(existing_v, vertex, required_rest)
            if edge_type is not None:
                rest_conflict = True
                break
        if rest_conflict:
            rejection["rest_violation"] += 1
            continue

        # 3. Weekly shift cap
        max_shifts = max_shifts_override if max_shifts_override is not None else staff.max_shifts_per_week
        if len(staff_vertices.get(staff.staff_id, [])) >= max_shifts:
            rejection["max_shifts_reached"] += 1
            continue

        # 4. Consecutive working days cap
        max_consec = (
            max_consecutive_override if max_consecutive_override is not None else staff.max_consecutive_days
        )
        candidate_dates = staff_dates.get(staff.staff_id, set()) | {vertex.date}
        if _max_consecutive_streak(candidate_dates) > max_consec:
            rejection["max_consecutive_days"] += 1
            continue

        feasible.append(staff)

    return feasible, neighbor_colors, rejection


def _choose_color(
    feasible: List[StaffMember],
    vertex: ShiftVertex,
    staff_vertices: Dict[str, List[ShiftVertex]],
    color_strategy: str,
) -> StaffMember:
    """Select the best feasible color (staff_id) according to color_strategy."""
    if color_strategy == "lexicographic":
        # Pure textbook greedy: first feasible color in ID order
        return min(feasible, key=lambda s: s.staff_id)

    if color_strategy == "primary_first":
        # Prefer staff whose primary unit matches this slot, then lowest load
        return min(
            feasible,
            key=lambda s: (
                0 if s.primary_unit == vertex.unit else 1,
                len(staff_vertices.get(s.staff_id, [])),
                s.staff_id,
            ),
        )

    # Default: "balanced" — fairest workload distribution, preferring primary unit on ties
    return min(
        feasible,
        key=lambda s: (
            len(staff_vertices.get(s.staff_id, [])),
            0 if s.primary_unit == vertex.unit else 1,
            s.staff_id,
        ),
    )


def _saturation_degree(
    vertex_id: str,
    graph: ConflictGraph,
    assignments: Dict[str, Optional[str]],
) -> int:
    """Number of distinct colors assigned to neighbors of vertex_id."""
    colors: Set[str] = set()
    for nb in graph.neighbors(vertex_id):
        c = assignments.get(nb)
        if c is not None:
            colors.add(c)
    return len(colors)


def run_greedy_coloring(
    graph: ConflictGraph,
    staff_pool: List[StaffMember],
    availability: Dict[Tuple[str, str, str], bool],
    algorithm: str = "welsh_powell",
    color_strategy: str = "balanced",
    max_shifts_override: Optional[int] = None,
    max_consecutive_override: Optional[int] = None,
    min_rest_override: Optional[float] = None,
) -> ColoringResult:
    """Execute manual Greedy Graph Coloring on a ConflictGraph.

    Parameters
    ----------
    algorithm:
        - "welsh_powell": Largest Degree First (static ordering), ties broken by
          smallest eligible staff pool, then chronological order.
        - "dsatur": Degree of Saturation (dynamic ordering), picks vertex with most
          distinct colors in its neighborhood, ties broken by degree then scarcity.
        - "mrv_greedy": Minimum Remaining Values (dynamic ordering), picks vertex with
          fewest currently feasible candidates, ties broken by degree.
    color_strategy:
        - "balanced": Lowest current workload first, then primary unit match.
        - "primary_first": Primary unit match first, then lowest workload.
        - "lexicographic": Lowest staff_id first (pure textbook greedy).
    """
    valid_algos = {"welsh_powell", "dsatur", "mrv_greedy"}
    if algorithm not in valid_algos:
        raise ValueError(f"Unknown algorithm '{algorithm}'. Choose from {sorted(valid_algos)}.")

    valid_strategies = {"balanced", "primary_first", "lexicographic"}
    if color_strategy not in valid_strategies:
        raise ValueError(
            f"Unknown color_strategy '{color_strategy}'. Choose from {sorted(valid_strategies)}."
        )

    prof_staff = sorted(
        [s for s in staff_pool if s.profession == graph.profession],
        key=lambda s: s.staff_id,
    )

    base_eligible_sizes: Dict[str, int] = {
        vid: len(_get_base_eligible_staff(v, prof_staff, availability))
        for vid, v in graph.vertices.items()
    }

    assignments: Dict[str, Optional[str]] = {}
    staff_vertices: Dict[str, List[ShiftVertex]] = {s.staff_id: [] for s in prof_staff}
    staff_dates: Dict[str, Set[str]] = {s.staff_id: set() for s in prof_staff}
    steps: List[ColoringStep] = []
    unfilled: List[str] = []
    colors_used: Set[str] = set()

    uncolored: Set[str] = set(graph.vertices.keys())

    # Precompute static order for Welsh-Powell
    static_order: List[str] = []
    if algorithm == "welsh_powell":
        static_order = sorted(
            graph.vertices.keys(),
            key=lambda vid: (
                -graph.degree(vid),
                base_eligible_sizes[vid],
                graph.vertices[vid].start_dt,
                graph.vertices[vid].unit,
                graph.vertices[vid].slot_index,
            ),
        )

    step_num = 0
    while uncolored:
        step_num += 1

        if algorithm == "welsh_powell":
            next_vid = static_order[step_num - 1]
            sat = _saturation_degree(next_vid, graph, assignments)
            feasible, forbidden, rejection = _evaluate_candidates(
                graph.vertices[next_vid],
                graph,
                prof_staff,
                availability,
                assignments,
                staff_vertices,
                staff_dates,
                max_shifts_override,
                max_consecutive_override,
                min_rest_override,
            )
        elif algorithm == "dsatur":
            next_vid = max(
                uncolored,
                key=lambda vid: (
                    _saturation_degree(vid, graph, assignments),
                    graph.degree(vid),
                    -base_eligible_sizes[vid],
                    -graph.vertices[vid].day_index,
                    -graph.vertices[vid].shift_order,
                    vid,
                ),
            )
            sat = _saturation_degree(next_vid, graph, assignments)
            feasible, forbidden, rejection = _evaluate_candidates(
                graph.vertices[next_vid],
                graph,
                prof_staff,
                availability,
                assignments,
                staff_vertices,
                staff_dates,
                max_shifts_override,
                max_consecutive_override,
                min_rest_override,
            )
        else:
            # mrv_greedy: dynamically choose vertex with smallest feasible domain
            evaluated: Dict[str, Tuple[List[StaffMember], Set[str], Dict[str, int]]] = {}
            for vid in uncolored:
                evaluated[vid] = _evaluate_candidates(
                    graph.vertices[vid],
                    graph,
                    prof_staff,
                    availability,
                    assignments,
                    staff_vertices,
                    staff_dates,
                    max_shifts_override,
                    max_consecutive_override,
                    min_rest_override,
                )
            next_vid = min(
                uncolored,
                key=lambda vid: (
                    len(evaluated[vid][0]),
                    -graph.degree(vid),
                    base_eligible_sizes[vid],
                    graph.vertices[vid].start_dt,
                    vid,
                ),
            )
            sat = _saturation_degree(next_vid, graph, assignments)
            feasible, forbidden, rejection = evaluated[next_vid]

        uncolored.remove(next_vid)
        vertex = graph.vertices[next_vid]

        if feasible:
            chosen = _choose_color(feasible, vertex, staff_vertices, color_strategy)
            assignments[next_vid] = chosen.staff_id
            staff_vertices[chosen.staff_id].append(vertex)
            staff_dates[chosen.staff_id].add(vertex.date)
            colors_used.add(chosen.staff_id)
            is_primary = chosen.primary_unit == vertex.unit
            load_after = len(staff_vertices[chosen.staff_id])
            reason = (
                f"Dipilih {chosen.staff_id} ({chosen.staff_name}) dengan strategi '{color_strategy}'. "
                f"Unit {'utama' if is_primary else 'sekunder'}, total beban menjadi {load_after} shift. "
                f"{len(feasible)} kandidat feasible dari {base_eligible_sizes[next_vid]} staf eligible."
            )
            steps.append(
                ColoringStep(
                    step_number=step_num,
                    vertex_id=next_vid,
                    date=vertex.date,
                    unit=vertex.unit,
                    shift_id=vertex.shift_id,
                    slot_index=vertex.slot_index,
                    degree=graph.degree(next_vid),
                    saturation_degree=sat,
                    eligible_pool_size=base_eligible_sizes[next_vid],
                    feasible_candidates_count=len(feasible),
                    assigned_staff_id=chosen.staff_id,
                    assigned_staff_name=chosen.staff_name,
                    is_primary_unit=is_primary,
                    status="assigned",
                    forbidden_neighbor_colors=sorted(forbidden),
                    rejection_summary=rejection,
                    reason=reason,
                )
            )
        else:
            assignments[next_vid] = None
            unfilled.append(next_vid)
            top_reasons = [
                f"{k}={v}" for k, v in rejection.items() if v > 0
            ]
            reason = (
                "Tidak ada staf feasible tanpa melanggar constraint ("
                + ", ".join(top_reasons)
                + "). Ditandai Unfilled."
            )
            steps.append(
                ColoringStep(
                    step_number=step_num,
                    vertex_id=next_vid,
                    date=vertex.date,
                    unit=vertex.unit,
                    shift_id=vertex.shift_id,
                    slot_index=vertex.slot_index,
                    degree=graph.degree(next_vid),
                    saturation_degree=sat,
                    eligible_pool_size=base_eligible_sizes[next_vid],
                    feasible_candidates_count=0,
                    assigned_staff_id=None,
                    assigned_staff_name=None,
                    is_primary_unit=False,
                    status="unfilled",
                    forbidden_neighbor_colors=sorted(forbidden),
                    rejection_summary=rejection,
                    reason=reason,
                )
            )

    return ColoringResult(
        algorithm=algorithm,
        color_strategy=color_strategy,
        profession=graph.profession,
        assignments=assignments,
        steps=steps,
        unfilled_vertices=unfilled,
        colors_used=colors_used,
    )
