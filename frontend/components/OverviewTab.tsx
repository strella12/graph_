"use client";

import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
  Network,
  Palette,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import { ComparisonRow, ScheduleResponse } from "@/lib/api";
import { ALGORITHM_LABELS, formatShortDate } from "@/lib/colors";

interface OverviewTabProps {
  schedule: ScheduleResponse;
  comparisons: ComparisonRow[];
  onNavigateTab: (tab: string) => void;
  onApplyAlgorithm: (
    algo: ComparisonRow["algorithm"],
    strategy: ComparisonRow["color_strategy"]
  ) => void;
}

export default function OverviewTab({
  schedule,
  comparisons,
  onNavigateTab,
  onApplyAlgorithm,
}: OverviewTabProps) {
  const { summary, analytics, graphs, workload, config } = schedule;

  const dailyChartData = useMemo(
    () =>
      analytics.daily_coverage.map((d) => ({
        ...d,
        dayLabel: formatShortDate(d.date).split(", ")[1] ?? d.label,
      })),
    [analytics.daily_coverage]
  );

  const loadDistribution = useMemo(() => {
    const counts = new Map<number, { shifts: string; Dokter: number; Perawat: number }>();
    const maxCap = Math.max(
      config.max_shifts_per_week,
      ...workload.map((w) => w.assigned_shifts),
      5
    );
    for (let i = 0; i <= maxCap; i++) {
      counts.set(i, { shifts: `${i} shift`, Dokter: 0, Perawat: 0 });
    }
    for (const row of workload) {
      const entry = counts.get(row.assigned_shifts);
      if (entry) {
        entry[row.profession] += 1;
      }
    }
    return Array.from(counts.values());
  }, [workload, config.max_shifts_per_week]);

  const docGraph = graphs.Dokter.summary;
  const nurGraph = graphs.Perawat.summary;

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
          summary.is_valid && summary.unfilled_slots === 0
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
            : summary.is_valid
            ? "bg-amber-50/80 border-amber-200 text-amber-950"
            : "bg-rose-50/80 border-rose-200 text-rose-950"
        }`}
      >
        <div className="flex items-start gap-3.5">
          {summary.is_valid && summary.unfilled_slots === 0 ? (
            <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <h2 className="font-semibold text-sm sm:text-base">
              {summary.is_valid && summary.unfilled_slots === 0
                ? "Seluruh 189 posisi berhasil dijadwalkan tanpa pelanggaran aturan"
                : summary.is_valid
                ? `Jadwal valid (0 pelanggaran keras), tetapi ${summary.unfilled_slots} posisi berstatus Unfilled`
                : `Ditemukan ${summary.hard_error_count} pelanggaran aturan keras`}
            </h2>
            <p className="text-xs sm:text-sm opacity-80 mt-0.5">
              Algoritma aktif:{" "}
              <span className="font-medium">
                {ALGORITHM_LABELS[config.algorithm].name}
              </span>{" "}
              · Strategi warna: <span className="font-medium">{config.color_strategy}</span> ·
              Jeda minimum {config.min_rest_hours} jam · Maks {config.max_shifts_per_week}{" "}
              shift/minggu · Dataset sintetis 4–10 Jan 2027.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onNavigateTab("graph")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 shadow-sm transition"
          >
            <Network className="w-3.5 h-3.5 text-teal-600" />
            Lihat Graf Interaktif
          </button>
          <button
            onClick={() => onNavigateTab("schedule")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition"
          >
            <Layers className="w-3.5 h-3.5" />
            Buka Jadwal
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          icon={<CheckCircle2 className="w-4 h-4 text-teal-600" />}
          label="Posisi Terisi"
          value={`${summary.filled_slots}/${summary.total_slots}`}
          sub={`${summary.fill_rate_pct.toFixed(1)}% cakupan`}
          accent="teal"
        />
        <KpiCard
          icon={<ShieldCheck className="w-4 h-4 text-emerald-600" />}
          label="Pelanggaran Aturan"
          value={String(summary.hard_error_count)}
          sub={summary.is_valid ? "Semua hard rule lolos" : "Perlu diperiksa"}
          accent={summary.is_valid ? "emerald" : "rose"}
        />
        <KpiCard
          icon={<Target className="w-4 h-4 text-indigo-600" />}
          label="Match Unit Utama"
          value={`${summary.primary_unit_match_pct.toFixed(1)}%`}
          sub={`${schedule.validation.primary_unit_match_count} dari ${summary.filled_slots} slot`}
          accent="indigo"
        />
        <KpiCard
          icon={<Palette className="w-4 h-4 text-sky-600" />}
          label="Warna Digunakan"
          value={`${summary.colors_used.total}/45`}
          sub={`${summary.colors_used.Dokter} Dokter · ${summary.colors_used.Perawat} Perawat`}
          accent="sky"
        />
        <KpiCard
          icon={<Clock className="w-4 h-4 text-amber-600" />}
          label="Waktu Eksekusi"
          value={`${schedule.execution_time_ms.toFixed(1)} ms`}
          sub="Pewarnaan 2 graf manual"
          accent="amber"
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Two Conflict Graphs Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GraphMiniCard
          title="Conflict Graph — Dokter"
          subtitle="Kumpulan warna: 15 Dokter (D001–D015)"
          vertices={docGraph.num_vertices}
          edges={docGraph.num_edges}
          avgDeg={docGraph.avg_degree}
          density={docGraph.density}
          edgeTypes={docGraph.edge_counts_by_type}
          badgeClass="bg-indigo-50 text-indigo-700 border-indigo-200"
          onOpen={() => onNavigateTab("graph")}
        />
        <GraphMiniCard
          title="Conflict Graph — Perawat"
          subtitle="Kumpulan warna: 30 Perawat (N001–N030)"
          vertices={nurGraph.num_vertices}
          edges={nurGraph.num_edges}
          avgDeg={nurGraph.avg_degree}
          density={nurGraph.density}
          edgeTypes={nurGraph.edge_counts_by_type}
          badgeClass="bg-teal-50 text-teal-700 border-teal-200"
          onOpen={() => onNavigateTab("graph")}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Daily Coverage */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Cakupan Shift Harian (4–10 Jan 2027)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Jumlah slot Dokter (9/hari) dan Perawat (18/hari) yang terisi setiap hari
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="dokter_filled" name="Dokter Terisi" stackId="a" fill="#4f46e5" radius={[0, 0, 4, 4]} />
                <Bar dataKey="perawat_filled" name="Perawat Terisi" stackId="a" fill="#0d9488" radius={[0, 0, 0, 0]} />
                <Bar dataKey="unfilled" name="Unfilled" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Unit Match Composition */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="font-semibold text-sm text-slate-900">
              Penempatan Unit Utama vs Sekunder
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              63 posisi per unit selama 7 hari
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.unit_coverage} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="unit" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="primary_match" name="Unit Utama" stackId="u" fill="#0f766e" radius={[0, 0, 4, 4]} />
                <Bar dataKey="secondary_match" name="Unit Sekunder" stackId="u" fill="#99f6e4" radius={[0, 0, 0, 0]} />
                <Bar dataKey="unfilled" name="Unfilled" stackId="u" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Workload Distribution & Benchmark Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Distribusi Beban Kerja Staf
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Std dev: Dokter {summary.fairness.Dokter.std} · Perawat{" "}
                {summary.fairness.Perawat.std}
              </p>
            </div>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={loadDistribution} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="shifts" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Dokter" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Perawat" fill="#14b8a6" radius={[4, 4, 0, 0]}>
                  {loadDistribution.map((entry, idx) => (
                    <Cell key={idx} fill="#14b8a6" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Ringkasan Perbandingan Algoritma Greedy
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik salah satu baris untuk menerapkan langsung ke jadwal
              </p>
            </div>
            <button
              onClick={() => onNavigateTab("compare")}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Detail →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wide text-[10px]">
                  <th className="py-2 pr-3 font-semibold">Varian Algoritma</th>
                  <th className="py-2 px-2 font-semibold text-right">Terisi</th>
                  <th className="py-2 px-2 font-semibold text-right">Error</th>
                  <th className="py-2 px-2 font-semibold text-right">Unit Utama</th>
                  <th className="py-2 px-2 font-semibold text-right">Std (D/N)</th>
                  <th className="py-2 pl-2 font-semibold text-right">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparisons.map((row) => {
                  const active =
                    row.algorithm === config.algorithm &&
                    row.color_strategy === config.color_strategy;
                  return (
                    <tr
                      key={row.label}
                      onClick={() => onApplyAlgorithm(row.algorithm, row.color_strategy)}
                      className={`cursor-pointer transition ${
                        active ? "bg-teal-50/80" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-900 flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            active ? "bg-teal-600" : "bg-slate-300"
                          }`}
                        />
                        {row.label}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums font-medium">
                        {row.filled_slots}/189
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums">
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            row.hard_errors === 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {row.hard_errors}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-slate-700">
                        {row.primary_unit_match_pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-slate-600">
                        {row.dokter_std.toFixed(2)} / {row.perawat_std.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums text-slate-500">
                        {row.execution_time_ms.toFixed(1)} ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  accent,
  className = "",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accent: "teal" | "emerald" | "indigo" | "sky" | "amber" | "rose";
  className?: string;
}) {
  const accentBg: Record<string, string> = {
    teal: "bg-teal-50 border-teal-100",
    emerald: "bg-emerald-50 border-emerald-100",
    indigo: "bg-indigo-50 border-indigo-100",
    sky: "bg-sky-50 border-sky-100",
    amber: "bg-amber-50 border-amber-100",
    rose: "bg-rose-50 border-rose-100",
  };
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div className={`p-1.5 rounded-lg border ${accentBg[accent]}`}>{icon}</div>
      </div>
      <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}

function GraphMiniCard({
  title,
  subtitle,
  vertices,
  edges,
  avgDeg,
  density,
  edgeTypes,
  badgeClass,
  onOpen,
}: {
  title: string;
  subtitle: string;
  vertices: number;
  edges: number;
  avgDeg: number;
  density: number;
  edgeTypes: { overlap: number; back_to_back: number; rest_violation: number };
  badgeClass: string;
  onOpen: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeClass}`}
          >
            Graf Terpisah
          </span>
          <h3 className="font-semibold text-base text-slate-900 mt-1.5">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <button
          onClick={onOpen}
          className="text-xs font-semibold text-teal-700 hover:text-teal-800 shrink-0"
        >
          Eksplorasi →
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 rounded-xl p-3 border border-slate-100">
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">{vertices}</div>
          <div className="text-[10px] text-slate-500 uppercase font-medium">Simpul |V|</div>
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">{edges}</div>
          <div className="text-[10px] text-slate-500 uppercase font-medium">Sisi |E|</div>
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">{avgDeg}</div>
          <div className="text-[10px] text-slate-500 uppercase font-medium">Avg Deg</div>
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">
            {(density * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500 uppercase font-medium">Densitas</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-100">
          <span className="w-2 h-0.5 bg-rose-600 rounded" />
          Overlap: <b className="tabular-nums">{edgeTypes.overlap}</b>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-100">
          <span className="w-2 h-0.5 bg-amber-500 rounded" />
          Back-to-back: <b className="tabular-nums">{edgeTypes.back_to_back}</b>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-100">
          <span className="w-2 h-0.5 bg-violet-600 rounded border-dashed" />
          Rest &lt;11j: <b className="tabular-nums">{edgeTypes.rest_violation}</b>
        </span>
      </div>
    </div>
  );
}
