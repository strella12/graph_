export type AlgorithmId = "welsh_powell" | "dsatur" | "mrv_greedy";
export type ColorStrategyId = "balanced" | "primary_first" | "lexicographic";
export type Profession = "Dokter" | "Perawat";

export interface DatasetSummary {
  dataset_type: string;
  disclaimer: string;
  data_dir: string;
  planning_period: {
    start: string;
    end: string;
    days: number;
    dates: string[];
  };
  units: string[];
  shifts: {
    shift_id: string;
    shift_name: string;
    start_time: string;
    end_time: string;
  }[];
  staff_counts: {
    total: number;
    Dokter: number;
    Perawat: number;
  };
  required_slots: {
    total: number;
    Dokter: number;
    Perawat: number;
  };
  availability: {
    total_records: number;
    available_records: number;
    unavailable_records: number;
  };
  rules: Record<string, string | number>;
  csv_files: Record<string, number>;
}

export interface StaffItem {
  staff_id: string;
  staff_name: string;
  profession: Profession;
  primary_unit: string;
  qualified_units: string[];
  max_shifts_per_week: number;
  max_consecutive_days: number;
  min_rest_hours: number;
  unavailable_count: number;
  unavailable_details: {
    date: string;
    shift_id: string;
    note: string;
  }[];
}

export interface AvailabilityItem {
  staff_id: string;
  staff_name: string;
  profession: string;
  date: string;
  shift_id: string;
  is_available: boolean;
  note: string;
}

export interface RequirementItem {
  requirement_id: string;
  date: string;
  unit: string;
  shift_id: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  profession: string;
  required_count: number;
}

export interface GraphSummary {
  name: string;
  profession: Profession;
  num_vertices: number;
  num_edges: number;
  density: number;
  min_degree: number;
  max_degree: number;
  avg_degree: number;
  edge_counts_by_type: {
    overlap: number;
    back_to_back: number;
    rest_violation: number;
  };
  connected_components: number;
}

export interface GraphNodeData {
  vertex_id: string;
  requirement_id: string;
  slot_index: number;
  date: string;
  unit: string;
  shift_id: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  start_iso: string;
  end_iso: string;
  profession: Profession;
  day_index: number;
  shift_order: number;
  degree: number;
  color_staff_id: string | null;
  color_staff_name: string | null;
  is_primary_unit: boolean;
  status: "assigned" | "unfilled";
  neighbor_ids: string[];
}

export interface GraphEdgeData {
  source: string;
  target: string;
  edge_type: "overlap" | "back_to_back" | "rest_violation";
  gap_hours: number;
}

export interface GraphPayload {
  summary: GraphSummary;
  filtered: {
    date: string | null;
    unit: string | null;
    num_nodes: number;
    num_edges: number;
  };
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export interface ColoringStep {
  step_number: number;
  vertex_id: string;
  date: string;
  unit: string;
  shift_id: string;
  slot_index: number;
  degree: number;
  saturation_degree: number;
  eligible_pool_size: number;
  feasible_candidates_count: number;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  is_primary_unit: boolean;
  status: "assigned" | "unfilled";
  forbidden_neighbor_colors: string[];
  rejection_summary: Record<string, number>;
  reason: string;
}

export interface ValidationCheck {
  key: string;
  label: string;
  passed: boolean;
  violations: number;
  description: string;
}

export interface ValidationViolation {
  rule: string;
  severity: "error" | "warning";
  staff_id: string | null;
  vertices: string[];
  message: string;
}

export interface AssignmentRow {
  vertex_id: string;
  requirement_id: string;
  slot_index: number;
  date: string;
  unit: string;
  shift_id: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  profession: Profession;
  day_index: number;
  shift_order: number;
  degree: number;
  staff_id: string | null;
  staff_name: string;
  primary_unit: string | null;
  is_primary_unit: boolean;
  status: "assigned" | "unfilled";
}

export interface WorkloadRow {
  staff_id: string;
  staff_name: string;
  profession: Profession;
  primary_unit: string;
  qualified_units: string[];
  assigned_shifts: number;
  max_shifts_per_week: number;
  utilization_pct: number;
  primary_unit_shifts: number;
  unavailable_slots: number;
  shift_distribution: {
    PAGI: number;
    SORE: number;
    MALAM: number;
  };
  unit_distribution: Record<string, number>;
  assignments: {
    vertex_id: string;
    date: string;
    unit: string;
    shift_id: string;
    shift_name: string;
    start_time: string;
    end_time: string;
    is_primary_unit: boolean;
  }[];
}

export interface FairnessStats {
  min: number;
  max: number;
  mean: number;
  std: number;
}

export interface ScheduleResponse {
  config: {
    algorithm: AlgorithmId;
    color_strategy: ColorStrategyId;
    include_rest_edges: boolean;
    max_shifts_per_week: number;
    max_consecutive_days: number;
    min_rest_hours: number;
    is_default_rules: boolean;
  };
  execution_time_ms: number;
  summary: {
    total_slots: number;
    filled_slots: number;
    unfilled_slots: number;
    fill_rate_pct: number;
    is_valid: boolean;
    hard_error_count: number;
    primary_unit_match_pct: number;
    colors_used: {
      Dokter: number;
      Perawat: number;
      total: number;
    };
    fairness: {
      Dokter: FairnessStats;
      Perawat: FairnessStats;
    };
  };
  graphs: {
    Dokter: GraphPayload;
    Perawat: GraphPayload;
  };
  validation: {
    is_valid: boolean;
    is_complete: boolean;
    hard_error_count: number;
    unfilled_count: number;
    total_slots: number;
    filled_slots: number;
    fill_rate_pct: number;
    primary_unit_match_count: number;
    primary_unit_match_pct: number;
    checks: ValidationCheck[];
    violations: ValidationViolation[];
  };
  assignments: AssignmentRow[];
  workload: WorkloadRow[];
  analytics: {
    daily_coverage: {
      date: string;
      label: string;
      dokter_filled: number;
      dokter_required: number;
      perawat_filled: number;
      perawat_required: number;
      unfilled: number;
    }[];
    unit_coverage: {
      unit: string;
      required: number;
      filled: number;
      unfilled: number;
      primary_match: number;
      secondary_match: number;
    }[];
  };
  steps: {
    Dokter: ColoringStep[];
    Perawat: ColoringStep[];
  };
}

export interface ComparisonRow {
  label: string;
  algorithm: AlgorithmId;
  color_strategy: ColorStrategyId;
  filled_slots: number;
  unfilled_slots: number;
  fill_rate_pct: number;
  hard_errors: number;
  is_valid: boolean;
  colors_used_dokter: number;
  colors_used_perawat: number;
  primary_unit_match_pct: number;
  dokter_std: number;
  perawat_std: number;
  execution_time_ms: number;
}

export interface ScheduleParams {
  algorithm: AlgorithmId;
  color_strategy: ColorStrategyId;
  include_rest_edges: boolean;
  max_shifts_per_week?: number | null;
  max_consecutive_days?: number | null;
  min_rest_hours?: number | null;
}

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore json parse failure
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function fetchDatasetSummary(): Promise<DatasetSummary> {
  return fetchJson<DatasetSummary>("/api/dataset/summary");
}

export function fetchStaff(): Promise<{ count: number; items: StaffItem[] }> {
  return fetchJson("/api/dataset/staff");
}

export function fetchAvailability(onlyUnavailable = false): Promise<{
  count: number;
  items: AvailabilityItem[];
}> {
  const query = onlyUnavailable ? "?only_unavailable=true" : "";
  return fetchJson(`/api/dataset/availability${query}`);
}

export function fetchRequirements(): Promise<{
  count: number;
  items: RequirementItem[];
}> {
  return fetchJson("/api/dataset/requirements");
}

export function generateScheduleApi(
  params: ScheduleParams
): Promise<ScheduleResponse> {
  return fetchJson<ScheduleResponse>("/api/schedule/generate", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function fetchComparisons(params: {
  include_rest_edges: boolean;
  max_shifts_per_week?: number | null;
  max_consecutive_days?: number | null;
  min_rest_hours?: number | null;
}): Promise<{ comparisons: ComparisonRow[] }> {
  const qs = new URLSearchParams();
  qs.set("include_rest_edges", String(params.include_rest_edges));
  if (params.max_shifts_per_week != null) {
    qs.set("max_shifts_per_week", String(params.max_shifts_per_week));
  }
  if (params.max_consecutive_days != null) {
    qs.set("max_consecutive_days", String(params.max_consecutive_days));
  }
  if (params.min_rest_hours != null) {
    qs.set("min_rest_hours", String(params.min_rest_hours));
  }
  return fetchJson(`/api/schedule/compare?${qs.toString()}`);
}

export function buildExportUrl(params: ScheduleParams): string {
  const qs = new URLSearchParams();
  qs.set("algorithm", params.algorithm);
  qs.set("color_strategy", params.color_strategy);
  qs.set("include_rest_edges", String(params.include_rest_edges));
  if (params.max_shifts_per_week != null) {
    qs.set("max_shifts_per_week", String(params.max_shifts_per_week));
  }
  if (params.max_consecutive_days != null) {
    qs.set("max_consecutive_days", String(params.max_consecutive_days));
  }
  if (params.min_rest_hours != null) {
    qs.set("min_rest_hours", String(params.min_rest_hours));
  }
  return `${API_BASE_URL}/api/schedule/export?${qs.toString()}`;
}
