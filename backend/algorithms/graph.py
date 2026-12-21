"""Manual Conflict Graph implementation for hospital shift scheduling.

Each vertex represents a single required assignment slot
(e.g. Dokter-IGD-2027-01-04-PAGI-S1).

An undirected edge connects two vertices of the same profession when assigning
the same staff member to both would violate either:
1. Time overlap (same date and overlapping shift interval) -> edge_type = "overlap"
2. Minimum rest duration (gap between shifts < min_rest_hours) ->
   edge_type = "back_to_back" (0h gap) or "rest_violation" (0 < gap < min_rest_hours)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Dict, List, Set, Tuple


@dataclass(frozen=True)
class ShiftVertex:
    """Single required staff slot modeled as a vertex V in the conflict graph."""

    vertex_id: str
    requirement_id: str
    slot_index: int
    date: str
    unit: str
    shift_id: str
    shift_name: str
    start_time: str
    end_time: str
    start_dt: datetime
    end_dt: datetime
    profession: str
    day_index: int  # 0..6 relative to planning start
    shift_order: int  # 0=PAGI, 1=SORE, 2=MALAM

    def to_dict(self) -> Dict[str, object]:
        return {
            "vertex_id": self.vertex_id,
            "requirement_id": self.requirement_id,
            "slot_index": self.slot_index,
            "date": self.date,
            "unit": self.unit,
            "shift_id": self.shift_id,
            "shift_name": self.shift_name,
            "start_time": self.start_time,
            "end_time": self.end_time,
            "start_iso": self.start_dt.isoformat(),
            "end_iso": self.end_dt.isoformat(),
            "profession": self.profession,
            "day_index": self.day_index,
            "shift_order": self.shift_order,
        }


@dataclass(frozen=True)
class ConflictEdge:
    """Undirected conflict edge E between two shift vertices."""

    source: str
    target: str
    edge_type: str  # "overlap" | "back_to_back" | "rest_violation"
    gap_hours: float

    def to_dict(self) -> Dict[str, object]:
        return {
            "source": self.source,
            "target": self.target,
            "edge_type": self.edge_type,
            "gap_hours": round(self.gap_hours, 2),
        }


@dataclass
class ConflictGraph:
    """Simple undirected graph G = (V, E) stored as an adjacency list."""

    name: str
    profession: str
    vertices: Dict[str, ShiftVertex] = field(default_factory=dict)
    adjacency: Dict[str, Set[str]] = field(default_factory=dict)
    edges: List[ConflictEdge] = field(default_factory=list)
    edge_lookup: Dict[Tuple[str, str], ConflictEdge] = field(default_factory=dict)

    def add_vertex(self, vertex: ShiftVertex) -> None:
        if vertex.vertex_id not in self.vertices:
            self.vertices[vertex.vertex_id] = vertex
            self.adjacency[vertex.vertex_id] = set()

    def add_edge(self, u: str, v: str, edge_type: str, gap_hours: float) -> None:
        if u == v:
            return
        pair = (u, v) if u < v else (v, u)
        if pair in self.edge_lookup:
            return
        edge = ConflictEdge(source=pair[0], target=pair[1], edge_type=edge_type, gap_hours=gap_hours)
        self.edges.append(edge)
        self.edge_lookup[pair] = edge
        self.adjacency[u].add(v)
        self.adjacency[v].add(u)

    def degree(self, vertex_id: str) -> int:
        return len(self.adjacency.get(vertex_id, set()))

    def neighbors(self, vertex_id: str) -> Set[str]:
        return self.adjacency.get(vertex_id, set())

    @property
    def num_vertices(self) -> int:
        return len(self.vertices)

    @property
    def num_edges(self) -> int:
        return len(self.edges)

    def density(self) -> float:
        n = self.num_vertices
        if n <= 1:
            return 0.0
        return (2.0 * self.num_edges) / (n * (n - 1))

    def summary(self) -> Dict[str, object]:
        degrees = [len(adj) for adj in self.adjacency.values()]
        edge_types: Dict[str, int] = {"overlap": 0, "back_to_back": 0, "rest_violation": 0}
        for edge in self.edges:
            edge_types[edge.edge_type] = edge_types.get(edge.edge_type, 0) + 1

        return {
            "name": self.name,
            "profession": self.profession,
            "num_vertices": self.num_vertices,
            "num_edges": self.num_edges,
            "density": round(self.density(), 4),
            "min_degree": min(degrees) if degrees else 0,
            "max_degree": max(degrees) if degrees else 0,
            "avg_degree": round(sum(degrees) / len(degrees), 2) if degrees else 0.0,
            "edge_counts_by_type": edge_types,
            "connected_components": self.count_connected_components(),
        }

    def count_connected_components(self) -> int:
        visited: Set[str] = set()
        components = 0
        for vid in self.vertices:
            if vid in visited:
                continue
            components += 1
            stack = [vid]
            visited.add(vid)
            while stack:
                curr = stack.pop()
                for nxt in self.adjacency[curr]:
                    if nxt not in visited:
                        visited.add(nxt)
                        stack.append(nxt)
        return components


def classify_conflict(a: ShiftVertex, b: ShiftVertex, min_rest_hours: float) -> Tuple[str | None, float]:
    """Determine if two shift vertices conflict and return (edge_type, gap_hours).

    gap_hours < 0 means the two intervals directly overlap.
    gap_hours == 0 means they are back-to-back (one ends exactly when the other begins).
    0 < gap_hours < min_rest_hours means insufficient rest between shifts.
    """
    # Check interval overlap: max(start) < min(end)
    latest_start = max(a.start_dt, b.start_dt)
    earliest_end = min(a.end_dt, b.end_dt)
    overlap_seconds = (earliest_end - latest_start).total_seconds()
    if overlap_seconds > 0:
        return "overlap", -(overlap_seconds / 3600.0)

    # Disjoint intervals: compute gap between earlier end and later start
    if a.end_dt <= b.start_dt:
        gap_hours = (b.start_dt - a.end_dt).total_seconds() / 3600.0
    else:
        gap_hours = (a.start_dt - b.end_dt).total_seconds() / 3600.0

    if gap_hours == 0:
        return "back_to_back", 0.0
    if gap_hours < min_rest_hours:
        return "rest_violation", gap_hours
    return None, gap_hours


def build_conflict_graph(
    vertices: List[ShiftVertex],
    profession: str,
    min_rest_hours: float = 11.0,
    include_rest_edges: bool = True,
) -> ConflictGraph:
    """Build a ConflictGraph for a single profession from its required shift vertices."""
    graph = ConflictGraph(
        name=f"Conflict Graph — {profession}",
        profession=profession,
    )

    ordered = sorted(
        vertices,
        key=lambda v: (v.start_dt, v.unit, v.slot_index),
    )
    for v in ordered:
        graph.add_vertex(v)

    n = len(ordered)
    for i in range(n):
        va = ordered[i]
        for j in range(i + 1, n):
            vb = ordered[j]
            edge_type, gap_hours = classify_conflict(va, vb, min_rest_hours)
            if edge_type is None:
                continue
            if not include_rest_edges and edge_type != "overlap":
                continue
            graph.add_edge(va.vertex_id, vb.vertex_id, edge_type, gap_hours)

    return graph
