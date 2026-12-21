import React from 'react';
import {
  Activity,
  BarChart3,
  CalendarClock,
  ClipboardList,
  GitBranch,
  LayoutDashboard,
  Users,
  X,
} from 'lucide-react';
import { formatDateShort } from '../utils/dateTime.js';

export const NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview Dashboard',
    shortLabel: 'Ringkasan sistem & metrik penjadwalan',
    icon: LayoutDashboard,
  },
  {
    id: 'schedule',
    label: 'Shift Schedule',
    shortLabel: 'Tabel penjadwalan & ekspor hasil algoritma',
    icon: CalendarClock,
  },
  {
    id: 'graph',
    label: 'Conflict Graph',
    shortLabel: 'Visualisasi graf konflik dokter & perawat',
    icon: GitBranch,
  },
  {
    id: 'staff',
    label: 'Staff Management',
    shortLabel: 'Direktori 45 tenaga medis & ketersediaan',
    icon: Users,
  },
  {
    id: 'requirements',
    label: 'Shift Requirements',
    shortLabel: 'Kebutuhan posisi shift per tanggal & unit',
    icon: ClipboardList,
  },
  {
    id: 'analysis',
    label: 'Algorithm Analysis',
    shortLabel: 'Analisis Graph Coloring & Welsh-Powell',
    icon: BarChart3,
  },
];

export default function Sidebar({
  activePage,
  onSelectPage,
  meta,
  scheduleResult,
  isOpen,
  onClose,
}) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={18} strokeWidth={2.2} />
          </div>
          <div className="brand-text">
            <span className="brand-title">HOSPITAL SHIFT</span>
            <span className="brand-subtitle">Graph Coloring Scheduler</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Tutup navigasi"
          >
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-section-label">Navigasi Utama</div>
        <nav className="sidebar-nav" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => {
                  onSelectPage(item.id);
                  onClose();
                }}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={1.9} className="nav-item-icon" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-meta-row">
            <span className="sidebar-meta-label">Periode</span>
            <span className="sidebar-meta-val">
              {meta?.periodStart && meta?.periodEnd
                ? `${formatDateShort(meta.periodStart).split(', ')[1]} – ${formatDateShort(meta.periodEnd).split(', ')[1]} 2027`
                : '-'}
            </span>
          </div>
          <div className="sidebar-meta-row">
            <span className="sidebar-meta-label">Dataset</span>
            <span className="sidebar-meta-val">
              {meta ? `${meta.totalStaff} Staf · ${meta.totalPositions} Slot` : '-'}
            </span>
          </div>
          <div className="sidebar-meta-row">
            <span className="sidebar-meta-label">Algoritma</span>
            <span className="sidebar-meta-val">Welsh-Powell</span>
          </div>
          <div className="sidebar-meta-row">
            <span className="sidebar-meta-label">Status</span>
            <span className="sidebar-meta-val">
              {scheduleResult
                ? `${scheduleResult.summary.successRate}% Terisi`
                : 'Belum digenerate'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
