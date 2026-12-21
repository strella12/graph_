import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  Play,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { DonutChart, HorizontalStackedBarChart } from '../components/Charts.jsx';
import { formatDateLong, formatTimestampId } from '../utils/dateTime.js';

export default function OverviewDashboard({
  dataset,
  scheduleResult,
  activityLog,
  generating,
  onGenerate,
  onNavigate,
}) {
  const { meta, requirements, rules } = dataset;

  const unitDistribution = useMemo(() => {
    const map = new Map();
    for (const unit of meta.units) {
      map.set(unit, { Dokter: 0, Perawat: 0 });
    }
    for (const req of requirements) {
      const entry = map.get(req.unit);
      if (entry) {
        entry[req.profession] = (entry[req.profession] || 0) + req.required_count;
      }
    }
    return meta.units.map((unit) => {
      const val = map.get(unit) || { Dokter: 0, Perawat: 0 };
      const total = (val.Dokter || 0) + (val.Perawat || 0);
      return {
        label: unit,
        meta: `${total} posisi (${val.Dokter}D · ${val.Perawat}P)`,
        values: val,
      };
    });
  }, [meta.units, requirements]);

  const shiftDistribution = useMemo(() => {
    const counts = { PAGI: 0, SORE: 0, MALAM: 0 };
    for (const req of requirements) {
      counts[req.shift_id] = (counts[req.shift_id] || 0) + req.required_count;
    }
    return [
      {
        label: 'Pagi (07.00–15.00)',
        meta: `${counts.PAGI} posisi`,
        values: { PAGI: counts.PAGI },
      },
      {
        label: 'Sore (15.00–23.00)',
        meta: `${counts.SORE} posisi`,
        values: { SORE: counts.SORE },
      },
      {
        label: 'Malam (23.00–07.00+1)',
        meta: `${counts.MALAM} posisi`,
        values: { MALAM: counts.MALAM },
      },
    ];
  }, [requirements]);

  const assignedCount = scheduleResult ? scheduleResult.summary.totalAssigned : 0;
  const unfilledCount = scheduleResult ? scheduleResult.summary.totalUnfilled : 0;
  const pendingCount = scheduleResult ? 0 : meta.totalPositions;
  const successRate = scheduleResult ? scheduleResult.summary.successRate : 0;

  const minRestRule = rules.find((r) => r.rule === 'min_rest_hours')?.value || '-';
  const maxShiftRule = rules.find((r) => r.rule === 'max_shifts_per_week')?.value || '-';
  const maxConsecRule = rules.find((r) => r.rule === 'max_consecutive_days')?.value || '-';

  return (
    <>
      {/* Intro Banner */}
      <div className="page-toolbar">
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Ringkasan Penjadwalan Rumah Sakit
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Periode {formatDateLong(meta.periodStart)} – {formatDateLong(meta.periodEnd)} · Graph
            Coloring (Greedy Largest Degree First / Welsh-Powell)
          </p>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('graph')}
          >
            <GitBranch size={15} />
            <span>Lihat Conflict Graph</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGenerate}
            disabled={generating}
          >
            {generating ? <span className="spinner spinner-sm" /> : <Play size={14} />}
            <span>{scheduleResult ? 'Regenerate Schedule' : 'Generate Schedule'}</span>
          </button>
        </div>
      </div>

      {/* State Callout if schedule hasn't been generated yet */}
      {!scheduleResult && (
        <div className="callout info">
          <AlertCircle size={16} className="callout-icon" />
          <div style={{ flex: 1 }}>
            Dataset berhasil dimuat dari <span className="mono">public/data/</span>. Klik{' '}
            <strong>Generate Schedule</strong> untuk menjalankan algoritma{' '}
            <strong>Greedy Largest Degree First (Welsh-Powell)</strong> secara terpisah pada graf
            konflik dokter dan perawat.
          </div>
        </div>
      )}

      {/* Primary KPI Row: Staff & Assignments */}
      <section className="kpi-grid" aria-label="Metrik utama">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Staff</span>
            <span className="kpi-icon-wrap">
              <Users size={15} />
            </span>
          </div>
          <div className="kpi-value">{meta.totalStaff}</div>
          <div className="kpi-foot">
            <span>{meta.totalDoctors} Dokter</span>
            <span>·</span>
            <span>{meta.totalNurses} Perawat</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Doctors</span>
            <span className="kpi-icon-wrap">
              <Stethoscope size={15} />
            </span>
          </div>
          <div className="kpi-value">{meta.totalDoctors}</div>
          <div className="kpi-foot">{meta.totalDoctorPositions} posisi shift dokter</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Nurses</span>
            <span className="kpi-icon-wrap">
              <UserCheck size={15} />
            </span>
          </div>
          <div className="kpi-value">{meta.totalNurses}</div>
          <div className="kpi-foot">{meta.totalNursePositions} posisi shift perawat</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Assignments</span>
            <span className="kpi-icon-wrap">
              <ClipboardList size={15} />
            </span>
          </div>
          <div className="kpi-value">{meta.totalPositions}</div>
          <div className="kpi-foot">
            {meta.dates.length} hari · {meta.units.length} unit · 3 shift
          </div>
        </div>
      </section>

      {/* Secondary KPI Row: Coloring Outcomes */}
      <section className="kpi-grid-3" aria-label="Hasil penjadwalan">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Assigned Positions</span>
            <span className="kpi-icon-wrap success">
              <CheckCircle2 size={15} />
            </span>
          </div>
          <div className="kpi-value">{scheduleResult ? assignedCount : '—'}</div>
          <div className="kpi-foot">
            {scheduleResult
              ? `${scheduleResult.doctorGraph.stats.assignedCount} dokter · ${scheduleResult.nurseGraph.stats.assignedCount} perawat`
              : 'Menunggu eksekusi algoritma'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Unfilled Positions</span>
            <span className={`kpi-icon-wrap ${unfilledCount > 0 ? 'danger' : 'success'}`}>
              <AlertCircle size={15} />
            </span>
          </div>
          <div className="kpi-value">{scheduleResult ? unfilledCount : '—'}</div>
          <div className="kpi-foot">
            {scheduleResult
              ? unfilledCount === 0
                ? 'Seluruh posisi memenuhi constraint'
                : `${scheduleResult.doctorGraph.stats.unfilledCount} dokter · ${scheduleResult.nurseGraph.stats.unfilledCount} perawat`
              : 'Tidak ada pelanggaran dipaksakan'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Scheduling Success Rate</span>
            <span className="kpi-icon-wrap success">
              <ShieldCheck size={15} />
            </span>
          </div>
          <div className="kpi-value">{scheduleResult ? `${successRate}%` : '—'}</div>
          <div className="kpi-progress" aria-hidden="true">
            <div className="kpi-progress-bar" style={{ width: `${successRate}%` }} />
          </div>
          <div className="kpi-foot">
            {scheduleResult?.verification?.isValid
              ? 'Audit constraint: 0 pelanggaran'
              : 'Heuristik Welsh-Powell (bukan jaminan optimal)'}
          </div>
        </div>
      </section>

      {/* Charts Row 1 */}
      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Distribusi Staf Berdasarkan Profesi</h3>
              <p className="card-description">Proporsi dokter dan perawat dalam dataset aktif</p>
            </div>
          </div>
          <div className="card-body">
            <DonutChart
              centerValue={meta.totalStaff}
              centerLabel="Total Staf"
              segments={[
                { label: 'Dokter', value: meta.totalDoctors, color: '#263B35' },
                { label: 'Perawat', value: meta.totalNurses, color: '#789889' },
              ]}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Perbandingan Posisi Terisi & UNFILLED</h3>
              <p className="card-description">
                {scheduleResult
                  ? 'Berdasarkan hasil pewarnaan graf terakhir'
                  : 'Status saat ini sebelum algoritma dijalankan'}
              </p>
            </div>
          </div>
          <div className="card-body">
            <DonutChart
              centerValue={scheduleResult ? `${successRate}%` : meta.totalPositions}
              centerLabel={scheduleResult ? 'Terisi' : 'Total Slot'}
              segments={
                scheduleResult
                  ? [
                      { label: 'ASSIGNED', value: assignedCount, color: '#6D9B7B' },
                      { label: 'UNFILLED', value: unfilledCount, color: '#CD7777' },
                    ]
                  : [{ label: 'Belum Dijadwalkan', value: pendingCount, color: '#C5D1C8' }]
              }
            />
          </div>
        </div>
      </section>

      {/* Charts Row 2 */}
      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Distribusi Kebutuhan Berdasarkan Unit</h3>
              <p className="card-description">Akumulasi posisi dokter dan perawat selama 7 hari</p>
            </div>
          </div>
          <div className="card-body">
            <HorizontalStackedBarChart
              items={unitDistribution}
              series={[
                { key: 'Dokter', label: 'Dokter', color: '#263B35' },
                { key: 'Perawat', label: 'Perawat', color: '#789889' },
              ]}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Distribusi Shift Pagi, Sore, dan Malam</h3>
              <p className="card-description">Total slot penugasan per kategori shift</p>
            </div>
          </div>
          <div className="card-body">
            <HorizontalStackedBarChart
              items={shiftDistribution}
              series={[
                { key: 'PAGI', label: 'Pagi', color: '#6E93B5' },
                { key: 'SORE', label: 'Sore', color: '#789889' },
                { key: 'MALAM', label: 'Malam', color: '#8579A8' },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Scheduling Summary + Recent Activity */}
      <section className="grid-3-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Scheduling Summary</h3>
              <p className="card-description">Parameter aturan dan ringkasan struktur graf konflik</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('analysis')}
            >
              <span>Analisis</span>
              <ArrowRight size={13} />
            </button>
          </div>
          <div className="card-body">
            <div className="summary-list">
              <div className="summary-row">
                <span className="summary-key">Metode Penjadwalan</span>
                <span className="summary-val">Greedy Largest Degree First (Welsh-Powell)</span>
              </div>
              <div className="summary-row">
                <span className="summary-key">Doctor Conflict Graph</span>
                <span className="summary-val">
                  {scheduleResult
                    ? `${scheduleResult.doctorGraph.stats.totalVertices} vertex · ${scheduleResult.doctorGraph.stats.totalEdges} edge (max d=${scheduleResult.doctorGraph.stats.maxDegree})`
                    : `${meta.totalDoctorPositions} vertex siap diproses`}
                </span>
              </div>
              <div className="summary-row">
                <span className="summary-key">Nurse Conflict Graph</span>
                <span className="summary-val">
                  {scheduleResult
                    ? `${scheduleResult.nurseGraph.stats.totalVertices} vertex · ${scheduleResult.nurseGraph.stats.totalEdges} edge (max d=${scheduleResult.nurseGraph.stats.maxDegree})`
                    : `${meta.totalNursePositions} vertex siap diproses`}
                </span>
              </div>
              <div className="summary-row">
                <span className="summary-key">Batas Maksimal Shift / Minggu</span>
                <span className="summary-val">{maxShiftRule} shift</span>
              </div>
              <div className="summary-row">
                <span className="summary-key">Minimum Rest Hours</span>
                <span className="summary-val">{minRestRule} jam</span>
              </div>
              <div className="summary-row">
                <span className="summary-key">Maksimal Hari Berturut-turut</span>
                <span className="summary-val">{maxConsecRule} hari</span>
              </div>
              <div className="summary-row">
                <span className="summary-key">Status Verifikasi Constraint</span>
                <span className="summary-val">
                  {scheduleResult ? (
                    <span
                      className={`badge ${
                        scheduleResult.verification?.isValid ? 'badge-assigned' : 'badge-unfilled'
                      }`}
                    >
                      {scheduleResult.verification?.isValid
                        ? 'Valid (0 pelanggaran)'
                        : `${scheduleResult.verification?.violationCount} pelanggaran`}
                    </span>
                  ) : (
                    <span className="badge badge-neutral">Belum dijalankan</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <h3 className="card-title">Aktivitas Terakhir</h3>
              <p className="card-description">Riwayat pemuatan data & eksekusi algoritma</p>
            </div>
          </div>
          <div className="card-body">
            {activityLog.length === 0 ? (
              <div className="empty-inline">Belum ada aktivitas tercatat.</div>
            ) : (
              <div className="activity-list">
                {activityLog.slice(0, 6).map((item) => (
                  <div className="activity-item" key={item.id}>
                    <span className={`activity-marker ${item.tone || 'info'}`} />
                    <div className="activity-content">
                      <span className="activity-message">{item.message}</span>
                      <span className="activity-time">{formatTimestampId(item.timestamp)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
