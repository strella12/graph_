import React from 'react';
import { Calendar, Menu, Play } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar.jsx';

export default function Topbar({
  activePage,
  meta,
  scheduleResult,
  generating,
  onGenerate,
  onOpenMobileMenu,
}) {
  const current = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  const statusTone = !scheduleResult
    ? 'idle'
    : scheduleResult.summary.totalUnfilled === 0
      ? 'success'
      : 'warning';

  const statusLabel = !scheduleResult
    ? 'Menunggu Generate'
    : scheduleResult.summary.totalUnfilled === 0
      ? 'Semua Posisi Terisi'
      : `${scheduleResult.summary.totalUnfilled} Unfilled`;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
        >
          <Menu size={18} />
        </button>
        <div className="topbar-heading">
          <h1 className="topbar-title">{current.label}</h1>
          <span className="topbar-subtitle">{current.shortLabel}</span>
        </div>
      </div>

      <div className="topbar-right">
        <div className="period-pill" title="Periode jadwal dari dataset">
          <Calendar size={13} />
          <span>
            {meta ? '4–10 Jan 2027' : 'Memuat...'}
          </span>
        </div>

        <div className="period-pill" title="Status penjadwalan saat ini">
          <span className={`status-dot ${statusTone}`} />
          <span>{statusLabel}</span>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onGenerate}
          disabled={generating || !meta}
        >
          {generating ? (
            <span className="spinner spinner-sm" />
          ) : (
            <Play size={13} />
          )}
          <span>{generating ? 'Memproses...' : 'Generate'}</span>
        </button>
      </div>
    </header>
  );
}
