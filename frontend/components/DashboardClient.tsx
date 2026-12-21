"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  Download,
  Hospital,
  LayoutDashboard,
  Menu,
  Network,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import {
  AlgorithmId,
  buildExportUrl,
  ColorStrategyId,
  ComparisonRow,
  DatasetSummary,
  fetchComparisons,
  fetchDatasetSummary,
  generateScheduleApi,
  ScheduleParams,
  ScheduleResponse,
} from "@/lib/api";
import { ALGORITHM_LABELS, STRATEGY_LABELS } from "@/lib/colors";
import OverviewTab from "./OverviewTab";
import GraphTab from "./GraphTab";
import ScheduleTab from "./ScheduleTab";
import WorkloadTab from "./WorkloadTab";
import ValidationTab from "./ValidationTab";
import CompareTab from "./CompareTab";
import DatasetDocsTab from "./DatasetDocsTab";

type TabId =
  | "overview"
  | "graph"
  | "schedule"
  | "workload"
  | "validation"
  | "compare"
  | "docs";

const NAV_ITEMS: { id: TabId; label: string; icon: React.ElementType; badge?: string }[] = [
  { id: "overview", label: "Ringkasan", icon: LayoutDashboard },
  { id: "graph", label: "Visualisasi Graf", icon: Network, badge: "Live" },
  { id: "schedule", label: "Jadwal Shift", icon: CalendarDays },
  { id: "workload", label: "Beban Kerja Staf", icon: Users },
  { id: "validation", label: "Validasi Aturan", icon: ShieldCheck },
  { id: "compare", label: "Perbandingan", icon: BarChart3 },
  { id: "docs", label: "Dataset & Teori", icon: BookOpen },
];

export default function DashboardClient() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showWhatIf, setShowWhatIf] = useState(false);

  const [algorithm, setAlgorithm] = useState<AlgorithmId>("welsh_powell");
  const [colorStrategy, setColorStrategy] = useState<ColorStrategyId>("balanced");
  const [includeRestEdges, setIncludeRestEdges] = useState<boolean>(true);
  const [maxShiftsOverride, setMaxShiftsOverride] = useState<number | null>(null);
  const [maxConsecOverride, setMaxConsecOverride] = useState<number | null>(null);
  const [minRestOverride, setMinRestOverride] = useState<number | null>(null);

  const [datasetSummary, setDatasetSummary] = useState<DatasetSummary | null>(null);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [comparisons, setComparisons] = useState<ComparisonRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const params: ScheduleParams = useMemo(
    () => ({
      algorithm,
      color_strategy: colorStrategy,
      include_rest_edges: includeRestEdges,
      max_shifts_per_week: maxShiftsOverride,
      max_consecutive_days: maxConsecOverride,
      min_rest_hours: minRestOverride,
    }),
    [
      algorithm,
      colorStrategy,
      includeRestEdges,
      maxShiftsOverride,
      maxConsecOverride,
      minRestOverride,
    ]
  );

  const loadData = useCallback(
    async (p: ScheduleParams, isInitial = false) => {
      if (isInitial) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const [summaryRes, schedRes, compRes] = await Promise.all([
          datasetSummary ? Promise.resolve(datasetSummary) : fetchDatasetSummary(),
          generateScheduleApi(p),
          fetchComparisons({
            include_rest_edges: p.include_rest_edges,
            max_shifts_per_week: p.max_shifts_per_week,
            max_consecutive_days: p.max_consecutive_days,
            min_rest_hours: p.min_rest_hours,
          }),
        ]);
        setDatasetSummary(summaryRes);
        setSchedule(schedRes);
        setComparisons(compRes.comparisons);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Tidak dapat terhubung ke server FastAPI backend."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [datasetSummary]
  );

  useEffect(() => {
    loadData(params, schedule === null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    algorithm,
    colorStrategy,
    includeRestEdges,
    maxShiftsOverride,
    maxConsecOverride,
    minRestOverride,
  ]);

  const handleResetDefaults = () => {
    setAlgorithm("welsh_powell");
    setColorStrategy("balanced");
    setIncludeRestEdges(true);
    setMaxShiftsOverride(null);
    setMaxConsecOverride(null);
    setMinRestOverride(null);
  };

  const handleApplyAlgorithm = (algo: AlgorithmId, strategy: ColorStrategyId) => {
    setAlgorithm(algo);
    setColorStrategy(strategy);
  };

  const exportUrl = buildExportUrl(params);
  const dates = datasetSummary?.planning_period.dates ?? [];
  const units = datasetSummary?.units ?? ["IGD", "ICU", "Rawat Inap"];

  const hasOverrides =
    maxShiftsOverride !== null || maxConsecOverride !== null || minRestOverride !== null;

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
              <Hospital className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className="font-bold text-sm text-slate-900 tracking-tight">
                HospitalShift
              </div>
              <div className="text-[10px] font-medium text-teal-700">
                Greedy Graph Coloring
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Navigasi
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active
                    ? "bg-teal-50 text-teal-800 border border-teal-100"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${active ? "text-teal-600" : "text-slate-400"}`}
                  />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-teal-600 text-white">
                    {item.badge}
                  </span>
                )}
                {item.id === "validation" && schedule && (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      schedule.summary.is_valid && schedule.summary.unfilled_slots === 0
                        ? "bg-emerald-500"
                        : schedule.summary.is_valid
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Dataset Disclaimer Card */}
        <div className="p-3 border-t border-slate-100 space-y-2.5">
          {schedule && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Activity className="w-3.5 h-3.5 text-emerald-500" />
                Status Mesin
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Posisi</span>
                <span className="font-mono font-semibold text-slate-800">
                  {schedule.summary.filled_slots}/{schedule.summary.total_slots}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Hard Error</span>
                <span className="font-mono font-semibold text-emerald-700">
                  {schedule.summary.hard_error_count}
                </span>
              </div>
            </div>
          )}
          <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-2.5 text-[10px] text-amber-900 leading-relaxed">
            <b>Data Sintetis:</b> Seluruh data dokter, perawat, & jadwal adalah simulasi akademik
            (4–10 Jan 2027).
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                  {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block truncate">
                  Periode 4–10 Jan 2027 · 15 Dokter · 30 Perawat · IGD, ICU, Rawat Inap
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={algorithm}
                onChange={(e) => setAlgorithm(e.target.value as AlgorithmId)}
                className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 hidden md:block"
                title="Algoritma pengurutan simpul"
              >
                {Object.entries(ALGORITHM_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.name}
                  </option>
                ))}
              </select>

              <select
                value={colorStrategy}
                onChange={(e) => setColorStrategy(e.target.value as ColorStrategyId)}
                className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 hidden xl:block"
                title="Strategi pemilihan warna (staf)"
              >
                {Object.entries(STRATEGY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setShowWhatIf((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                  showWhatIf || hasOverrides || !includeRestEdges
                    ? "bg-teal-50 text-teal-800 border-teal-200"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Parameter</span>
                {hasOverrides && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
              </button>

              <a
                href={exportUrl}
                download
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
                title="Unduh jadwal CSV"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </a>

              <button
                onClick={() => loadData(params, false)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60 shadow-sm transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Jalankan</span>
              </button>
            </div>
          </div>

          {/* Expandable Parameter / What-If Bar */}
          {showWhatIf && (
            <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-end gap-4 text-xs">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Algoritma Graf
                </label>
                <select
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value as AlgorithmId)}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800"
                >
                  {Object.entries(ALGORITHM_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Strategi Warna
                </label>
                <select
                  value={colorStrategy}
                  onChange={(e) => setColorStrategy(e.target.value as ColorStrategyId)}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800"
                >
                  {Object.entries(STRATEGY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Maks Shift/Minggu
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxShiftsOverride ?? 5}
                  onChange={(e) => setMaxShiftsOverride(Number(e.target.value))}
                  className="w-20 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Maks Hari Beruntun
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={maxConsecOverride ?? 5}
                  onChange={(e) => setMaxConsecOverride(Number(e.target.value))}
                  className="w-20 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Min Istirahat (jam)
                </label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  value={minRestOverride ?? 11}
                  onChange={(e) => setMinRestOverride(Number(e.target.value))}
                  className="w-20 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
                />
              </div>
              <label className="inline-flex items-center gap-2 pb-1.5 cursor-pointer text-slate-700">
                <input
                  type="checkbox"
                  checked={includeRestEdges}
                  onChange={(e) => setIncludeRestEdges(e.target.checked)}
                  className="accent-teal-600 rounded"
                />
                <span>Sertakan edge jeda istirahat di graf</span>
              </label>
              <button
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium ml-auto"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Default CSV
              </button>
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 rounded-2xl bg-slate-200/70" />
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
                ))}
              </div>
              <div className="h-80 rounded-2xl bg-slate-200/70" />
            </div>
          ) : error ? (
            <div className="max-w-xl mx-auto mt-12 bg-white rounded-2xl border border-rose-200 p-6 shadow-sm text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Activity className="w-6 h-6" />
              </div>
              <h2 className="font-bold text-base text-slate-900">
                Gagal terhubung ke Backend FastAPI
              </h2>
              <p className="text-xs text-slate-600">{error}</p>
              <div className="text-left bg-slate-900 text-slate-100 rounded-xl p-3 font-mono text-[11px] overflow-x-auto">
                <div>cd backend</div>
                <div>pip install -r requirements.txt</div>
                <div>uvicorn main:app --reload --port 8000</div>
              </div>
              <p className="text-[11px] text-slate-500">
                Endpoint target:{" "}
                <code className="font-mono bg-slate-100 px-1 rounded">
                  {process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}
                </code>
              </p>
              <button
                onClick={() => loadData(params, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Coba Lagi
              </button>
            </div>
          ) : schedule && datasetSummary ? (
            <>
              {activeTab === "overview" && (
                <OverviewTab
                  schedule={schedule}
                  comparisons={comparisons}
                  onNavigateTab={(t) => setActiveTab(t as TabId)}
                  onApplyAlgorithm={handleApplyAlgorithm}
                />
              )}
              {activeTab === "graph" && (
                <GraphTab schedule={schedule} dates={dates} units={units} />
              )}
              {activeTab === "schedule" && (
                <ScheduleTab
                  schedule={schedule}
                  dates={dates}
                  units={units}
                  exportUrl={exportUrl}
                />
              )}
              {activeTab === "workload" && <WorkloadTab schedule={schedule} />}
              {activeTab === "validation" && <ValidationTab schedule={schedule} />}
              {activeTab === "compare" && (
                <CompareTab
                  comparisons={comparisons}
                  activeConfig={schedule.config}
                  onApplyAlgorithm={handleApplyAlgorithm}
                />
              )}
              {activeTab === "docs" && <DatasetDocsTab summary={datasetSummary} />}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
