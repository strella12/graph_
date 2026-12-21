"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  Handle,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
} from "lucide-react";
import {
  ColoringStep,
  GraphNodeData,
  Profession,
  ScheduleResponse,
} from "@/lib/api";
import {
  EDGE_TYPE_META,
  formatShortDate,
  getStaffColor,
  SHIFT_STYLES,
  UNIT_STYLES,
} from "@/lib/colors";

interface ShiftNodeCustomData extends Record<string, unknown> {
  vertex: GraphNodeData;
  isColored: boolean;
  isActiveStep: boolean;
  isSelected: boolean;
  isNeighborOfSelected: boolean;
  isDimmed: boolean;
  stepNumber: number | null;
}

type ShiftFlowNode = Node<ShiftNodeCustomData, "shiftNode">;

function ShiftVertexNode({ data }: NodeProps<ShiftFlowNode>) {
  const {
    vertex,
    isColored,
    isActiveStep,
    isSelected,
    isNeighborOfSelected,
    isDimmed,
    stepNumber,
  } = data;

  const isUnfilled = vertex.status === "unfilled";
  const staffColor = isColored && !isUnfilled ? getStaffColor(vertex.color_staff_id) : "#cbd5e1";
  const unitStyle = UNIT_STYLES[vertex.unit] ?? UNIT_STYLES["IGD"];
  const shiftStyle = SHIFT_STYLES[vertex.shift_id] ?? SHIFT_STYLES["PAGI"];

  return (
    <div
      className={`relative w-[178px] rounded-xl bg-white border-2 px-3 py-2.5 shadow-sm transition-all duration-150 ${
        isActiveStep
          ? "ring-4 ring-teal-400/50 border-teal-600 scale-[1.03] shadow-lg"
          : isSelected
          ? "ring-4 ring-indigo-400/40 border-indigo-600 shadow-lg"
          : isNeighborOfSelected
          ? "border-rose-400 shadow-md"
          : isColored && isUnfilled
          ? "border-amber-400 border-dashed bg-amber-50/50"
          : "border-slate-200 hover:border-slate-300"
      } ${isDimmed ? "opacity-30" : "opacity-100"}`}
      style={{
        borderLeftWidth: 5,
        borderLeftColor: isColored ? (isUnfilled ? "#f59e0b" : staffColor) : "#e2e8f0",
      }}
    >
      <Handle type="target" position={Position.Left} className="!w-1.5 !h-1.5 !bg-slate-300 !border-0" />
      <Handle type="source" position={Position.Right} className="!w-1.5 !h-1.5 !bg-slate-300 !border-0" />

      <div className="flex items-center justify-between gap-1">
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${unitStyle.badge}`}>
          {vertex.unit === "Rawat Inap" ? "R. Inap" : vertex.unit} · S{vertex.slot_index}
        </span>
        <span className="text-[10px] font-mono text-slate-500 font-semibold">
          deg:{vertex.degree}
        </span>
      </div>

      <div className="mt-1.5 flex items-center justify-between">
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${shiftStyle.badge}`}>
          {shiftStyle.short}
        </span>
        <span className="text-[10px] text-slate-500 tabular-nums">{vertex.date.slice(5)}</span>
      </div>

      <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-1">
        {!isColored ? (
          <span className="text-[11px] font-medium text-slate-400 italic">Belum diwarnai</span>
        ) : isUnfilled ? (
          <span className="text-[11px] font-bold text-amber-700">Unfilled</span>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
              style={{ backgroundColor: staffColor }}
            />
            <span className="text-xs font-bold font-mono text-slate-900 truncate">
              {vertex.color_staff_id}
            </span>
          </div>
        )}
        {stepNumber !== null && (
          <span className="text-[9px] font-mono text-slate-400 shrink-0">#{stepNumber}</span>
        )}
      </div>
    </div>
  );
}

const nodeTypes = {
  shiftNode: ShiftVertexNode,
};

interface GraphTabProps {
  schedule: ScheduleResponse;
  dates: string[];
  units: string[];
}

export default function GraphTab({ schedule, dates, units }: GraphTabProps) {
  const [profession, setProfession] = useState<Profession>("Dokter");
  const [dateScope, setDateScope] = useState<string>("2-days"); // "all" | "2-days" | specific ISO date
  const [unitFilter, setUnitFilter] = useState<string>("ALL");
  const [edgeFilters, setEdgeFilters] = useState<Record<string, boolean>>({
    overlap: true,
    back_to_back: true,
    rest_violation: true,
  });
  const [selectedVertexId, setSelectedVertexId] = useState<string | null>(null);

  // Step-by-step coloring animation state
  const steps = schedule.steps[profession];
  const [currentStep, setCurrentStep] = useState<number>(steps.length);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Reset step slider to full when switching algorithm or profession
  useEffect(() => {
    setIsPlaying(false);
    setCurrentStep(schedule.steps[profession].length);
    setSelectedVertexId(null);
  }, [profession, schedule.config.algorithm, schedule.config.color_strategy, schedule.config.include_rest_edges, schedule.steps]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentStep >= steps.length) {
      setIsPlaying(false);
      return;
    }
    const speedMs = profession === "Dokter" ? 320 : 180;
    const timer = setTimeout(() => {
      setCurrentStep((prev) => {
        const next = Math.min(prev + 1, steps.length);
        const stepObj = steps[next - 1];
        if (stepObj) setSelectedVertexId(stepObj.vertex_id);
        return next;
      });
    }, speedMs);
    return () => clearTimeout(timer);
  }, [isPlaying, currentStep, steps, profession]);

  const graphPayload = schedule.graphs[profession];

  // Map vertex_id -> step metadata
  const stepByVertex = useMemo(() => {
    const map = new Map<string, ColoringStep>();
    for (const s of steps) {
      map.set(s.vertex_id, s);
    }
    return map;
  }, [steps]);

  const coloredVertexSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < currentStep && i < steps.length; i++) {
      set.add(steps[i].vertex_id);
    }
    return set;
  }, [steps, currentStep]);

  const activeStepObj = currentStep > 0 && currentStep <= steps.length ? steps[currentStep - 1] : null;

  // Determine which vertices are visible by filter
  const visibleVertices = useMemo(() => {
    return graphPayload.nodes.filter((v) => {
      if (dateScope === "2-days" && v.day_index > 1) return false;
      if (dateScope !== "all" && dateScope !== "2-days" && v.date !== dateScope) return false;
      if (unitFilter !== "ALL" && v.unit !== unitFilter) return false;
      return true;
    });
  }, [graphPayload.nodes, dateScope, unitFilter]);

  const visibleIdSet = useMemo(
    () => new Set(visibleVertices.map((v) => v.vertex_id)),
    [visibleVertices]
  );

  const selectedVertex = useMemo(
    () => graphPayload.nodes.find((v) => v.vertex_id === selectedVertexId) ?? null,
    [graphPayload.nodes, selectedVertexId]
  );

  const neighborOfSelected = useMemo(() => {
    if (!selectedVertex) return new Set<string>();
    return new Set(selectedVertex.neighbor_ids);
  }, [selectedVertex]);

  // Build React Flow nodes with crisp timeline layout
  const flowNodes: ShiftFlowNode[] = useMemo(() => {
    const unitRank: Record<string, number> = { IGD: 0, ICU: 1, "Rawat Inap": 2 };
    const slotCountPerUnit = profession === "Dokter" ? 1 : 2;

    const minDay = visibleVertices.length
      ? Math.min(...visibleVertices.map((v) => v.day_index))
      : 0;

    return visibleVertices.map((v) => {
      const col = (v.day_index - minDay) * 3 + v.shift_order;
      const row = (unitRank[v.unit] ?? 0) * slotCountPerUnit + (v.slot_index - 1);

      const xGap = dateScope === "all" ? 215 : 235;
      const yGap = profession === "Dokter" ? 132 : 112;
      // Subtle vertical stagger per column so horizontal edges remain visually distinct
      const stagger = (col % 2) * 14;

      const isColored = coloredVertexSet.has(v.vertex_id);
      const isActive = activeStepObj?.vertex_id === v.vertex_id && currentStep < steps.length;
      const isSelected = selectedVertexId === v.vertex_id;
      const isNeighbor = neighborOfSelected.has(v.vertex_id);
      const isDimmed = Boolean(selectedVertexId && !isSelected && !isNeighbor);
      const stepInfo = stepByVertex.get(v.vertex_id);

      return {
        id: v.vertex_id,
        type: "shiftNode",
        position: { x: col * xGap + 40, y: row * yGap + 40 + stagger },
        data: {
          vertex: v,
          isColored,
          isActiveStep: isActive,
          isSelected,
          isNeighborOfSelected: isNeighbor,
          isDimmed,
          stepNumber: stepInfo ? stepInfo.step_number : null,
        },
      };
    });
  }, [
    visibleVertices,
    profession,
    dateScope,
    coloredVertexSet,
    activeStepObj,
    currentStep,
    steps.length,
    selectedVertexId,
    neighborOfSelected,
    stepByVertex,
  ]);

  // Build React Flow edges
  const flowEdges: Edge[] = useMemo(() => {
    const out: Edge[] = [];
    for (const e of graphPayload.edges) {
      if (!visibleIdSet.has(e.source) || !visibleIdSet.has(e.target)) continue;
      if (!edgeFilters[e.edge_type]) continue;

      const isIncidentToSelected =
        Boolean(selectedVertexId) &&
        (e.source === selectedVertexId || e.target === selectedVertexId);

      // To avoid overwhelming visual clutter when showing all 7 days with no node selected,
      // draw non-selected rest edges subtly.
      const meta = EDGE_TYPE_META[e.edge_type] ?? EDGE_TYPE_META.overlap;
      let opacity = 0.35;
      let strokeWidth = 1.4;
      if (selectedVertexId) {
        opacity = isIncidentToSelected ? 0.95 : 0.05;
        strokeWidth = isIncidentToSelected ? 2.6 : 1;
      } else if (dateScope === "all") {
        opacity = e.edge_type === "overlap" ? 0.28 : 0.1;
        strokeWidth = e.edge_type === "overlap" ? 1.4 : 0.9;
      }

      out.push({
        id: `${e.source}-${e.target}`,
        source: e.source,
        target: e.target,
        type: "default",
        animated: isIncidentToSelected && e.edge_type === "overlap",
        style: {
          stroke: meta.color,
          strokeWidth,
          strokeDasharray: meta.dash,
          opacity,
        },
      });
    }
    return out;
  }, [graphPayload.edges, visibleIdSet, edgeFilters, selectedVertexId, dateScope]);

  const toggleEdgeType = (key: string) => {
    setEdgeFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedStepInfo = selectedVertex ? stepByVertex.get(selectedVertex.vertex_id) : null;

  return (
    <div className="space-y-4">
      {/* Graph Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Profession Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            {(["Dokter", "Perawat"] as Profession[]).map((p) => (
              <button
                key={p}
                onClick={() => setProfession(p)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  profession === p
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p} ({schedule.graphs[p].summary.num_vertices} simpul ·{" "}
                {schedule.graphs[p].summary.num_edges} edge)
              </button>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateScope}
              onChange={(e) => {
                setDateScope(e.target.value);
                setSelectedVertexId(null);
              }}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="2-days">2 Hari Pertama (4–5 Jan · Jelas)</option>
              <option value="all">Semua 7 Hari (Lengkap)</option>
              {dates.map((d) => (
                <option key={d} value={d}>
                  {formatShortDate(d)} ({d})
                </option>
              ))}
            </select>

            <select
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setSelectedVertexId(null);
              }}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">Semua Unit</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            {selectedVertexId && (
              <button
                onClick={() => setSelectedVertexId(null)}
                className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Reset Fokus Simpul
              </button>
            )}
          </div>
        </div>

        {/* Edge legend toggles + Step-by-step Playback */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Filter Edge:</span>
            {Object.entries(EDGE_TYPE_META).map(([key, meta]) => {
              const active = edgeFilters[key];
              const count =
                graphPayload.summary.edge_counts_by_type[
                  key as keyof typeof graphPayload.summary.edge_counts_by_type
                ] ?? 0;
              return (
                <button
                  key={key}
                  onClick={() => toggleEdgeType(key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                    active
                      ? "bg-white border-slate-300 text-slate-800 shadow-sm"
                      : "bg-slate-50 border-slate-200 text-slate-400 line-through"
                  }`}
                  title={meta.description}
                >
                  <span
                    className="w-3 h-0.5 rounded"
                    style={{
                      backgroundColor: active ? meta.color : "#cbd5e1",
                    }}
                  />
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Step-by-Step Coloring Controls */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span className="text-[11px] font-semibold text-slate-700">Simulasi:</span>
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentStep(0);
                setSelectedVertexId(null);
              }}
              className="p-1 rounded hover:bg-white text-slate-600"
              title="Mulai dari 0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentStep((prev) => {
                  const next = Math.max(0, prev - 1);
                  if (next > 0) setSelectedVertexId(steps[next - 1].vertex_id);
                  return next;
                });
              }}
              className="p-1 rounded hover:bg-white text-slate-600"
              title="Langkah sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                if (currentStep >= steps.length) {
                  setCurrentStep(0);
                }
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[11px] font-semibold hover:bg-teal-700 transition"
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {isPlaying ? "Jeda" : "Play"}
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentStep((prev) => {
                  const next = Math.min(steps.length, prev + 1);
                  if (next > 0) setSelectedVertexId(steps[next - 1].vertex_id);
                  return next;
                });
              }}
              className="p-1 rounded hover:bg-white text-slate-600"
              title="Langkah berikutnya"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setCurrentStep(steps.length);
              }}
              className="p-1 rounded hover:bg-white text-slate-600"
              title="Tampilkan hasil akhir"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={steps.length}
              value={currentStep}
              onChange={(e) => {
                const val = Number(e.target.value);
                setIsPlaying(false);
                setCurrentStep(val);
                if (val > 0 && steps[val - 1]) {
                  setSelectedVertexId(steps[val - 1].vertex_id);
                }
              }}
              className="w-24 accent-teal-600"
            />
            <span className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums w-12 text-right">
              {currentStep}/{steps.length}
            </span>
          </div>
        </div>
      </div>

      {/* Main Split: React Flow Canvas + Inspector Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <div className="xl:col-span-3 h-[580px] bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm relative">
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
            <span className="px-2.5 py-1 rounded-lg bg-white/95 backdrop-blur border border-slate-200 shadow-sm text-[11px] font-medium text-slate-700">
              Menampilkan <b>{flowNodes.length}</b> simpul · <b>{flowEdges.length}</b> edge konflik
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-white/95 backdrop-blur border border-slate-200 shadow-sm text-[11px] text-slate-500 flex items-center gap-1">
              <Info className="w-3 h-3 text-teal-600" />
              Klik simpul untuk menyorot tetangga & alasan pewarnaan
            </span>
          </div>

          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => setSelectedVertexId(node.id)}
            onPaneClick={() => setSelectedVertexId(null)}
            fitView
            fitViewOptions={{ padding: 0.14 }}
            minZoom={0.2}
            maxZoom={1.6}
          >
            <Background color="#e2e8f0" gap={20} />
            <Controls position="bottom-left" />
            <MiniMap
              position="bottom-right"
              nodeColor={(n) => {
                const d = n.data as ShiftNodeCustomData;
                if (!d.isColored) return "#e2e8f0";
                if (d.vertex.status === "unfilled") return "#f59e0b";
                return getStaffColor(d.vertex.color_staff_id);
              }}
              maskColor="rgba(248, 250, 252, 0.72)"
              className="!border !border-slate-200 !rounded-xl !overflow-hidden"
            />
          </ReactFlow>
        </div>

        {/* Right Inspector Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm h-[580px] overflow-y-auto flex flex-col">
          <h3 className="font-semibold text-sm text-slate-900 pb-3 border-b border-slate-100">
            Inspektor Simpul & Pewarnaan
          </h3>

          {!selectedVertex ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-8 text-slate-500">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                <Info className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-xs font-medium text-slate-700">
                Belum ada simpul dipilih
              </p>
              <p className="text-[11px] mt-1 leading-relaxed">
                Klik salah satu kotak shift di graf untuk melihat degree, daftar edge konflik,
                warna terlarang dari tetangga, serta log keputusan algoritma Greedy.
              </p>
              <div className="mt-5 w-full text-left space-y-2 text-[11px] bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div className="font-semibold text-slate-700">Ringkasan Graf {profession}</div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total simpul (|V|)</span>
                  <span className="font-mono font-semibold">{graphPayload.summary.num_vertices}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total edge (|E|)</span>
                  <span className="font-mono font-semibold">{graphPayload.summary.num_edges}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Min / Max Degree</span>
                  <span className="font-mono font-semibold">
                    {graphPayload.summary.min_degree} / {graphPayload.summary.max_degree}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Komponen Terhubung</span>
                  <span className="font-mono font-semibold">
                    {graphPayload.summary.connected_components}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-3 text-xs">
              <div>
                <div className="font-mono text-[11px] text-slate-500">
                  {selectedVertex.vertex_id}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      (UNIT_STYLES[selectedVertex.unit] ?? UNIT_STYLES["IGD"]).badge
                    }`}
                  >
                    {selectedVertex.unit} · Slot {selectedVertex.slot_index}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      (SHIFT_STYLES[selectedVertex.shift_id] ?? SHIFT_STYLES["PAGI"]).badge
                    }`}
                  >
                    {selectedVertex.shift_name}
                  </span>
                </div>
                <div className="mt-2 text-slate-600">
                  {formatShortDate(selectedVertex.date)} ·{" "}
                  <span className="font-mono">
                    {selectedVertex.start_time}–{selectedVertex.end_time}
                  </span>
                </div>
              </div>

              {/* Assigned Color Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Warna (Staf Ditugaskan)
                </div>
                {selectedVertex.status === "unfilled" ? (
                  <div className="mt-1 text-amber-700 font-bold">
                    Unfilled (tidak ada kandidat feasible)
                  </div>
                ) : (
                  <div className="mt-1.5 flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full ring-2 ring-black/10 shrink-0"
                      style={{ backgroundColor: getStaffColor(selectedVertex.color_staff_id) }}
                    />
                    <div>
                      <div className="font-bold text-slate-900">
                        {selectedVertex.color_staff_id} — {selectedVertex.color_staff_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {selectedVertex.is_primary_unit ? "Unit Utama" : "Unit Sekunder (qualified)"}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Step Decision Log */}
              {selectedStepInfo && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                      <div className="font-mono font-bold text-slate-900">
                        #{selectedStepInfo.step_number}
                      </div>
                      <div className="text-[9px] text-slate-500 uppercase">Urutan</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                      <div className="font-mono font-bold text-slate-900">
                        {selectedStepInfo.degree}
                      </div>
                      <div className="text-[9px] text-slate-500 uppercase">Degree</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-2">
                      <div className="font-mono font-bold text-slate-900">
                        {selectedStepInfo.saturation_degree}
                      </div>
                      <div className="text-[9px] text-slate-500 uppercase">Sat. Deg</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-[11px] text-slate-700 leading-relaxed">
                    <div className="font-semibold text-teal-900 mb-1">
                      Alasan Keputusan Greedy:
                    </div>
                    {selectedStepInfo.reason}
                  </div>

                  {/* Rejection Breakdown */}
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Kandidat Ditolak per Constraint
                    </div>
                    <div className="space-y-1">
                      {Object.entries(selectedStepInfo.rejection_summary).map(([key, val]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-slate-50"
                        >
                          <span className="text-slate-600">{key}</span>
                          <span
                            className={`font-mono font-semibold ${
                              val > 0 ? "text-slate-900" : "text-slate-300"
                            }`}
                          >
                            {val}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Forbidden neighbor colors */}
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Warna Terlarang Tetangga ({selectedStepInfo.forbidden_neighbor_colors.length})
                    </div>
                    {selectedStepInfo.forbidden_neighbor_colors.length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic">
                        Belum ada tetangga yang diwarnai saat langkah ini.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedStepInfo.forbidden_neighbor_colors.map((cid) => (
                          <span
                            key={cid}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: getStaffColor(cid) }}
                            />
                            {cid}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Neighbors Count */}
              <div className="pt-2 border-t border-slate-100">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Tetangga Konflik ({selectedVertex.neighbor_ids.length})
                </div>
                <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                  {selectedVertex.neighbor_ids.map((nid) => (
                    <button
                      key={nid}
                      onClick={() => setSelectedVertexId(nid)}
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-mono text-slate-700 transition"
                    >
                      {nid}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
