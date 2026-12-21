import { AlgorithmId, ColorStrategyId } from "./api";

// Distinct, accessible color palette representing graph coloring assignments (staff_id -> color)
export const STAFF_COLOR_PALETTE = [
  "#0d9488", // teal-600
  "#2563eb", // blue-600
  "#7c3aed", // violet-600
  "#db2777", // pink-600
  "#ea580c", // orange-600
  "#059669", // emerald-600
  "#4f46e5", // indigo-600
  "#0284c7", // sky-600
  "#c026d3", // fuchsia-600
  "#d97706", // amber-600
  "#0891b2", // cyan-600
  "#65a30d", // lime-600
  "#e11d48", // rose-600
  "#9333ea", // purple-600
  "#16a34a", // green-600
  "#0f766e", // teal-700
  "#1d4ed8", // blue-700
  "#6d28d9", // violet-700
  "#be185d", // pink-700
  "#c2410c", // orange-700
  "#047857", // emerald-700
  "#4338ca", // indigo-700
  "#0369a1", // sky-700
  "#a21caf", // fuchsia-700
  "#b45309", // amber-700
  "#0e7490", // cyan-700
  "#4d7c0f", // lime-700
  "#be123c", // rose-700
  "#7e22ce", // purple-700
  "#15803d", // green-700
];

export function getStaffColor(staffId: string | null): string {
  if (!staffId) return "#94a3b8";
  const numeric = parseInt(staffId.replace(/\D/g, ""), 10);
  if (Number.isNaN(numeric)) return "#64748b";
  return STAFF_COLOR_PALETTE[(numeric - 1) % STAFF_COLOR_PALETTE.length];
}

export const UNIT_STYLES: Record<
  string,
  { badge: string; border: string; dot: string; label: string }
> = {
  IGD: {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    border: "border-rose-300",
    dot: "bg-rose-500",
    label: "IGD",
  },
  ICU: {
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    border: "border-indigo-300",
    dot: "bg-indigo-500",
    label: "ICU",
  },
  "Rawat Inap": {
    badge: "bg-teal-50 text-teal-700 border-teal-200",
    border: "border-teal-300",
    dot: "bg-teal-500",
    label: "Rawat Inap",
  },
};

export const SHIFT_STYLES: Record<
  string,
  { badge: string; time: string; short: string }
> = {
  PAGI: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    time: "07:00–15:00",
    short: "Pagi",
  },
  SORE: {
    badge: "bg-sky-50 text-sky-800 border-sky-200",
    time: "15:00–23:00",
    short: "Sore",
  },
  MALAM: {
    badge: "bg-slate-800 text-slate-100 border-slate-700",
    time: "23:00–07:00",
    short: "Malam",
  },
};

export const EDGE_TYPE_META: Record<
  string,
  { label: string; color: string; dash?: string; description: string }
> = {
  overlap: {
    label: "Overlap (Waktu Sama)",
    color: "#e11d48",
    description: "Dua shift berlangsung di jam yang sama persis.",
  },
  back_to_back: {
    label: "Back-to-Back (0j jeda)",
    color: "#d97706",
    description: "Shift berakhir tepat saat shift berikutnya dimulai.",
  },
  rest_violation: {
    label: "Jeda < 11 jam (8j)",
    color: "#7c3aed",
    dash: "5 4",
    description: "Jeda antarshift 8 jam, kurang dari minimum 11 jam.",
  },
};

export const ALGORITHM_LABELS: Record<AlgorithmId, { name: string; desc: string }> = {
  welsh_powell: {
    name: "Welsh-Powell (LDF)",
    desc: "Mengurutkan simpul berdasarkan degree tertinggi terlebih dahulu.",
  },
  dsatur: {
    name: "DSATUR",
    desc: "Dinamis: memilih simpul dengan variasi warna tetangga terbanyak.",
  },
  mrv_greedy: {
    name: "MRV Greedy",
    desc: "Dinamis: memilih simpul dengan kandidat feasible paling sedikit.",
  },
};

export const STRATEGY_LABELS: Record<ColorStrategyId, { name: string; desc: string }> = {
  balanced: {
    name: "Balanced Load",
    desc: "Utamakan staf dengan beban shift paling sedikit.",
  },
  primary_first: {
    name: "Primary Unit First",
    desc: "Utamakan staf yang unit utamanya cocok.",
  },
  lexicographic: {
    name: "Lexicographic",
    desc: "Greedy klasik: pilih ID staf terkecil yang feasible.",
  },
};

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];
  const dt = new Date(`${isoDate}T00:00:00`);
  const dayName = dayNames[dt.getDay()] ?? "";
  const monthName = monthNames[parseInt(parts[1], 10) - 1] ?? parts[1];
  return `${dayName}, ${parseInt(parts[2], 10)} ${monthName}`;
}
