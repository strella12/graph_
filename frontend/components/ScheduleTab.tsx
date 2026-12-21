"use client";

import React, { useMemo, useState } from "react";
import { Download, Grid3X3, List, Search } from "lucide-react";
import { AssignmentRow, ScheduleResponse } from "@/lib/api";
import {
  formatShortDate,
  getStaffColor,
  SHIFT_STYLES,
  UNIT_STYLES,
} from "@/lib/colors";

interface ScheduleTabProps {
  schedule: ScheduleResponse;
  dates: string[];
  units: string[];
  exportUrl: string;
}

export default function ScheduleTab({
  schedule,
  dates,
  units,
  exportUrl,
}: ScheduleTabProps) {
  const [viewMode, setViewMode] = useState<"matrix" | "table">("matrix");
  const [profFilter, setProfFilter] = useState<string>("ALL");
  const [unitFilter, setUnitFilter] = useState<string>("ALL");
  const [shiftFilter, setShiftFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schedule.assignments.filter((row) => {
      if (profFilter !== "ALL" && row.profession !== profFilter) return false;
      if (unitFilter !== "ALL" && row.unit !== unitFilter) return false;
      if (shiftFilter !== "ALL" && row.shift_id !== shiftFilter) return false;
      if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
      if (q) {
        const hay = `${row.vertex_id} ${row.staff_id ?? ""} ${row.staff_name} ${row.unit} ${row.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [schedule.assignments, profFilter, unitFilter, shiftFilter, statusFilter, searchQuery]);

  // Group for matrix: unit -> shift -> date -> AssignmentRow[]
  const matrixData = useMemo(() => {
    const map = new Map<string, AssignmentRow[]>();
    for (const row of filteredRows) {
      const key = `${row.unit}|${row.shift_id}|${row.date}`;
      const arr = map.get(key) ?? [];
      arr.push(row);
      map.set(key, arr);
    }
    return map;
  }, [filteredRows]);

  const visibleUnits = unitFilter === "ALL" ? units : [unitFilter];
  const visibleShifts =
    shiftFilter === "ALL" ? ["PAGI", "SORE", "MALAM"] : [shiftFilter];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari staf, ID, simpul..."
              className="text-xs pl-8 pr-3 py-1.5 w-48 rounded-lg bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <select
            value={profFilter}
            onChange={(e) => setProfFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
          >
            <option value="ALL">Semua Profesi</option>
            <option value="Dokter">Dokter</option>
            <option value="Perawat">Perawat</option>
          </select>
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
          >
            <option value="ALL">Semua Unit</option>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
          >
            <option value="ALL">Semua Shift</option>
            <option value="PAGI">Pagi (07–15)</option>
            <option value="SORE">Sore (15–23)</option>
            <option value="MALAM">Malam (23–07)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="assigned">Assigned</option>
            <option value="unfilled">Unfilled</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode("matrix")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                viewMode === "matrix" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              Matriks
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                viewMode === "table" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Tabel
            </button>
          </div>

          <a
            href={exportUrl}
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>
        </div>
      </div>

      {/* Content */}
      {viewMode === "matrix" ? (
        <div className="space-y-4">
          {visibleUnits.map((unit) => {
            const uStyle = UNIT_STYLES[unit] ?? UNIT_STYLES["IGD"];
            return (
              <div
                key={unit}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${uStyle.dot}`} />
                    <h3 className="font-semibold text-sm text-slate-900">Unit {unit}</h3>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Kebutuhan per shift: 1 Dokter + 2 Perawat
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse min-w-[920px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-white text-slate-500">
                        <th className="py-2.5 px-3 text-left font-semibold w-32 sticky left-0 bg-white z-10 border-r border-slate-100">
                          Shift
                        </th>
                        {dates.map((d) => (
                          <th key={d} className="py-2.5 px-2 text-left font-semibold">
                            <div>{formatShortDate(d)}</div>
                            <div className="text-[10px] font-normal text-slate-400">{d}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleShifts.map((shiftId) => {
                        const sStyle = SHIFT_STYLES[shiftId] ?? SHIFT_STYLES["PAGI"];
                        return (
                          <tr key={shiftId} className="align-top">
                            <td className="py-3 px-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${sStyle.badge}`}
                              >
                                {sStyle.short}
                              </span>
                              <div className="text-[10px] font-mono text-slate-400 mt-1">
                                {sStyle.time}
                              </div>
                            </td>
                            {dates.map((d) => {
                              const items = (matrixData.get(`${unit}|${shiftId}|${d}`) ?? []).sort(
                                (a, b) => {
                                  if (a.profession !== b.profession) {
                                    return a.profession === "Dokter" ? -1 : 1;
                                  }
                                  return a.slot_index - b.slot_index;
                                }
                              );
                              return (
                                <td key={d} className="py-2 px-1.5 min-w-[120px]">
                                  <div className="space-y-1">
                                    {items.length === 0 ? (
                                      <span className="text-[10px] text-slate-300">—</span>
                                    ) : (
                                      items.map((item) => (
                                        <div
                                          key={item.vertex_id}
                                          title={`${item.vertex_id} · ${item.staff_name} (${item.is_primary_unit ? "Unit Utama" : "Unit Sekunder"})`}
                                          className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                                            item.status === "unfilled"
                                              ? "bg-amber-50 border-amber-300 border-dashed text-amber-800"
                                              : item.profession === "Dokter"
                                              ? "bg-indigo-50/70 border-indigo-200 text-slate-900"
                                              : "bg-slate-50 border-slate-200 text-slate-800"
                                          }`}
                                        >
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <span
                                              className="w-2 h-2 rounded-full shrink-0"
                                              style={{
                                                backgroundColor:
                                                  item.status === "unfilled"
                                                    ? "#f59e0b"
                                                    : getStaffColor(item.staff_id),
                                              }}
                                            />
                                            <span className="font-mono font-semibold truncate">
                                              {item.staff_id ?? "Unfilled"}
                                            </span>
                                          </div>
                                          {item.status === "assigned" && !item.is_primary_unit && (
                                            <span
                                              className="text-[9px] px-1 rounded bg-white text-slate-500 border border-slate-200 shrink-0"
                                              title="Unit Sekunder"
                                            >
                                              2°
                                            </span>
                                          )}
                                        </div>
                                      ))
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-4 px-1">
            <span>
              Badge <span className="px-1 py-0.5 rounded bg-white border border-slate-200 text-[10px]">2°</span> = Penempatan di unit sekunder (tetap memenuhi kualifikasi).
            </span>
            <span>Kotak berwarna ungu = Dokter · Kotak netral = Perawat · Kotak putus-putus kuning = Unfilled.</span>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Menampilkan <b className="text-slate-900">{filteredRows.length}</b> dari{" "}
              {schedule.assignments.length} posisi
            </span>
          </div>
          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Vertex ID</th>
                  <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-3 font-semibold">Unit</th>
                  <th className="py-2.5 px-3 font-semibold">Shift</th>
                  <th className="py-2.5 px-3 font-semibold">Profesi</th>
                  <th className="py-2.5 px-3 font-semibold">Staf (Warna)</th>
                  <th className="py-2.5 px-3 font-semibold">Kesesuaian</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Degree</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((row) => {
                  const uStyle = UNIT_STYLES[row.unit] ?? UNIT_STYLES["IGD"];
                  const sStyle = SHIFT_STYLES[row.shift_id] ?? SHIFT_STYLES["PAGI"];
                  return (
                    <tr key={row.vertex_id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                        {row.vertex_id}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-slate-700">
                        {formatShortDate(row.date)}
                      </td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${uStyle.badge}`}>
                          {row.unit}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${sStyle.badge}`}>
                          {sStyle.short}
                        </span>{" "}
                        <span className="text-[10px] font-mono text-slate-400">
                          {row.start_time}–{row.end_time}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-700">{row.profession}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {row.status === "unfilled" ? (
                          <span className="text-amber-700 font-semibold">—</span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: getStaffColor(row.staff_id) }}
                            />
                            <span className="font-mono font-semibold text-slate-900">
                              {row.staff_id}
                            </span>
                            <span className="text-slate-500">{row.staff_name}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {row.status === "unfilled" ? (
                          <span className="text-slate-400">—</span>
                        ) : row.is_primary_unit ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Utama
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                            Sekunder ({row.primary_unit})
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                        {row.degree}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            row.status === "assigned"
                              ? "bg-teal-50 text-teal-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {row.status === "assigned" ? "Assigned" : "Unfilled"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
