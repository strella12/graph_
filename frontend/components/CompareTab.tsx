"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Check, Zap } from "lucide-react";
import { ComparisonRow, ScheduleResponse } from "@/lib/api";

interface CompareTabProps {
  comparisons: ComparisonRow[];
  activeConfig: ScheduleResponse["config"];
  onApplyAlgorithm: (
    algo: ComparisonRow["algorithm"],
    strategy: ComparisonRow["color_strategy"]
  ) => void;
}

export default function CompareTab({
  comparisons,
  activeConfig,
  onApplyAlgorithm,
}: CompareTabProps) {
  const chartData = comparisons.map((row) => ({
    name: row.label
      .replace("Welsh-Powell", "WP")
      .replace("Smallest Domain", "MRV")
      .replace("Primary First", "Primary")
      .replace("Lexicographic", "Lex"),
    primaryMatch: row.primary_unit_match_pct,
    fillRate: row.fill_rate_pct,
    dokterStd: row.dokter_std,
    perawatStd: row.perawat_std,
    runtime: row.execution_time_ms,
  }));

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base text-slate-900">
              Benchmark Heuristik Greedy Graph Coloring
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Seluruh kombinasi dijalankan pada graf konflik dan constraint yang sama persis
              (jeda minimum {activeConfig.min_rest_hours} jam, maks{" "}
              {activeConfig.max_shifts_per_week} shift/minggu, graf rest edge:{" "}
              {activeConfig.include_rest_edges ? "Aktif" : "Overlap-only"}).
            </p>
          </div>
          <Zap className="w-5 h-5 text-amber-500 shrink-0" />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-sm text-slate-900 mb-1">
            Fill Rate (%) vs Match Unit Utama (%)
          </h3>
          <p className="text-xs text-slate-500 mb-4">Semakin tinggi semakin baik</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  angle={-22}
                  textAnchor="end"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="fillRate" name="Fill Rate (%)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="primaryMatch" name="Unit Utama (%)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-sm text-slate-900 mb-1">
            Standar Deviasi Beban Kerja (Fairness)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Semakin rendah semakin merata antar staf
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  angle={-22}
                  textAnchor="end"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="dokterStd" name="Std Dokter" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="perawatStd" name="Std Perawat" fill="#14b8a6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Kombinasi Algoritma</th>
                <th className="py-3 px-3 font-semibold text-right">Terisi</th>
                <th className="py-3 px-3 font-semibold text-right">Unfilled</th>
                <th className="py-3 px-3 font-semibold text-right">Hard Error</th>
                <th className="py-3 px-3 font-semibold text-right">Warna (D/N)</th>
                <th className="py-3 px-3 font-semibold text-right">Unit Utama</th>
                <th className="py-3 px-3 font-semibold text-right">Std Dokter</th>
                <th className="py-3 px-3 font-semibold text-right">Std Perawat</th>
                <th className="py-3 px-3 font-semibold text-right">Waktu</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparisons.map((row) => {
                const isActive =
                  row.algorithm === activeConfig.algorithm &&
                  row.color_strategy === activeConfig.color_strategy;
                return (
                  <tr
                    key={row.label}
                    className={isActive ? "bg-teal-50/70" : "hover:bg-slate-50"}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900">{row.label}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {row.filled_slots}/189 ({row.fill_rate_pct.toFixed(1)}%)
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.unfilled_slots > 0
                            ? "text-amber-700 font-bold"
                            : "text-slate-400"
                        }
                      >
                        {row.unfilled_slots}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          row.hard_errors === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {row.hard_errors}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.colors_used_dokter} / {row.colors_used_perawat}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-indigo-700">
                      {row.primary_unit_match_pct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.dokter_std.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.perawat_std.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500">
                      {row.execution_time_ms.toFixed(1)} ms
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[11px] font-semibold">
                          <Check className="w-3 h-3" />
                          Aktif
                        </span>
                      ) : (
                        <button
                          onClick={() => onApplyAlgorithm(row.algorithm, row.color_strategy)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition"
                        >
                          Terapkan
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
