"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { ScheduleResponse } from "@/lib/api";

interface ValidationTabProps {
  schedule: ScheduleResponse;
}

export default function ValidationTab({ schedule }: ValidationTabProps) {
  const { validation } = schedule;

  return (
    <div className="space-y-5">
      {/* Verdict Banner */}
      <div
        className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
          validation.is_valid && validation.is_complete
            ? "bg-emerald-50 border-emerald-200 text-emerald-950"
            : validation.is_valid
            ? "bg-amber-50 border-amber-200 text-amber-950"
            : "bg-rose-50 border-rose-200 text-rose-950"
        }`}
      >
        <div className="flex items-start gap-3.5">
          {validation.is_valid && validation.is_complete ? (
            <ShieldCheck className="w-8 h-8 text-emerald-600 shrink-0" />
          ) : validation.is_valid ? (
            <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
          ) : (
            <ShieldAlert className="w-8 h-8 text-rose-600 shrink-0" />
          )}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider opacity-70">
              Hasil Validasi Independen
            </div>
            <h2 className="text-lg font-bold mt-0.5">
              {validation.is_valid && validation.is_complete
                ? "VALID & LENGKAP — 0 Pelanggaran, 189/189 Terisi"
                : validation.is_valid
                ? `VALID (0 Error Keras) — ${validation.unfilled_count} Slot Unfilled`
                : `TIDAK VALID — ${validation.hard_error_count} Pelanggaran Aturan`}
            </h2>
            <p className="text-xs sm:text-sm opacity-80 mt-1">
              Seluruh aturan diverifikasi ulang oleh modul independen{" "}
              <code className="font-mono text-[11px] bg-white/60 px-1 rounded">
                backend/services/validator.py
              </code>{" "}
              setelah pewarnaan graf selesai.
            </p>
          </div>
        </div>
        <div className="flex gap-3 text-center shrink-0">
          <div className="bg-white/80 rounded-xl px-4 py-2 border border-black/5">
            <div className="text-xl font-bold tabular-nums">{validation.hard_error_count}</div>
            <div className="text-[10px] uppercase font-semibold opacity-70">Hard Error</div>
          </div>
          <div className="bg-white/80 rounded-xl px-4 py-2 border border-black/5">
            <div className="text-xl font-bold tabular-nums">{validation.unfilled_count}</div>
            <div className="text-[10px] uppercase font-semibold opacity-70">Unfilled</div>
          </div>
        </div>
      </div>

      {/* Checks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {validation.checks.map((check) => {
          const isCoverage = check.key === "coverage";
          return (
            <div
              key={check.key}
              className={`rounded-2xl border p-4 bg-white shadow-sm ${
                check.passed
                  ? "border-slate-200"
                  : isCoverage
                  ? "border-amber-300 bg-amber-50/30"
                  : "border-rose-300 bg-rose-50/30"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  {check.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : isCoverage ? (
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h3 className="font-semibold text-xs sm:text-sm text-slate-900">
                      {check.label}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      {check.description}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-medium">Status</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    check.passed
                      ? "bg-emerald-50 text-emerald-700"
                      : isCoverage
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {check.passed ? "LOLOS (0)" : `${check.violations} temuan`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Violations Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-sm text-slate-900">
            Log Temuan & Slot Unfilled ({validation.violations.length})
          </h3>
        </div>
        {validation.violations.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <p className="font-semibold text-sm text-slate-900">
              Tidak ada pelanggaran maupun slot kosong!
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Coba ubah parameter <b>What-If</b> di bagian atas (misalnya turunkan batas maksimal
              shift mingguan menjadi 4) untuk melihat bagaimana sistem secara jujur menandai slot
              sebagai <code className="font-mono">Unfilled</code> tanpa melanggar aturan.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Tingkat</th>
                  <th className="py-2.5 px-3 font-semibold">Aturan</th>
                  <th className="py-2.5 px-3 font-semibold">Staf</th>
                  <th className="py-2.5 px-3 font-semibold">Simpul Terkait</th>
                  <th className="py-2.5 px-3 font-semibold">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validation.violations.map((v, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          v.severity === "error"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {v.severity === "error" ? "Error" : "Unfilled"}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700">{v.rule}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                      {v.staff_id ?? "—"}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10px] text-slate-500">
                      {v.vertices.join(", ")}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{v.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
