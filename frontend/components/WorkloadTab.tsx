"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { ScheduleResponse } from "@/lib/api";
import {
  formatShortDate,
  getStaffColor,
  SHIFT_STYLES,
  UNIT_STYLES,
} from "@/lib/colors";

interface WorkloadTabProps {
  schedule: ScheduleResponse;
}

export default function WorkloadTab({ schedule }: WorkloadTabProps) {
  const [profFilter, setProfFilter] = useState<"ALL" | "Dokter" | "Perawat">("Dokter");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schedule.workload.filter((row) => {
      if (profFilter !== "ALL" && row.profession !== profFilter) return false;
      if (q) {
        const hay = `${row.staff_id} ${row.staff_name} ${row.primary_unit}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [schedule.workload, profFilter, search]);

  const chartData = useMemo(
    () =>
      filtered.map((row) => ({
        id: row.staff_id,
        name: row.staff_name,
        Pagi: row.shift_distribution.PAGI,
        Sore: row.shift_distribution.SORE,
        Malam: row.shift_distribution.MALAM,
        total: row.assigned_shifts,
      })),
    [filtered]
  );

  const docStats = schedule.summary.fairness.Dokter;
  const nurStats = schedule.summary.fairness.Perawat;

  return (
    <div className="space-y-5">
      {/* Fairness Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FairnessCard
          title="Keadilan Beban Kerja — Dokter (15 orang)"
          subtitle="63 slot total → rata-rata ideal 4.20 shift/minggu"
          stats={docStats}
          cap={schedule.config.max_shifts_per_week}
          accent="indigo"
        />
        <FairnessCard
          title="Keadilan Beban Kerja — Perawat (30 orang)"
          subtitle="126 slot total → rata-rata ideal 4.20 shift/minggu"
          stats={nurStats}
          cap={schedule.config.max_shifts_per_week}
          accent="teal"
        />
      </div>

      {/* Stacked Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-semibold text-sm text-slate-900">
              Distribusi Shift per Staf (Pagi / Sore / Malam)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Garis putus-putus merah menunjukkan batas maksimal{" "}
              {schedule.config.max_shifts_per_week} shift per minggu
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            {(["Dokter", "Perawat", "ALL"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setProfFilter(p)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  profFilter === p
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p === "ALL" ? "Semua (45)" : p === "Dokter" ? "Dokter (15)" : "Perawat (30)"}
              </button>
            ))}
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -16, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="id"
                tick={{ fontSize: 10, fill: "#64748b" }}
                interval={profFilter === "ALL" ? 1 : 0}
                angle={profFilter !== "Dokter" ? -35 : 0}
                textAnchor={profFilter !== "Dokter" ? "end" : "middle"}
                height={profFilter !== "Dokter" ? 48 : 30}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                domain={[0, Math.max(schedule.config.max_shifts_per_week + 1, 6)]}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine
                y={schedule.config.max_shifts_per_week}
                stroke="#e11d48"
                strokeDasharray="4 4"
                label={{
                  value: `Maks ${schedule.config.max_shifts_per_week}`,
                  fill: "#e11d48",
                  fontSize: 10,
                  position: "insideTopRight",
                }}
              />
              <Bar dataKey="Pagi" stackId="s" fill="#f59e0b" />
              <Bar dataKey="Sore" stackId="s" fill="#0ea5e9" />
              <Bar dataKey="Malam" stackId="s" fill="#334155" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Expandable Staff Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-sm text-slate-900">
            Rincian Penugasan per Tenaga Medis
          </h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau ID staf..."
              className="text-xs pl-8 pr-3 py-1.5 w-52 rounded-lg bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Staf</th>
                <th className="py-2.5 px-3 font-semibold">Profesi</th>
                <th className="py-2.5 px-3 font-semibold">Kualifikasi Unit</th>
                <th className="py-2.5 px-3 font-semibold text-center">Shift</th>
                <th className="py-2.5 px-3 font-semibold">Utilisasi</th>
                <th className="py-2.5 px-3 font-semibold text-center">P / S / M</th>
                <th className="py-2.5 px-3 font-semibold text-center">Unit Utama</th>
                <th className="py-2.5 px-3 font-semibold text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => {
                const isOpen = expandedId === row.staff_id;
                const color = getStaffColor(row.staff_id);
                return (
                  <React.Fragment key={row.staff_id}>
                    <tr
                      onClick={() => setExpandedId(isOpen ? null : row.staff_id)}
                      className="cursor-pointer hover:bg-slate-50 transition"
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full ring-1 ring-black/10 shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <div>
                            <div className="font-semibold text-slate-900">{row.staff_name}</div>
                            <div className="font-mono text-[10px] text-slate-400">
                              {row.staff_id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{row.profession}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {row.qualified_units.map((u) => {
                            const isPrimary = u === row.primary_unit;
                            const uStyle = UNIT_STYLES[u] ?? UNIT_STYLES["IGD"];
                            return (
                              <span
                                key={u}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                  isPrimary
                                    ? uStyle.badge + " font-semibold"
                                    : "bg-white text-slate-500 border-slate-200"
                                }`}
                              >
                                {u}
                                {isPrimary ? " ★" : ""}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 tabular-nums">
                        {row.assigned_shifts} / {row.max_shifts_per_week}
                      </td>
                      <td className="py-2.5 px-3 w-36">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(row.utilization_pct, 100)}%`,
                                backgroundColor: color,
                              }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-slate-500 w-9 text-right tabular-nums">
                            {row.utilization_pct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-700 tabular-nums">
                        {row.shift_distribution.PAGI} / {row.shift_distribution.SORE} /{" "}
                        {row.shift_distribution.MALAM}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-700 tabular-nums">
                        {row.primary_unit_shifts}/{row.assigned_shifts}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 inline" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 inline" />
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={8} className="px-4 py-3">
                          <div className="text-[11px] font-semibold text-slate-600 mb-2">
                            Jadwal Shift {row.staff_name} ({row.unavailable_slots} slot cuti/tidak tersedia):
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {row.assignments.map((a) => {
                              const sStyle = SHIFT_STYLES[a.shift_id] ?? SHIFT_STYLES["PAGI"];
                              return (
                                <div
                                  key={a.vertex_id}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 shadow-sm text-[11px]"
                                >
                                  <div className="font-semibold text-slate-900">
                                    {formatShortDate(a.date)} ·{" "}
                                    <span className={`px-1 py-0.5 rounded text-[9px] border ${sStyle.badge}`}>
                                      {sStyle.short}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    {a.unit} ({a.is_primary_unit ? "Utama" : "Sekunder"}) ·{" "}
                                    <span className="font-mono">{a.start_time}–{a.end_time}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FairnessCard({
  title,
  subtitle,
  stats,
  cap,
  accent,
}: {
  title: string;
  subtitle: string;
  stats: { min: number; max: number; mean: number; std: number };
  cap: number;
  accent: "indigo" | "teal";
}) {
  const accentText = accent === "indigo" ? "text-indigo-700" : "text-teal-700";
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <h3 className={`font-semibold text-sm ${accentText}`}>{title}</h3>
      <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      <div className="grid grid-cols-4 gap-2 mt-4 text-center bg-slate-50 rounded-xl p-3 border border-slate-100">
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">{stats.min}</div>
          <div className="text-[10px] text-slate-500 uppercase">Min</div>
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">
            {stats.max}
            <span className="text-xs font-normal text-slate-400">/{cap}</span>
          </div>
          <div className="text-[10px] text-slate-500 uppercase">Max</div>
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">{stats.mean.toFixed(2)}</div>
          <div className="text-[10px] text-slate-500 uppercase">Rata-rata</div>
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">{stats.std.toFixed(2)}</div>
          <div className="text-[10px] text-slate-500 uppercase">Std Dev</div>
        </div>
      </div>
    </div>
  );
}
