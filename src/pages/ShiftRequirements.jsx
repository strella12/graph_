import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDateShort, formatTimeRange } from '../utils/dateTime.js';

const PAGE_SIZE = 21;

export default function ShiftRequirements({ dataset }) {
  const { requirements, meta } = dataset;

  const [dateFilter, setDateFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [professionFilter, setProfessionFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return requirements.filter((r) => {
      if (dateFilter !== 'ALL' && r.date !== dateFilter) return false;
      if (unitFilter !== 'ALL' && r.unit !== unitFilter) return false;
      if (shiftFilter !== 'ALL' && r.shift_id !== shiftFilter) return false;
      if (professionFilter !== 'ALL' && r.profession !== professionFilter) return false;
      return true;
    });
  }, [requirements, dateFilter, unitFilter, shiftFilter, professionFilter]);

  const totalRequired = filtered.reduce((sum, r) => sum + r.required_count, 0);
  const doctorRequired = filtered
    .filter((r) => r.profession === 'Dokter')
    .reduce((sum, r) => sum + r.required_count, 0);
  const nurseRequired = filtered
    .filter((r) => r.profession === 'Perawat')
    .reduce((sum, r) => sum + r.required_count, 0);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const hasFilters =
    dateFilter !== 'ALL' ||
    unitFilter !== 'ALL' ||
    shiftFilter !== 'ALL' ||
    professionFilter !== 'ALL';

  return (
    <>
      <div className="page-toolbar">
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Kebutuhan Shift (Shift Requirements)
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Rincian kebutuhan tenaga medis dari <span className="mono">shift_requirements.csv</span>.
            Setiap unit pada kolom <em>Required Count</em> diekspansi menjadi satu vertex graf.
          </p>
        </div>
      </div>

      {/* Dynamic Summary KPIs */}
      <section className="kpi-grid-3">
        <div className="kpi-card">
          <span className="kpi-label">Total Posisi (Filter Aktif)</span>
          <div className="kpi-value">{totalRequired}</div>
          <span className="kpi-foot">{filtered.length} baris kebutuhan</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Kebutuhan Dokter</span>
          <div className="kpi-value">{doctorRequired}</div>
          <span className="kpi-foot">1 dokter per unit per shift</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Kebutuhan Perawat</span>
          <div className="kpi-value">{nurseRequired}</div>
          <span className="kpi-foot">2 perawat per unit per shift</span>
        </div>
      </section>

      {/* Filters */}
      <div className="card">
        <div className="card-body-tight">
          <div className="filter-bar">
            <div className="filter-field">
              <label className="filter-label" htmlFor="req-date">Tanggal</label>
              <select
                id="req-date"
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
              <label className="filter-label" htmlFor="req-unit">Unit</label>
              <select
                id="req-unit"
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
              <label className="filter-label" htmlFor="req-shift">Shift</label>
              <select
                id="req-shift"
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
              <label className="filter-label" htmlFor="req-prof">Profesi</label>
              <select
                id="req-prof"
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

            {hasFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ height: 34 }}
                onClick={() => {
                  setDateFilter('ALL');
                  setUnitFilter('ALL');
                  setShiftFilter('ALL');
                  setProfessionFilter('ALL');
                  setPage(1);
                }}
              >
                <X size={14} />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Requirements Table */}
      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Requirement ID</th>
                <th>Tanggal</th>
                <th>Unit</th>
                <th>Shift</th>
                <th>Rentang Waktu</th>
                <th>Profesi</th>
                <th>Required Count</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-inline">
                      Tidak ada kebutuhan shift yang sesuai dengan filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((row) => {
                  const isOvernight = row.shift_id === 'MALAM';
                  const shiftClass =
                    row.shift_id === 'PAGI'
                      ? 'badge-pagi'
                      : row.shift_id === 'SORE'
                        ? 'badge-sore'
                        : 'badge-malam';

                  return (
                    <tr key={row.requirement_id}>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {row.requirement_id}
                      </td>
                      <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                        {formatDateShort(row.date)}
                      </td>
                      <td>{row.unit}</td>
                      <td>
                        <span className={`badge ${shiftClass}`}>{row.shift_name}</span>
                      </td>
                      <td className="tabular-nums">
                        {formatTimeRange(row.start_time, row.end_time, isOvernight)}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            row.profession === 'Dokter' ? 'badge-primary' : 'badge-neutral'
                          }`}
                        >
                          {row.profession}
                        </span>
                      </td>
                      <td className="tabular-nums" style={{ fontWeight: 600 }}>
                        {row.required_count} posisi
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
      </div>
    </>
  );
}
