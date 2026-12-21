import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertCircle,
  GitBranch,
  Info,
  Play,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import ConflictGraphNode from '../components/ConflictGraphNode.jsx';
import { formatDateShort, formatTimeRange, getShiftOrder } from '../utils/dateTime.js';
import { UNFILLED_STYLE } from '../utils/colors.js';

const nodeTypes = {
  conflictVertex: ConflictGraphNode,
};

/**
 * Deterministic structured layout that groups concurrent time slots into
 * clean circular/grid clusters so conflict edges are readable & interactive.
 */
function layoutVerticesAndEdges({
  graphData,
  dateFilter,
  unitFilter,
  shiftFilter,
  showRestEdges,
  staffColorMap,
  selectedVertexId,
  selectedStaffFilter,
}) {
  const vertices = graphData.vertices.filter((v) => {
    if (dateFilter !== 'ALL' && v.date !== dateFilter) return false;
    if (unitFilter !== 'ALL' && v.unit !== unitFilter) return false;
    if (shiftFilter !== 'ALL' && v.shift_id !== shiftFilter) return false;
    return true;
  });

  const visibleIds = new Set(vertices.map((v) => v.id));

  // Group vertices by (date, shift_id) time-slot clique
  const groupsMap = new Map();
  for (const v of vertices) {
    const key = `${v.date}|${v.shift_id}`;
    if (!groupsMap.has(key)) groupsMap.set(key, []);
    groupsMap.get(key).push(v);
  }

  const sortedGroupKeys = Array.from(groupsMap.keys()).sort((a, b) => {
    const [dA, sA] = a.split('|');
    const [dB, sB] = b.split('|');
    if (dA !== dB) return dA.localeCompare(dB);
    return getShiftOrder(sA) - getShiftOrder(sB);
  });

  const isDoctor = graphData.profession === 'Dokter';
  const cols = sortedGroupKeys.length <= 3 ? sortedGroupKeys.length || 1 : 3;
  const clusterWidth = isDoctor ? 440 : 540;
  const clusterHeight = isDoctor ? 330 : 410;
  const radius = isDoctor ? 115 : 152;

  const nodes = [];
  sortedGroupKeys.forEach((key, gIdx) => {
    const col = gIdx % cols;
    const row = Math.floor(gIdx / cols);
    const centerX = col * clusterWidth + clusterWidth / 2;
    const centerY = row * clusterHeight + clusterHeight / 2;

    const list = groupsMap.get(key).sort((a, b) => {
      const uDiff = a.unit.localeCompare(b.unit);
      if (uDiff !== 0) return uDiff;
      return a.slot - b.slot;
    });

    list.forEach((v, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(list.length, 1) - Math.PI / 2;
      const x = list.length === 1 ? centerX - 78 : centerX + Math.cos(angle) * radius - 78;
      const y = list.length === 1 ? centerY - 38 : centerY + Math.sin(angle) * radius - 38;

      const isSelected = selectedVertexId === v.id;
      const matchesStaffFilter =
        !selectedStaffFilter ||
        (selectedStaffFilter === '__UNFILLED__'
          ? v.status === 'UNFILLED'
          : v.assignedStaffId === selectedStaffFilter);

      nodes.push({
        id: v.id,
        type: 'conflictVertex',
        position: { x: Math.round(x), y: Math.round(y) },
        data: {
          vertex: v,
          staffColor: v.assignedStaffId ? staffColorMap.get(v.assignedStaffId) : null,
          selected: isSelected,
          dimmed: Boolean(selectedStaffFilter && !matchesStaffFilter),
        },
      });
    });
  });

  const edges = [];

  for (const e of graphData.edges) {
    if (!visibleIds.has(e.source) || !visibleIds.has(e.target)) continue;
    const touchesSelected =
      selectedVertexId && (e.source === selectedVertexId || e.target === selectedVertexId);

    edges.push({
      id: e.id,
      source: e.source,
      target: e.target,
      type: 'straight',
      animated: false,
      style: {
        stroke: touchesSelected ? '#263B35' : '#A9B8AE',
        strokeWidth: touchesSelected ? 2.2 : 1.3,
        opacity: selectedVertexId ? (touchesSelected ? 0.95 : 0.25) : 0.75,
      },
      data: e,
    });
  }

  if (showRestEdges) {
    for (const r of graphData.restEdges) {
      if (!visibleIds.has(r.source) || !visibleIds.has(r.target)) continue;
      const touchesSelected =
        selectedVertexId && (r.source === selectedVertexId || r.target === selectedVertexId);
      edges.push({
        id: r.id,
        source: r.source,
        target: r.target,
        type: 'straight',
        style: {
          stroke: '#D7A66A',
          strokeWidth: touchesSelected ? 2 : 1,
          strokeDasharray: '4 4',
          opacity: selectedVertexId ? (touchesSelected ? 0.9 : 0.12) : 0.45,
        },
        data: r,
      });
    }
  }

  return { nodes, edges, visibleCount: vertices.length };
}

function ConflictGraphInner({
  dataset,
  scheduleResult,
  staffColorMap,
  generating,
  onGenerate,
}) {
  const { meta } = dataset;
  const [graphTab, setGraphTab] = useState('Dokter');
  const [dateFilter, setDateFilter] = useState(meta.dates[0] || 'ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [showRestEdges, setShowRestEdges] = useState(false);
  const [selectedVertexId, setSelectedVertexId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [selectedStaffFilter, setSelectedStaffFilter] = useState(null);

  const activeGraph = scheduleResult
    ? graphTab === 'Dokter'
      ? scheduleResult.doctorGraph
      : scheduleResult.nurseGraph
    : null;

  const { nodes, edges, visibleCount } = useMemo(() => {
    if (!activeGraph) return { nodes: [], edges: [], visibleCount: 0 };
    return layoutVerticesAndEdges({
      graphData: activeGraph,
      dateFilter,
      unitFilter,
      shiftFilter,
      showRestEdges,
      staffColorMap,
      selectedVertexId,
      selectedStaffFilter,
    });
  }, [
    activeGraph,
    dateFilter,
    unitFilter,
    shiftFilter,
    showRestEdges,
    staffColorMap,
    selectedVertexId,
    selectedStaffFilter,
  ]);

  const vertexMap = useMemo(() => {
    if (!activeGraph) return new Map();
    return new Map(activeGraph.vertices.map((v) => [v.id, v]));
  }, [activeGraph]);

  const selectedVertex = selectedVertexId ? vertexMap.get(selectedVertexId) : null;

  const selectedEdge = useMemo(() => {
    if (!selectedEdgeId) return null;
    return edges.find((e) => e.id === selectedEdgeId)?.data || null;
  }, [edges, selectedEdgeId]);

  const selectedNeighbors = useMemo(() => {
    if (!selectedVertex || !activeGraph) return [];
    const list = [];
    for (const e of activeGraph.edges) {
      if (e.source === selectedVertex.id) {
        const nb = vertexMap.get(e.target);
        if (nb) list.push({ vertex: nb, overlapMinutes: e.overlapMinutes });
      } else if (e.target === selectedVertex.id) {
        const nb = vertexMap.get(e.source);
        if (nb) list.push({ vertex: nb, overlapMinutes: e.overlapMinutes });
      }
    }
    return list;
  }, [selectedVertex, activeGraph, vertexMap]);

  const legendStaff = useMemo(() => {
    return dataset.staff
      .filter((s) => s.profession === graphTab)
      .sort((a, b) => a.staff_id.localeCompare(b.staff_id));
  }, [dataset.staff, graphTab]);

  const visibleOverlapEdgeCount = edges.filter((e) => e.data?.type === 'overlap').length;

  const handleTabChange = (nextTab) => {
    setGraphTab(nextTab);
    setSelectedVertexId(null);
    setSelectedEdgeId(null);
    setSelectedStaffFilter(null);
  };

  return (
    <>
      <div className="page-toolbar">
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Interactive Conflict Graph
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Visualisasi graf konflik terpisah untuk Dokter dan Perawat hasil algoritma Welsh-Powell.
          </p>
        </div>

        <div className="segmented" role="tablist" aria-label="Pilih graf profesi">
          <button
            type="button"
            role="tab"
            aria-selected={graphTab === 'Dokter'}
            className={`segmented-btn ${graphTab === 'Dokter' ? 'active' : ''}`}
            onClick={() => handleTabChange('Dokter')}
          >
            <Stethoscope size={14} />
            <span>Doctor Conflict Graph</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={graphTab === 'Perawat'}
            className={`segmented-btn ${graphTab === 'Perawat' ? 'active' : ''}`}
            onClick={() => handleTabChange('Perawat')}
          >
            <UserCheck size={14} />
            <span>Nurse Conflict Graph</span>
          </button>
        </div>
      </div>

      {!scheduleResult ? (
        <div className="card">
          <div className="empty-inline" style={{ padding: '60px 20px' }}>
            <GitBranch size={28} style={{ color: 'var(--color-text-muted)' }} />
            <strong style={{ color: 'var(--color-text-primary)', fontSize: 14 }}>
              Graf Konflik Belum Terbentuk
            </strong>
            <span style={{ maxWidth: 460 }}>
              Jalankan <strong>Generate Schedule</strong> terlebih dahulu agar vertex, edge konflik,
              derajat, dan pewarnaan staf dihitung langsung oleh algoritma Greedy Largest Degree First.
            </span>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 8 }}
              onClick={onGenerate}
              disabled={generating}
            >
              <Play size={14} />
              <span>Generate Schedule</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Filter Controls */}
          <div className="card">
            <div className="card-body-tight">
              <div className="filter-bar" style={{ alignItems: 'flex-end' }}>
                <div className="filter-field">
                  <label className="filter-label" htmlFor="graph-date">Tanggal</label>
                  <select
                    id="graph-date"
                    className="select"
                    value={dateFilter}
                    onChange={(e) => {
                      setDateFilter(e.target.value);
                      setSelectedVertexId(null);
                      setSelectedEdgeId(null);
                    }}
                  >
                    <option value="ALL">Semua Tanggal (7 Hari)</option>
                    {meta.dates.map((d) => (
                      <option key={d} value={d}>
                        {formatDateShort(d)} ({d})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-field">
                  <label className="filter-label" htmlFor="graph-unit">Unit</label>
                  <select
                    id="graph-unit"
                    className="select"
                    value={unitFilter}
                    onChange={(e) => {
                      setUnitFilter(e.target.value);
                      setSelectedVertexId(null);
                      setSelectedEdgeId(null);
                    }}
                  >
                    <option value="ALL">Semua Unit</option>
                    {meta.units.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-field">
                  <label className="filter-label" htmlFor="graph-shift">Shift</label>
                  <select
                    id="graph-shift"
                    className="select"
                    value={shiftFilter}
                    onChange={(e) => {
                      setShiftFilter(e.target.value);
                      setSelectedVertexId(null);
                      setSelectedEdgeId(null);
                    }}
                  >
                    <option value="ALL">Semua Shift</option>
                    <option value="PAGI">Pagi</option>
                    <option value="SORE">Sore</option>
                    <option value="MALAM">Malam</option>
                  </select>
                </div>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    height: 34,
                    padding: '0 10px',
                    border: '1px solid var(--color-border-strong)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 12.5,
                    cursor: 'pointer',
                    background: showRestEdges ? 'var(--color-warning-bg)' : 'var(--color-surface)',
                    color: showRestEdges ? 'var(--color-warning-text)' : 'var(--color-text-primary)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showRestEdges}
                    onChange={(e) => setShowRestEdges(e.target.checked)}
                  />
                  <span>Tampilkan konflik jeda &lt;11j</span>
                </label>

                {selectedStaffFilter && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ height: 34 }}
                    onClick={() => setSelectedStaffFilter(null)}
                  >
                    Reset highlight ({selectedStaffFilter === '__UNFILLED__' ? 'UNFILLED' : selectedStaffFilter})
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* React Flow Workspace + Inspector */}
          <div className="graph-workspace">
            <div className="graph-canvas-card">
              <div className="graph-canvas-toolbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <span>
                    <strong>{visibleCount}</strong> vertex ditampilkan
                  </span>
                  <span>
                    <strong>{visibleOverlapEdgeCount}</strong> edge konflik waktu
                  </span>
                  <span>
                    Total graf {graphTab}: <strong>{activeGraph.stats.totalVertices}V</strong> /{' '}
                    <strong>{activeGraph.stats.totalEdges}E</strong>
                  </span>
                </div>
                <span style={{ fontSize: 11.5 }}>
                  Klik vertex atau edge untuk inspeksi detail
                </span>
              </div>

              <div className="graph-canvas-container">
                {nodes.length === 0 ? (
                  <div className="empty-inline" style={{ height: '100%', justifyContent: 'center' }}>
                    Tidak ada vertex untuk kombinasi filter ini.
                  </div>
                ) : (
                  <ReactFlow
                    key={`${graphTab}-${dateFilter}-${unitFilter}-${shiftFilter}`}
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    fitView
                    fitViewOptions={{ padding: 0.18 }}
                    minZoom={0.2}
                    maxZoom={1.8}
                    onNodeClick={(_, node) => {
                      setSelectedEdgeId(null);
                      setSelectedVertexId((prev) => (prev === node.id ? null : node.id));
                    }}
                    onEdgeClick={(_, edge) => {
                      setSelectedVertexId(null);
                      setSelectedEdgeId((prev) => (prev === edge.id ? null : edge.id));
                    }}
                    onPaneClick={() => {
                      setSelectedVertexId(null);
                      setSelectedEdgeId(null);
                    }}
                  >
                    <Background color="#DCE4DD" gap={20} size={1} />
                    <Controls showInteractive={false} />
                    <MiniMap
                      nodeColor={(n) => {
                        const v = n.data?.vertex;
                        if (!v || v.status === 'UNFILLED') return UNFILLED_STYLE.border;
                        return staffColorMap.get(v.assignedStaffId) || '#789889';
                      }}
                      maskColor="rgba(242, 245, 241, 0.72)"
                    />
                  </ReactFlow>
                )}
              </div>
            </div>

            {/* Side Inspector Panel */}
            <aside className="graph-inspector" aria-label="Panel inspeksi graf">
              <div className="graph-inspector-header">
                <span>
                  {selectedVertex
                    ? 'Detail Vertex'
                    : selectedEdge
                      ? 'Detail Edge Konflik'
                      : 'Inspeksi Graf'}
                </span>
                <span className="badge badge-neutral">{graphTab}</span>
              </div>

              <div className="graph-inspector-body">
                {selectedVertex ? (
                  <>
                    <div>
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: 'var(--color-text-secondary)',
                          marginBottom: 4,
                        }}
                      >
                        {selectedVertex.id}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                        {selectedVertex.unit} · {selectedVertex.shift_name} · Slot {selectedVertex.slot}
                      </div>
                    </div>

                    <div className="inspector-kv">
                      <div className="inspector-row">
                        <span className="inspector-key">Status Warna</span>
                        <span className="inspector-val">
                          <span
                            className={`badge ${
                              selectedVertex.status === 'ASSIGNED'
                                ? 'badge-assigned'
                                : 'badge-unfilled'
                            }`}
                          >
                            {selectedVertex.status}
                          </span>
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Staf (Color)</span>
                        <span className="inspector-val">
                          {selectedVertex.assignedStaffId ? (
                            <span className="staff-chip">
                              <span
                                className="color-swatch"
                                style={{
                                  backgroundColor: staffColorMap.get(selectedVertex.assignedStaffId),
                                }}
                              />
                              <span>
                                {selectedVertex.assignedStaffId} ({selectedVertex.assignedStaffName})
                              </span>
                            </span>
                          ) : (
                            'UNFILLED'
                          )}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Tanggal</span>
                        <span className="inspector-val">
                          {formatDateShort(selectedVertex.date)}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Waktu Shift</span>
                        <span className="inspector-val">
                          {formatTimeRange(
                            selectedVertex.start_time,
                            selectedVertex.end_time,
                            selectedVertex.isOvernight
                          )}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Degree (Tetangga)</span>
                        <span className="inspector-val">{selectedVertex.degree}</span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Urutan Welsh-Powell</span>
                        <span className="inspector-val">#{selectedVertex.orderIndex}</span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Kandidat Feasible</span>
                        <span className="inspector-val">{selectedVertex.candidateCount} staf</span>
                      </div>
                    </div>

                    {selectedVertex.unfilledReason && (
                      <div className="callout danger" style={{ fontSize: 12 }}>
                        <AlertCircle size={14} className="callout-icon" />
                        <span>{selectedVertex.unfilledReason}</span>
                      </div>
                    )}

                    <div>
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: 'var(--color-text-secondary)',
                          marginBottom: 8,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}
                      >
                        Tetangga Konflik ({selectedNeighbors.length})
                      </div>
                      <div className="neighbor-list">
                        {selectedNeighbors.map(({ vertex: nb, overlapMinutes }) => (
                          <div
                            key={nb.id}
                            className="neighbor-item"
                            style={{ cursor: 'pointer' }}
                            onClick={() => setSelectedVertexId(nb.id)}
                          >
                            <div>
                              <div style={{ fontWeight: 500 }}>
                                {nb.unit} · {nb.shift_name} · S{nb.slot}
                              </div>
                              <div style={{ fontSize: 10.5, color: 'var(--color-text-muted)' }}>
                                Overlap {overlapMinutes} menit
                              </div>
                            </div>
                            <span
                              className="mono"
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color:
                                  nb.status === 'UNFILLED'
                                    ? 'var(--color-danger-text)'
                                    : 'var(--color-primary-dark)',
                              }}
                            >
                              {nb.assignedStaffId || 'UNFILLED'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : selectedEdge ? (
                  <>
                    <div className="callout info" style={{ fontSize: 12 }}>
                      <Info size={14} className="callout-icon" />
                      <span>
                        {selectedEdge.type === 'overlap'
                          ? 'Edge konflik waktu: kedua vertex tidak boleh menerima staf (warna) yang sama.'
                          : 'Konflik jeda istirahat: selisih waktu antarshift kurang dari batas minimum 11 jam.'}
                      </span>
                    </div>

                    <div className="inspector-kv">
                      <div className="inspector-row">
                        <span className="inspector-key">Tipe Edge</span>
                        <span className="inspector-val">
                          <span
                            className={`badge ${
                              selectedEdge.type === 'overlap' ? 'badge-unfilled' : 'badge-warning'
                            }`}
                          >
                            {selectedEdge.type === 'overlap' ? 'Time Overlap' : 'Rest Conflict'}
                          </span>
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">
                          {selectedEdge.type === 'overlap' ? 'Durasi Overlap' : 'Jeda Waktu'}
                        </span>
                        <span className="inspector-val">
                          {selectedEdge.type === 'overlap'
                            ? `${selectedEdge.overlapMinutes} menit`
                            : `${selectedEdge.gapHours} jam`}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Vertex Asal</span>
                        <span className="inspector-val mono" style={{ fontSize: 10.5 }}>
                          {selectedEdge.source}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Vertex Tujuan</span>
                        <span className="inspector-val mono" style={{ fontSize: 10.5 }}>
                          {selectedEdge.target}
                        </span>
                      </div>
                    </div>

                    <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                      {selectedEdge.reason}
                    </p>
                  </>
                ) : (
                  <>
                    <p style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                      Klik sembarang <strong>vertex</strong> untuk melihat detail posisi, staf yang
                      ditugaskan, dan daftar tetangga konflik. Klik <strong>edge</strong> untuk
                      melihat alasan konflik waktu.
                    </p>
                    <div className="inspector-kv">
                      <div className="inspector-row">
                        <span className="inspector-key">Total Vertex</span>
                        <span className="inspector-val">{activeGraph.stats.totalVertices}</span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Total Edge Overlap</span>
                        <span className="inspector-val">{activeGraph.stats.totalEdges}</span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Pasangan Jeda &lt;11j</span>
                        <span className="inspector-val">{activeGraph.stats.totalRestPairs}</span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Warna (Staf Terpakai)</span>
                        <span className="inspector-val">
                          {activeGraph.stats.colorsUsed} / {activeGraph.stats.totalCandidates}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Degree Maks / Min</span>
                        <span className="inspector-val">
                          {activeGraph.stats.maxDegree} / {activeGraph.stats.minDegree}
                        </span>
                      </div>
                      <div className="inspector-row">
                        <span className="inspector-key">Kepadatan Graf</span>
                        <span className="inspector-val">{activeGraph.stats.density}</span>
                      </div>
                    </div>

                    <div className="callout info" style={{ fontSize: 11.5 }}>
                      <Info size={14} className="callout-icon" />
                      <span>
                        Garis tegas menghubungkan posisi dengan waktu bertumpang tindih. Garis
                        putus-putus kuning (opsional) menandakan jeda istirahat &lt; 11 jam.
                      </span>
                    </div>
                  </>
                )}
              </div>
            </aside>
          </div>

          {/* Color Legend Card */}
          <div className="card">
            <div className="card-header">
              <div className="card-title-group">
                <h3 className="card-title">Legenda Warna Staf ({graphTab})</h3>
                <p className="card-description">
                  Klik salah satu staf untuk menyorot seluruh posisi (vertex) yang menggunakan warna
                  staf tersebut
                </p>
              </div>
            </div>
            <div className="card-body">
              <div className="legend-grid">
                <button
                  type="button"
                  className={`legend-chip ${
                    selectedStaffFilter === '__UNFILLED__' ? 'active' : ''
                  }`}
                  onClick={() =>
                    setSelectedStaffFilter((prev) =>
                      prev === '__UNFILLED__' ? null : '__UNFILLED__'
                    )
                  }
                >
                  <span
                    className="legend-chip-color"
                    style={{ backgroundColor: UNFILLED_STYLE.border }}
                  />
                  <span className="legend-chip-id">UNFILLED</span>
                  <span className="legend-chip-name">
                    ({activeGraph.stats.unfilledCount})
                  </span>
                </button>

                {legendStaff.map((member) => {
                  const color = staffColorMap.get(member.staff_id);
                  const isActive = selectedStaffFilter === member.staff_id;
                  return (
                    <button
                      type="button"
                      key={member.staff_id}
                      className={`legend-chip ${isActive ? 'active' : ''}`}
                      onClick={() =>
                        setSelectedStaffFilter((prev) =>
                          prev === member.staff_id ? null : member.staff_id
                        )
                      }
                      title={`${member.staff_id} — ${member.staff_name} (${member.primary_unit})`}
                    >
                      <span className="legend-chip-color" style={{ backgroundColor: color }} />
                      <span className="legend-chip-id">{member.staff_id}</span>
                      <span className="legend-chip-name">{member.staff_name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default function ConflictGraph(props) {
  return (
    <ReactFlowProvider>
      <ConflictGraphInner {...props} />
    </ReactFlowProvider>
  );
}
