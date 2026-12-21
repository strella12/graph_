import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { formatDateShort, formatTimeRange } from '../utils/dateTime.js';
import { exportScheduleToCsv } from '../utils/exportCsv.js';

const PAGE_SIZE = 20;

export default function ShiftSchedule({
  dataset,
  scheduleResult,
  staffColorMap,
  generating,
  onGenerate,
  onRequestReset,
  onNotify,
}) {
  const { meta } = dataset;

  const [dateFilter, setDateFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [professionFilter, setProfessionFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const assignments = scheduleResult?.assignments || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((item) => {
      if (dateFilter !== 'ALL' && item.date !== dateFilter) return false;
      if (unitFilter !== 'ALL' && item.unit !== unitFilter) return false;
      if (professionFilter !== 'ALL' && item.profession !== professionFilter) return false;
      if (shiftFilter !== 'ALL' && item.shift_id !== shiftFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (q) {
        const matchStaff = (item.assignedStaffName || '').toLowerCase().includes(q);
        const matchId = (item.assignedStaffId || '').toLowerCase().includes(q);
        const matchVertex = (item.id || '').toLowerCase().includes(q);
        if (!matchStaff && !matchId && !matchVertex) return false;
      }
      return true;
    });
  }, [assignments, dateFilter, unitFilter, professionFilter, shiftFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const resetFilters = () => {
    setDateFilter('ALL');
    setUnitFilter('ALL');
    setProfessionFilter('ALL');
    setShiftFilter('ALL');
    setStatusFilter('ALL');
    setSearch('');
    setPage(1);
  };

  const hasActiveFilters =
    dateFilter !== 'ALL' ||
    unitFilter !== 'ALL' ||
    professionFilter !== 'ALL' ||
    shiftFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    search.trim() !== '';

  const handleExport = () => {
    if (!scheduleResult || assignments.length === 0) return;
    const rowsToExport = hasActiveFilters ? filtered : assignments;
    const dateStamp = new Date().toISOString().slice(0, 10);
    exportScheduleToCsv(
      rowsToExport,
      `hospital_shift_schedule_${dateStamp}.csv`
    );
    onNotify({
      type: 'success',
      title: 'Export CSV Berhasil',
      message: `${rowsToExport.length} baris jadwal aktual berhasil diunduh.`,
    });
  };

  const assignedInView = filtered.filter((r) => r.status === 'ASSIGNED').length;
  const unfilledInView = filtered.length - assignedInView;

  return (
    <>
      <div className="page-toolbar">
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Tabel Penjadwalan Shift
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            {scheduleResult
              ? `Menampilkan ${filtered.length} dari ${assignments.length} posisi (${assignedInView} ASSIGNED · ${unfilledInView} UNFILLED).`
              : 'Jalankan Generate Schedule untuk membentuk jadwal aktual dari algoritma Welsh-Powell.'}
          </p>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGenerate}
            disabled={generating}
          >
            {generating ? <span className="spinner spinner-sm" /> : <Play size={14} />}
            <span>Generate Schedule</span>
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={onRequestReset}
            disabled={!scheduleResult || generating}
          >
            <RotateCcw size={14} />
            <span>Reset Schedule</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExport}
            disabled={!scheduleResult || filtered.length === 0}
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card">
        <div className="card-body-tight">
          <div className="filter-bar">
            <div className="filter-field grow">
              <label className="filter-label" htmlFor="schedule-search">
                Cari Staf / ID
              </label>
              <div className="input-icon-wrap">
                <Search size={14} className="input-icon" />
                <input
                  id="schedule-search"
                  type="text"
                  className="input"
                  placeholder="Cari nama staf, D001, N005..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="sched-date">Tanggal</label>
              <select
                id="sched-date"
                className="select"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Tanggal</option>
                {meta.dates.map((d) => (
                  <option key={d} value={d}>
                    {formatDateShort(d)} ({d})
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="sched-unit">Unit</label>
              <select
                id="sched-unit"
                className="select"
                value={unitFilter}
                onChange={(e) => {
                  setUnitFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Unit</option>
                {meta.units.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="sched-prof">Profesi</label>
              <select
                id="sched-prof"
                className="select"
                value={professionFilter}
                onChange={(e) => {
                  setProfessionFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Profesi</option>
                <option value="Dokter">Dokter</option>
                <option value="Perawat">Perawat</option>
              </select>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="sched-shift">Shift</label>
              <select
                id="sched-shift"
                className="select"
                value={shiftFilter}
                onChange={(e) => {
                  setShiftFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Shift</option>
                <option value="PAGI">Pagi</option>
                <option value="SORE">Sore</option>
                <option value="MALAM">Malam</option>
              </select>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="sched-status">Status</label>
              <select
                id="sched-status"
                className="select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Status</option>
                <option value="ASSIGNED">ASSIGNED</option>
                <option value="UNFILLED">UNFILLED</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ height: 34 }}
                onClick={resetFilters}
              >
                <X size={14} />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="card">
        {!scheduleResult ? (
          <div className="empty-inline" style={{ padding: '56px 20px' }}>
            <strong style={{ color: 'var(--color-text-primary)', fontSize: 14 }}>
              Belum Ada Hasil Penjadwalan
            </strong>
            <span>
              Klik tombol <strong>Generate Schedule</strong> untuk menjalankan algoritma Greedy
              Largest Degree First pada {meta.totalPositions} posisi shift.
            </span>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 8 }}
              onClick={onGenerate}
              disabled={generating}
            >
              <Play size={14} />
              <span>Generate Schedule</span>
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Shift & Waktu</th>
                    <th>Unit</th>
                    <th>Profesi</th>
                    <th>Slot</th>
                    <th>Degree</th>
                    <th>Staf Ditugaskan</th>
                    <th>Status</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="empty-inline">
                          Tidak ada posisi shift yang cocok dengan filter aktif.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginated.map((row) => {
                      const shiftBadgeClass =
                        row.shift_id === 'PAGI'
                          ? 'badge-pagi'
                          : row.shift_id === 'SORE'
                            ? 'badge-sore'
                            : 'badge-malam';
                      const isUnfilled = row.status === 'UNFILLED';
                      const swatch = row.assignedStaffId
                        ? staffColorMap.get(row.assignedStaffId)
                        : '#CD7777';

                      return (
                        <tr key={row.id} className={isUnfilled ? 'row-unfilled' : ''}>
                          <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 500 }}>{formatDateShort(row.date)}</div>
                            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                              {row.date}
                            </div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className={`badge ${shiftBadgeClass}`}>{row.shift_name}</span>
                              <span
                                className="tabular-nums"
                                style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}
                              >
                                {formatTimeRange(row.start_time, row.end_time, row.isOvernight)}
                              </span>
                            </div>
                          </td>
                          <td>{row.unit}</td>
                          <td>
                            <span
                              className={`badge ${
                                row.profession === 'Dokter' ? 'badge-primary' : 'badge-neutral'
                              }`}
                            >
                              {row.profession}
                            </span>
                          </td>
                          <td className="tabular-nums">#{row.slot}</td>
                          <td className="tabular-nums">{row.degree}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {isUnfilled ? (
                              <span style={{ color: 'var(--color-danger-text)', fontWeight: 500 }}>
                                Belum terpenuhi
                              </span>
                            ) : (
                              <div className="staff-chip">
                                <span
                                  className="color-swatch"
                                  style={{ backgroundColor: swatch }}
                                />
                                <span className="mono" style={{ fontWeight: 600 }}>
                                  {row.assignedStaffId}
                                </span>
                                <span>{row.assignedStaffName}</span>
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                isUnfilled ? 'badge-unfilled' : 'badge-assigned'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                            {isUnfilled
                              ? row.unfilledReason
                              : row.isPrimaryUnit
                                ? 'Unit utama'
                                : 'Unit sekunder'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span className="tabular-nums">
                Menampilkan {filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} dari {filtered.length} baris
              </span>
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft size={14} />
                  <span>Prev</span>
                </button>
                <span className="tabular-nums" style={{ padding: '0 8px' }}>
                  Hal {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
