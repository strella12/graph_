import {
  formatDateShort,
  getMaxConsecutiveDays,
  getRestGapHours,
  getShiftInterval,
  getShiftOrder,
  intervalsOverlap,
} from '../utils/dateTime.js';

/**
 * Step 1–2: Expand shift_requirements into individual position vertices.
 */
function buildVerticesForProfession(requirements, profession) {
  const vertices = [];
  const filtered = requirements.filter((r) => r.profession === profession);

  for (const req of filtered) {
    const interval = getShiftInterval(req.date, req.start_time, req.end_time);
    for (let slot = 1; slot <= req.required_count; slot++) {
      const id = `${req.requirement_id}-S${slot}`;
      vertices.push({
        id,
        requirement_id: req.requirement_id,
        profession: req.profession,
        unit: req.unit,
        date: req.date,
        endDate: interval.endDate,
        shift_id: req.shift_id,
        shift_name: req.shift_name,
        start_time: req.start_time,
        end_time: req.end_time,
        startMs: interval.startMs,
        endMs: interval.endMs,
        isOvernight: interval.isOvernight,
        durationHours: interval.durationHours,
        slot,
        label: `${req.profession} – ${req.unit} – ${formatDateShort(req.date)} – ${req.shift_name} – Slot ${slot}`,
        shortLabel: `${req.unit} · ${req.shift_name} · S${slot}`,
      });
    }
  }

  return vertices;
}

/**
 * Step 4–5: Build conflict graph edges using strict date+time overlap
 * (handles overnight shifts accurately) and calculate vertex degrees.
 *
 * Also computes rest-window pairs (gap >= 0 and gap < min_rest_hours)
 * separately so the UI can optionally visualize them without conflating
 * strict time-overlap edges with rest-period constraints.
 */
function buildConflictGraph(vertices, minRestReference = 11) {
  const edges = [];
  const restEdges = [];
  const adjacency = new Map();
  const degreeMap = new Map();

  for (const v of vertices) {
    adjacency.set(v.id, new Set());
    degreeMap.set(v.id, 0);
  }

  for (let i = 0; i < vertices.length; i++) {
    const u = vertices[i];
    for (let j = i + 1; j < vertices.length; j++) {
      const v = vertices[j];
      if (intervalsOverlap(u, v)) {
        const edgeId = `e-${u.id}__${v.id}`;
        const overlapMinutes = Math.round(
          (Math.min(u.endMs, v.endMs) - Math.max(u.startMs, v.startMs)) / 60000
        );
        edges.push({
          id: edgeId,
          source: u.id,
          target: v.id,
          type: 'overlap',
          overlapMinutes,
          reason: `Waktu bertumpang tindih (${u.date} ${u.start_time}–${u.end_time} vs ${v.date} ${v.start_time}–${v.end_time})`,
        });
        adjacency.get(u.id).add(v.id);
        adjacency.get(v.id).add(u.id);
        degreeMap.set(u.id, degreeMap.get(u.id) + 1);
        degreeMap.set(v.id, degreeMap.get(v.id) + 1);
      } else {
        const gapHours = getRestGapHours(u, v);
        if (gapHours >= 0 && gapHours < minRestReference) {
          restEdges.push({
            id: `r-${u.id}__${v.id}`,
            source: u.id,
            target: v.id,
            type: 'rest',
            gapHours: Number(gapHours.toFixed(1)),
            reason: `Jeda istirahat ${Number(gapHours.toFixed(1))} jam < ${minRestReference} jam`,
          });
        }
      }
    }
  }

  for (const v of vertices) {
    v.degree = degreeMap.get(v.id) || 0;
  }

  return { edges, restEdges, adjacency, degreeMap };
}

/**
 * Evaluate every scheduling constraint for a candidate staff member on a vertex.
 * Returns { feasible: boolean, reason: string | null, isPrimaryUnit: boolean }.
 */
function evaluateCandidate({
  staffMember,
  vertex,
  assignedByStaff,
  qualificationMap,
  availabilityMap,
  adjacency,
}) {
  // 1. Profession must match
  if (staffMember.profession !== vertex.profession) {
    return { feasible: false, reason: 'profession_mismatch', isPrimaryUnit: false };
  }

  // 2. Unit qualification check
  const staffQuals = qualificationMap.get(staffMember.staff_id);
  if (!staffQuals || !staffQuals.has(vertex.unit)) {
    return { feasible: false, reason: 'not_qualified', isPrimaryUnit: false };
  }
  const isPrimaryUnit = Boolean(staffQuals.get(vertex.unit));

  // 3. Availability check on (date, shift_id)
  const availKey = `${staffMember.staff_id}|${vertex.date}|${vertex.shift_id}`;
  const avail = availabilityMap.get(availKey);
  if (!avail || !avail.is_available) {
    return { feasible: false, reason: 'unavailable', isPrimaryUnit };
  }

  const existingAssignments = assignedByStaff.get(staffMember.staff_id) || [];

  // 4. Weekly shift limit
  if (existingAssignments.length >= staffMember.max_shifts_per_week) {
    return { feasible: false, reason: 'max_shifts_reached', isPrimaryUnit };
  }

  const neighbors = adjacency.get(vertex.id);

  // 5. Overlap conflict check (both graph adjacency and exact timestamp check)
  for (const assigned of existingAssignments) {
    if (neighbors.has(assigned.id) || intervalsOverlap(assigned, vertex)) {
      return { feasible: false, reason: 'time_overlap', isPrimaryUnit };
    }
  }

  // 6. Minimum rest hours check (between end of previous and start of next, in both directions)
  for (const assigned of existingAssignments) {
    const gapHours = getRestGapHours(assigned, vertex);
    if (gapHours < staffMember.min_rest_hours) {
      return { feasible: false, reason: 'insufficient_rest', isPrimaryUnit };
    }
  }

  // 7. Maximum consecutive working days check
  const candidateDates = existingAssignments.map((a) => a.date);
  candidateDates.push(vertex.date);
  const consecutiveDays = getMaxConsecutiveDays(candidateDates);
  if (consecutiveDays > staffMember.max_consecutive_days) {
    return { feasible: false, reason: 'max_consecutive_days', isPrimaryUnit };
  }

  return { feasible: true, reason: null, isPrimaryUnit };
}

const REASON_LABELS = {
  profession_mismatch: 'Profesi tidak sesuai',
  not_qualified: 'Tidak memiliki kualifikasi unit',
  unavailable: 'Tidak tersedia (cuti/berhalangan)',
  max_shifts_reached: 'Batas shift mingguan tercapai',
  time_overlap: 'Konflik jadwal bertumpang tindih',
  insufficient_rest: 'Jeda istirahat kurang dari minimum',
  max_consecutive_days: 'Melebihi batas hari berturut-turut',
};

/**
 * Step 6–10: Run Greedy Largest Degree First (Welsh-Powell) coloring
 * independently for a single profession group.
 */
function colorProfessionGraph({
  profession,
  requirements,
  staffList,
  qualificationMap,
  availabilityMap,
}) {
  const startTimePerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const groupStaff = staffList
    .filter((s) => s.profession === profession)
    .sort((a, b) => a.staff_id.localeCompare(b.staff_id));

  const minRestRef = groupStaff.length > 0
    ? Math.max(...groupStaff.map((s) => s.min_rest_hours))
    : 11;

  // Build vertices, edges, degrees
  const vertices = buildVerticesForProfession(requirements, profession);
  const { edges, restEdges, adjacency } = buildConflictGraph(vertices, minRestRef);

  // Sort vertices: Largest Degree First (Welsh-Powell), deterministic chronological tie-break
  const orderedVertices = [...vertices].sort((a, b) => {
    if (b.degree !== a.degree) return b.degree - a.degree;
    if (a.startMs !== b.startMs) return a.startMs - b.startMs;
    const shiftDiff = getShiftOrder(a.shift_id) - getShiftOrder(b.shift_id);
    if (shiftDiff !== 0) return shiftDiff;
    const unitDiff = a.unit.localeCompare(b.unit);
    if (unitDiff !== 0) return unitDiff;
    return a.slot - b.slot;
  });

  const assignedByStaff = new Map(groupStaff.map((s) => [s.staff_id, []]));
  const assignments = [];
  const stepLog = [];
  const usedColors = new Set();

  let orderIndex = 1;
  for (const vertex of orderedVertices) {
    const feasibleCandidates = [];
    const rejectionSummary = {};

    for (const staffMember of groupStaff) {
      const check = evaluateCandidate({
        staffMember,
        vertex,
        assignedByStaff,
        qualificationMap,
        availabilityMap,
        adjacency,
      });

      if (check.feasible) {
        feasibleCandidates.push({
          staffMember,
          currentLoad: (assignedByStaff.get(staffMember.staff_id) || []).length,
          isPrimaryUnit: check.isPrimaryUnit,
        });
      } else {
        rejectionSummary[check.reason] = (rejectionSummary[check.reason] || 0) + 1;
      }
    }

    // Balanced deterministic tie-breaking:
    // 1. Fewest assigned shifts so far
    // 2. Primary unit qualification preferred
    // 3. Lexicographical staff_id
    feasibleCandidates.sort((a, b) => {
      if (a.currentLoad !== b.currentLoad) return a.currentLoad - b.currentLoad;
      if (a.isPrimaryUnit !== b.isPrimaryUnit) return a.isPrimaryUnit ? -1 : 1;
      return a.staffMember.staff_id.localeCompare(b.staffMember.staff_id);
    });

    if (feasibleCandidates.length > 0) {
      const chosen = feasibleCandidates[0];
      const staffId = chosen.staffMember.staff_id;
      const assignedRecord = {
        ...vertex,
        orderIndex,
        status: 'ASSIGNED',
        assignedStaffId: staffId,
        assignedStaffName: chosen.staffMember.staff_name,
        color: staffId,
        isPrimaryUnit: chosen.isPrimaryUnit,
        candidateCount: feasibleCandidates.length,
        unfilledReason: null,
        rejectionSummary,
      };

      assignedByStaff.get(staffId).push(vertex);
      usedColors.add(staffId);
      assignments.push(assignedRecord);

      stepLog.push({
        step: orderIndex,
        vertexId: vertex.id,
        shortLabel: vertex.shortLabel,
        date: vertex.date,
        shift_name: vertex.shift_name,
        unit: vertex.unit,
        slot: vertex.slot,
        degree: vertex.degree,
        feasibleCount: feasibleCandidates.length,
        totalCandidates: groupStaff.length,
        assignedStaffId: staffId,
        assignedStaffName: chosen.staffMember.staff_name,
        isPrimaryUnit: chosen.isPrimaryUnit,
        loadBefore: chosen.currentLoad,
        status: 'ASSIGNED',
        rejectionSummary,
      });
    } else {
      // Build concise human-readable reason from dominant rejection causes
      const topReasons = Object.entries(rejectionSummary)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([k, count]) => `${REASON_LABELS[k] || k} (${count})`)
        .join('; ');

      const unfilledRecord = {
        ...vertex,
        orderIndex,
        status: 'UNFILLED',
        assignedStaffId: null,
        assignedStaffName: null,
        color: null,
        isPrimaryUnit: null,
        candidateCount: 0,
        unfilledReason: topReasons || 'Tidak ada kandidat yang memenuhi seluruh constraint',
        rejectionSummary,
      };
      assignments.push(unfilledRecord);

      stepLog.push({
        step: orderIndex,
        vertexId: vertex.id,
        shortLabel: vertex.shortLabel,
        date: vertex.date,
        shift_name: vertex.shift_name,
        unit: vertex.unit,
        slot: vertex.slot,
        degree: vertex.degree,
        feasibleCount: 0,
        totalCandidates: groupStaff.length,
        assignedStaffId: null,
        assignedStaffName: null,
        isPrimaryUnit: false,
        loadBefore: null,
        status: 'UNFILLED',
        unfilledReason: unfilledRecord.unfilledReason,
        rejectionSummary,
      });
    }

    orderIndex += 1;
  }

  const endTimePerf = typeof performance !== 'undefined' ? performance.now() : Date.now();

  // Compute workload summary per staff
  const staffWorkload = groupStaff.map((s) => {
    const list = assignedByStaff.get(s.staff_id) || [];
    return {
      staff_id: s.staff_id,
      staff_name: s.staff_name,
      profession: s.profession,
      primary_unit: s.primary_unit,
      assignedCount: list.length,
      maxShifts: s.max_shifts_per_week,
      maxConsecutiveDays: getMaxConsecutiveDays(list.map((v) => v.date)),
      allowedConsecutiveDays: s.max_consecutive_days,
      utilizationPct: s.max_shifts_per_week > 0
        ? Math.round((list.length / s.max_shifts_per_week) * 100)
        : 0,
    };
  });

  // Compute graph metrics
  const assignedCount = assignments.filter((a) => a.status === 'ASSIGNED').length;
  const unfilledCount = assignments.length - assignedCount;
  const degrees = vertices.map((v) => v.degree);
  const maxDegree = degrees.length > 0 ? Math.max(...degrees) : 0;
  const minDegree = degrees.length > 0 ? Math.min(...degrees) : 0;
  const avgDegree = degrees.length > 0
    ? Number((degrees.reduce((s, d) => s + d, 0) / degrees.length).toFixed(2))
    : 0;
  const density = vertices.length > 1
    ? Number(((2 * edges.length) / (vertices.length * (vertices.length - 1))).toFixed(4))
    : 0;

  return {
    profession,
    vertices: assignments,
    edges,
    restEdges,
    stepLog,
    staffWorkload,
    stats: {
      totalVertices: vertices.length,
      totalEdges: edges.length,
      totalRestPairs: restEdges.length,
      assignedCount,
      unfilledCount,
      colorsUsed: usedColors.size,
      totalCandidates: groupStaff.length,
      successRate: vertices.length > 0
        ? Number(((assignedCount / vertices.length) * 100).toFixed(2))
        : 0,
      maxDegree,
      minDegree,
      avgDegree,
      density,
      executionMs: Number((endTimePerf - startTimePerf).toFixed(2)),
    },
  };
}

/**
 * Audit generated assignments to independently verify zero constraint violations.
 */
export function verifyScheduleConstraints(result, dataset) {
  const violations = [];
  const allAssignments = [
    ...result.doctorGraph.vertices,
    ...result.nurseGraph.vertices,
  ];
  const assignedOnly = allAssignments.filter((a) => a.status === 'ASSIGNED');

  const byStaff = new Map();
  for (const a of assignedOnly) {
    if (!byStaff.has(a.assignedStaffId)) {
      byStaff.set(a.assignedStaffId, []);
    }
    byStaff.get(a.assignedStaffId).push(a);

    const member = dataset.staffMap.get(a.assignedStaffId);
    if (!member) {
      violations.push({ type: 'UNKNOWN_STAFF', vertexId: a.id, staffId: a.assignedStaffId });
      continue;
    }

    if (member.profession !== a.profession) {
      violations.push({ type: 'PROFESSION_MISMATCH', vertexId: a.id, staffId: a.assignedStaffId });
    }

    const quals = dataset.qualificationMap.get(a.assignedStaffId);
    if (!quals || !quals.has(a.unit)) {
      violations.push({ type: 'UNIT_QUALIFICATION', vertexId: a.id, staffId: a.assignedStaffId });
    }

    const avail = dataset.availabilityMap.get(`${a.assignedStaffId}|${a.date}|${a.shift_id}`);
    if (!avail || !avail.is_available) {
      violations.push({ type: 'UNAVAILABLE', vertexId: a.id, staffId: a.assignedStaffId });
    }
  }

  for (const [staffId, list] of byStaff.entries()) {
    const member = dataset.staffMap.get(staffId);
    if (!member) continue;

    if (list.length > member.max_shifts_per_week) {
      violations.push({
        type: 'MAX_SHIFTS_EXCEEDED',
        staffId,
        detail: `${list.length} > ${member.max_shifts_per_week}`,
      });
    }

    const streak = getMaxConsecutiveDays(list.map((x) => x.date));
    if (streak > member.max_consecutive_days) {
      violations.push({
        type: 'MAX_CONSECUTIVE_DAYS_EXCEEDED',
        staffId,
        detail: `${streak} > ${member.max_consecutive_days}`,
      });
    }

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (intervalsOverlap(list[i], list[j])) {
          violations.push({
            type: 'TIME_OVERLAP',
            staffId,
            detail: `${list[i].id} ↔ ${list[j].id}`,
          });
        } else {
          const gap = getRestGapHours(list[i], list[j]);
          if (gap < member.min_rest_hours) {
            violations.push({
              type: 'MIN_REST_VIOLATION',
              staffId,
              detail: `${list[i].id} ↔ ${list[j].id} (${gap}h < ${member.min_rest_hours}h)`,
            });
          }
        }
      }
    }
  }

  // Also check no conflict graph edge shares the same color
  for (const graph of [result.doctorGraph, result.nurseGraph]) {
    const vertexMap = new Map(graph.vertices.map((v) => [v.id, v]));
    for (const edge of graph.edges) {
      const u = vertexMap.get(edge.source);
      const v = vertexMap.get(edge.target);
      if (u?.assignedStaffId && v?.assignedStaffId && u.assignedStaffId === v.assignedStaffId) {
        violations.push({
          type: 'GRAPH_COLOR_CONFLICT',
          staffId: u.assignedStaffId,
          detail: `${edge.source} — ${edge.target}`,
        });
      }
    }
  }

  return {
    isValid: violations.length === 0,
    checkedAssignments: assignedOnly.length,
    violationCount: violations.length,
    violations,
  };
}

/**
 * Main entry point: runs Greedy Largest Degree First (Welsh-Powell)
 * separately for Dokter and Perawat conflict graphs.
 */
export function runGreedyLargestDegreeFirst(dataset) {
  const doctorGraph = colorProfessionGraph({
    profession: 'Dokter',
    requirements: dataset.requirements,
    staffList: dataset.staff,
    qualificationMap: dataset.qualificationMap,
    availabilityMap: dataset.availabilityMap,
  });

  const nurseGraph = colorProfessionGraph({
    profession: 'Perawat',
    requirements: dataset.requirements,
    staffList: dataset.staff,
    qualificationMap: dataset.qualificationMap,
    availabilityMap: dataset.availabilityMap,
  });

  const allAssignments = [...doctorGraph.vertices, ...nurseGraph.vertices].sort((a, b) => {
    if (a.startMs !== b.startMs) return a.startMs - b.startMs;
    const shiftDiff = getShiftOrder(a.shift_id) - getShiftOrder(b.shift_id);
    if (shiftDiff !== 0) return shiftDiff;
    const unitDiff = a.unit.localeCompare(b.unit);
    if (unitDiff !== 0) return unitDiff;
    if (a.profession !== b.profession) return a.profession.localeCompare(b.profession);
    return a.slot - b.slot;
  });

  const totalVertices = doctorGraph.stats.totalVertices + nurseGraph.stats.totalVertices;
  const totalEdges = doctorGraph.stats.totalEdges + nurseGraph.stats.totalEdges;
  const totalAssigned = doctorGraph.stats.assignedCount + nurseGraph.stats.assignedCount;
  const totalUnfilled = doctorGraph.stats.unfilledCount + nurseGraph.stats.unfilledCount;
  const successRate = totalVertices > 0
    ? Number(((totalAssigned / totalVertices) * 100).toFixed(2))
    : 0;

  const result = {
    algorithm: 'Greedy Largest Degree First (Welsh-Powell)',
    generatedAt: new Date().toISOString(),
    doctorGraph,
    nurseGraph,
    assignments: allAssignments,
    summary: {
      totalVertices,
      totalEdges,
      totalAssigned,
      totalUnfilled,
      successRate,
      totalExecutionMs: Number(
        (doctorGraph.stats.executionMs + nurseGraph.stats.executionMs).toFixed(2)
      ),
    },
  };

  result.verification = verifyScheduleConstraints(result, dataset);
  return result;
}
