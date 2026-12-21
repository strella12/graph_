"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Database, FileSpreadsheet } from "lucide-react";
import {
  AvailabilityItem,
  DatasetSummary,
  fetchAvailability,
  fetchRequirements,
  fetchStaff,
  RequirementItem,
  StaffItem,
} from "@/lib/api";
import { UNIT_STYLES } from "@/lib/colors";

interface DatasetDocsTabProps {
  summary: DatasetSummary;
}

export default function DatasetDocsTab({ summary }: DatasetDocsTabProps) {
  const [subTab, setSubTab] = useState<"methodology" | "staff" | "availability" | "requirements">(
    "methodology"
  );
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [availability, setAvailability] = useState<AvailabilityItem[]>([]);
  const [onlyUnavailable, setOnlyUnavailable] = useState(true);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (subTab === "staff" && staff.length === 0) {
        setLoading(true);
        const res = await fetchStaff();
        if (active) setStaff(res.items);
        setLoading(false);
      } else if (subTab === "availability") {
        setLoading(true);
        const res = await fetchAvailability(onlyUnavailable);
        if (active) setAvailability(res.items);
        setLoading(false);
      } else if (subTab === "requirements" && requirements.length === 0) {
        setLoading(true);
        const res = await fetchRequirements();
        if (active) setRequirements(res.items);
        setLoading(false);
      }
    }
    load().catch(() => setLoading(false));
    return () => {
      active = false;
    };
  }, [subTab, onlyUnavailable, staff.length, requirements.length]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "methodology", label: "Metodologi Graf", icon: BookOpen },
          { id: "staff", label: `staff.csv (${summary.csv_files["staff.csv"] ?? 45})`, icon: Database },
          {
            id: "availability",
            label: `availability.csv (${summary.csv_files["availability.csv"] ?? 945})`,
            icon: FileSpreadsheet,
          },
          {
            id: "requirements",
            label: `shift_requirements.csv (${summary.csv_files["shift_requirements.csv"] ?? 126})`,
            icon: FileSpreadsheet,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSubTab(item.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                active
                  ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {subTab === "methodology" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-semibold text-base text-slate-900">
              Pemodelan Conflict Graph G = (V, E)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Aplikasi memodelkan penjadwalan rumah sakit sebagai{" "}
              <b>dua graf konflik terpisah</b> agar domain warna (tenaga medis) tidak tercampur:
              satu graf untuk <b>Dokter</b> (15 warna) dan satu graf untuk <b>Perawat</b> (30 warna).
            </p>
            <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
              <li>
                <b>Simpul (Vertex V):</b> Setiap posisi penugasan tunggal, misalnya{" "}
                <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                  D-IGD-0104-PAGI-S1
                </code>
                . Total: 63 simpul Dokter + 126 simpul Perawat = <b>189 simpul</b>.
              </li>
              <li>
                <b>Sisi (Edge E):</b> Menghubungkan dua simpul yang tidak boleh diisi staf yang sama:
                (1) <i>overlap</i> waktu sama, (2) <i>back-to-back</i> jeda 0 jam, dan (3){" "}
                <i>rest violation</i> jeda 8 jam (&lt; 11 jam minimum).
              </li>
              <li>
                <b>Warna (Color C):</b> Identitas staf (<code className="font-mono">staff_id</code>)
                yang lolos profesi, kualifikasi unit, ketersediaan, batas shift mingguan, dan batas
                hari berturut-turut.
              </li>
            </ul>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-900">
              <b>Catatan Akademik:</b> {summary.disclaimer}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-semibold text-base text-slate-900">
              Verifikasi Kombinatorik Jumlah Edge
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Dengan 7 hari × 3 shift = <b>21 slot waktu</b> (masing-masing berdurasi 8 jam),
              setiap shift berkonflik dengan shift pada slot waktu yang sama, bersebelahan (±8j),
              dan berjarak 2 slot (jeda 8j &lt; 11j):
            </p>
            <div className="rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-[11px] space-y-2 overflow-x-auto">
              <div className="text-teal-300 font-semibold"># Graf Dokter (3 simpul per slot waktu)</div>
              <div>Overlap     : 21 × C(3,2) = 21 × 3   =  63 edges</div>
              <div>Back-to-back: 20 × 3 × 3             = 180 edges</div>
              <div>Rest &lt; 11j  : 19 × 3 × 3             = 171 edges</div>
              <div className="text-emerald-300">Total |E| Dokter                     = 414 edges</div>
              <div className="pt-2 text-teal-300 font-semibold"># Graf Perawat (6 simpul per slot waktu)</div>
              <div>Overlap     : 21 × C(6,2) = 21 × 15  =  315 edges</div>
              <div>Back-to-back: 20 × 6 × 6             =  720 edges</div>
              <div>Rest &lt; 11j  : 19 × 6 × 6             =  684 edges</div>
              <div className="text-emerald-300">Total |E| Perawat                    = 1,719 edges</div>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Seluruh algoritma (<b>Welsh-Powell</b>, <b>DSATUR</b>, <b>MRV Greedy</b>) ditulis
              secara manual di{" "}
              <code className="font-mono bg-slate-100 px-1 rounded">
                backend/algorithms/greedy_coloring.py
              </code>{" "}
              tanpa OR-Tools maupun library optimasi eksternal.
            </p>
          </div>
        </div>
      )}

      {subTab === "staff" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Memuat staff.csv...</div>
          ) : (
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">ID</th>
                    <th className="py-2.5 px-3 font-semibold">Nama</th>
                    <th className="py-2.5 px-3 font-semibold">Profesi</th>
                    <th className="py-2.5 px-3 font-semibold">Unit Utama & Sekunder</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Max/Minggu</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Max Consec</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Min Rest</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Cuti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((s) => (
                    <tr key={s.staff_id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-semibold text-slate-900">{s.staff_id}</td>
                      <td className="py-2 px-3 text-slate-800">{s.staff_name}</td>
                      <td className="py-2 px-3 text-slate-600">{s.profession}</td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          {s.qualified_units.map((u) => {
                            const isPrimary = u === s.primary_unit;
                            const uStyle = UNIT_STYLES[u] ?? UNIT_STYLES["IGD"];
                            return (
                              <span
                                key={u}
                                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                                  isPrimary ? uStyle.badge + " font-semibold" : "bg-white border-slate-200 text-slate-500"
                                }`}
                              >
                                {u}{isPrimary ? " ★" : ""}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center font-mono">{s.max_shifts_per_week}</td>
                      <td className="py-2 px-3 text-center font-mono">{s.max_consecutive_days}</td>
                      <td className="py-2 px-3 text-center font-mono">{s.min_rest_hours}j</td>
                      <td className="py-2 px-3 text-center font-mono text-slate-600">{s.unavailable_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === "availability" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-600">
              Total data: <b>{availability.length}</b> baris ditampilkan
            </span>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyUnavailable}
                onChange={(e) => setOnlyUnavailable(e.target.checked)}
                className="accent-teal-600 rounded"
              />
              Hanya tampilkan yang tidak tersedia (cuti)
            </label>
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Memuat availability.csv...</div>
          ) : (
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Staf</th>
                    <th className="py-2.5 px-3 font-semibold">Profesi</th>
                    <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                    <th className="py-2.5 px-3 font-semibold">Shift</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {availability.slice(0, 300).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                        {row.staff_id} <span className="font-sans font-normal text-slate-500">{row.staff_name}</span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">{row.profession}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{row.date}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{row.shift_id}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            row.is_available
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {row.is_available ? "Tersedia" : "Tidak Tersedia"}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-500">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === "requirements" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Memuat shift_requirements.csv...</div>
          ) : (
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Requirement ID</th>
                    <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                    <th className="py-2.5 px-3 font-semibold">Unit</th>
                    <th className="py-2.5 px-3 font-semibold">Shift</th>
                    <th className="py-2.5 px-3 font-semibold">Jam</th>
                    <th className="py-2.5 px-3 font-semibold">Profesi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Dibutuhkan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requirements.map((r) => (
                    <tr key={r.requirement_id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-700">{r.requirement_id}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{r.date}</td>
                      <td className="py-2 px-3 text-slate-800">{r.unit}</td>
                      <td className="py-2 px-3 text-slate-700">{r.shift_name}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">
                        {r.start_time}–{r.end_time}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{r.profession}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        {r.required_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
