import React, { useMemo, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { formatDateShort } from '../utils/dateTime.js';

export default function StaffManagement({
  dataset,
  scheduleResult,
  staffColorMap,
}) {
  const { staff, qualificationMap, availabilityMap, meta } = dataset;

  const [search, setSearch] = useState('');
  const [professionFilter, setProfessionFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [selectedStaffId, setSelectedStaffId] = useState(null);

  const assignmentCounts = useMemo(() => {
    const map = new Map();
    if (!scheduleResult) return map;
    for (const a of scheduleResult.assignments) {
      if (a.assignedStaffId) {
        map.set(a.assignedStaffId, (map.get(a.assignedStaffId) || 0) + 1);
      }
    }
    return map;
  }, [scheduleResult]);

  const getStaffUnits = (staffId) => {
    const m = qualificationMap.get(staffId);
    if (!m) return [];
    return Array.from(m.entries())
      .map(([unit, isPrimary]) => ({ unit, isPrimary }))
      .sort((a, b) => (a.isPrimary === b.isPrimary ? a.unit.localeCompare(b.unit) : a.isPrimary ? -1 : 1));
  };

  const getStaffAvailabilitySummary = (staffId) => {
    let available = 0;
    let unavailable = 0;
    for (const date of meta.dates) {
      for (const shiftId of ['PAGI', 'SORE', 'MALAM']) {
        const entry = availabilityMap.get(`${staffId}|${date}|${shiftId}`);
        if (entry?.is_available) available += 1;
        else unavailable += 1;
      }
    }
    return { available, unavailable, total: available + unavailable };
  };

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((member) => {
      if (professionFilter !== 'ALL' && member.profession !== professionFilter) return false;
      if (unitFilter !== 'ALL') {
        const quals = qualificationMap.get(member.staff_id);
        if (!quals || !quals.has(unitFilter)) return false;
      }
      if (q) {
        if (
          !member.staff_name.toLowerCase().includes(q) &&
          !member.staff_id.toLowerCase().includes(q) &&
          !member.primary_unit.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [staff, professionFilter, unitFilter, search, qualificationMap]);

  const selectedStaff = useMemo(() => {
    if (!selectedStaffId) return null;
    return dataset.staffMap.get(selectedStaffId) || null;
  }, [selectedStaffId, dataset.staffMap]);

  const selectedAssignments = useMemo(() => {
    if (!selectedStaffId || !scheduleResult) return [];
    return scheduleResult.assignments.filter((a) => a.assignedStaffId === selectedStaffId);
  }, [selectedStaffId, scheduleResult]);

  return (
    <>
      <div className="page-toolbar">
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Manajemen Staf ({meta.totalStaff} Tenaga Medis)
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Data kualifikasi unit, batasan shift, waktu istirahat minimum, dan ketersediaan staf
            dari dataset asli.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-body-tight">
          <div className="filter-bar">
            <div className="filter-field grow">
              <label className="filter-label" htmlFor="staff-search">
                Cari Staf
              </label>
              <div className="input-icon-wrap">
                <Search size={14} className="input-icon" />
                <input
                  id="staff-search"
                  type="text"
                  className="input"
                  placeholder="Cari nama staf, ID (D001 / N010), atau unit..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="staff-prof">Profesi</label>
              <select
                id="staff-prof"
                className="select"
                value={professionFilter}
                onChange={(e) => setProfessionFilter(e.target.value)}
              >
                <option value="ALL">Semua Profesi</option>
                <option value="Dokter">Dokter ({meta.totalDoctors})</option>
                <option value="Perawat">Perawat ({meta.totalNurses})</option>
              </select>
            </div>

            <div className="filter-field">
              <label className="filter-label" htmlFor="staff-unit">Kualifikasi Unit</label>
              <select
                id="staff-unit"
                className="select"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
              >
                <option value="ALL">Semua Unit</option>
                {meta.units.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            {(search || professionFilter !== 'ALL' || unitFilter !== 'ALL') && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ height: 34 }}
                onClick={() => {
                  setSearch('');
                  setProfessionFilter('ALL');
                  setUnitFilter('ALL');
                }}
              >
                <X size={14} />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Staff Directory Table */}
      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Staf</th>
                <th>Profesi</th>
                <th>Kualifikasi Unit</th>
                <th>Maks Shift</th>
                <th>Maks Berturut</th>
                <th>Min Istirahat</th>
                <th>Ketersediaan</th>
                <th>Penugasan</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-inline">
                      Tidak ada staf yang cocok dengan filter pencarian.
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStaff.map((member) => {
                  const units = getStaffUnits(member.staff_id);
                  const avail = getStaffAvailabilitySummary(member.staff_id);
                  const assigned = assignmentCounts.get(member.staff_id) || 0;
                  const swatch = staffColorMap.get(member.staff_id);

                  return (
                    <tr
                      key={member.staff_id}
                      className={`clickable ${
                        selectedStaffId === member.staff_id ? 'selected' : ''
                      }`}
                      onClick={() => setSelectedStaffId(member.staff_id)}
                    >
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="staff-chip">
                          <span
                            className="color-swatch"
                            style={{ backgroundColor: swatch }}
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>{member.staff_name}</div>
                            <div className="mono" style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                              {member.staff_id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            member.profession === 'Dokter' ? 'badge-primary' : 'badge-neutral'
                          }`}
                        >
                          {member.profession}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {units.map((u) => (
                            <span
                              key={u.unit}
                              className={`badge ${u.isPrimary ? 'badge-assigned' : 'badge-neutral'}`}
                              title={u.isPrimary ? 'Unit utama' : 'Unit sekunder'}
                            >
                              {u.unit}
                              {u.isPrimary ? ' (Utama)' : ''}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="tabular-nums">{member.max_shifts_per_week} / mgg</td>
                      <td className="tabular-nums">{member.max_consecutive_days} hari</td>
                      <td className="tabular-nums">{member.min_rest_hours} jam</td>
                      <td className="tabular-nums">
                        <span
                          className={`badge ${
                            avail.unavailable > 0 ? 'badge-warning' : 'badge-assigned'
                          }`}
                        >
                          {avail.available}/{avail.total} tersedia
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {scheduleResult ? (
                          <span style={{ fontWeight: 600 }}>
                            {assigned} / {member.max_shifts_per_week}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </td>
                      <td style={{ width: 32, textAlign: 'right', color: 'var(--color-text-muted)' }}>
                        <ChevronRight size={15} />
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
            Menampilkan {filteredStaff.length} dari {staff.length} staf
          </span>
          <span>Klik baris staf untuk melihat matriks ketersediaan dan jadwal</span>
        </div>
      </div>

      {/* Staff Detail Drawer */}
      {selectedStaff && (
        <div
          className="drawer-backdrop"
          onClick={() => setSelectedStaffId(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${selectedStaff.staff_name}`}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    className="color-swatch"
                    style={{
                      width: 11,
                      height: 11,
                      backgroundColor: staffColorMap.get(selectedStaff.staff_id),
                    }}
                  />
                  <h3 style={{ fontSize: 16, fontWeight: 600 }}>{selectedStaff.staff_name}</h3>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--color-text-secondary)',
                    marginTop: 3,
                  }}
                >
                  <span className="mono">{selectedStaff.staff_id}</span> · {selectedStaff.profession} ·
                  Unit utama {selectedStaff.primary_unit}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: 30, height: 30, padding: 0 }}
                onClick={() => setSelectedStaffId(null)}
                aria-label="Tutup detail staf"
              >
                <X size={16} />
              </button>
            </div>

            <div className="drawer-body">
              {/* Constraints summary */}
              <div>
                <h4
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: 'var(--color-text-secondary)',
                    marginBottom: 10,
                  }}
                >
                  Parameter & Batasan Kerja
                </h4>
                <div className="summary-list">
                  <div className="summary-row">
                    <span className="summary-key">Maksimal Shift per Minggu</span>
                    <span className="summary-val">{selectedStaff.max_shifts_per_week} shift</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Maksimal Hari Berturut-turut</span>
                    <span className="summary-val">{selectedStaff.max_consecutive_days} hari</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Minimum Waktu Istirahat</span>
                    <span className="summary-val">{selectedStaff.min_rest_hours} jam</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Kualifikasi Unit</span>
                    <span className="summary-val">
                      {getStaffUnits(selectedStaff.staff_id)
                        .map((u) => `${u.unit}${u.isPrimary ? ' (Utama)' : ' (Sekunder)'}`)
                        .join(', ')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Availability Matrix */}
              <div>
                <h4
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: 'var(--color-text-secondary)',
                    marginBottom: 10,
                  }}
                >
                  Matriks Ketersediaan (4–10 Jan 2027)
                </h4>
                <div className="table-wrap">
                  <table className="avail-grid">
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>Tanggal</th>
                        <th>Pagi</th>
                        <th>Sore</th>
                        <th>Malam</th>
                      </tr>
                    </thead>
                    <tbody>
                      {meta.dates.map((date) => (
                        <tr key={date}>
                          <td style={{ textAlign: 'left', fontWeight: 500, whiteSpace: 'nowrap' }}>
                            {formatDateShort(date)}
                          </td>
                          {['PAGI', 'SORE', 'MALAM'].map((shiftId) => {
                            const entry = availabilityMap.get(
                              `${selectedStaff.staff_id}|${date}|${shiftId}`
                            );
                            const ok = entry?.is_available;
                            return (
                              <td
                                key={shiftId}
                                className={ok ? 'avail-cell-ok' : 'avail-cell-no'}
                                title={entry?.note || ''}
                              >
                                {ok ? 'Tersedia' : 'Tidak'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Assigned Shifts */}
              <div>
                <h4
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: 'var(--color-text-secondary)',
                    marginBottom: 10,
                  }}
                >
                  Shift Ditugaskan ({selectedAssignments.length})
                </h4>
                {!scheduleResult ? (
                  <p style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                    Jalankan Generate Schedule untuk melihat daftar penugasan staf ini.
                  </p>
                ) : selectedAssignments.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                    Staf ini belum mendapatkan penugasan shift pada hasil penjadwalan saat ini.
                  </p>
                ) : (
                  <div className="neighbor-list">
                    {selectedAssignments.map((a) => (
                      <div className="neighbor-item" key={a.id}>
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {formatDateShort(a.date)} · {a.shift_name}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>
                            {a.unit} · Slot #{a.slot} ({a.start_time}–{a.end_time}
                            {a.isOvernight ? '+1' : ''})
                          </div>
                        </div>
                        <span className="badge badge-assigned">
                          {a.isPrimaryUnit ? 'Utama' : 'Sekunder'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
