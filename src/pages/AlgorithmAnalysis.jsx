import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { formatDateShort } from '../utils/dateTime.js';

const STEPS_PER_PAGE = 15;

const ALGORITHM_STAGES = [
  {
    num: 1,
    title: 'Membaca Kebutuhan Shift',
    desc: 'Seluruh baris dari shift_requirements.csv dimuat secara dinamis menggunakan PapaParse beserta aturan dari scheduling_rules.csv.',
  },
  {
    num: 2,
    title: 'Ekspansi Menjadi Vertex',
    desc: 'Setiap nilai required_count dipecah menjadi posisi individu (slot). Contoh: 2 perawat ICU Pagi menghasilkan Slot 1 dan Slot 2.',
  },
  {
    num: 3,
    title: 'Pemisahan Graf Profesi',
    desc: 'Vertex dipisahkan menjadi dua graf independen: Doctor Conflict Graph dan Nurse Conflict Graph agar kandidat tidak tercampur.',
  },
  {
    num: 4,
    title: 'Pembentukan Edge Konflik',
    desc: 'Dua vertex dihubungkan edge jika interval waktu aktualnya (termasuk shift malam lintas hari) saling bertumpang tindih.',
  },
  {
    num: 5,
    title: 'Perhitungan Degree Vertex',
    desc: 'Degree d(v) menyatakan banyaknya posisi lain yang berkonflik waktu langsung dengan vertex v.',
  },
  {
    num: 6,
    title: 'Pengurutan Largest Degree First',
    desc: 'Vertex diurutkan dari degree tertinggi ke terendah (strategi Welsh-Powell) dengan tie-breaker kronologis yang deterministik.',
  },
  {
    num: 7,
    title: 'Evaluasi Kandidat Staf',
    desc: 'Setiap kandidat diperiksa terhadap 7 constraint: profesi, kualifikasi unit, ketersediaan, overlap, jeda istirahat ≥11 jam, maks shift/minggu, dan maks hari berturut-turut.',
  },
  {
    num: 8,
    title: 'Pemilihan Seimbang & Pewarnaan',
    desc: 'Kandidat feasible diprioritaskan berdasarkan beban penugasan paling sedikit lalu unit utama. Jika tidak ada kandidat valid, vertex ditandai UNFILLED.',
  },
];

export default function AlgorithmAnalysis({
  dataset,
  scheduleResult,
  staffColorMap,
  generating,
  onGenerate,
}) {
  const [graphTab, setGraphTab] = useState('Dokter');
  const [stepPage, setStepPage] = useState(1);

  const activeGraph = scheduleResult
    ? graphTab === 'Dokter'
      ? scheduleResult.doctorGraph
      : scheduleResult.nurseGraph
    : null;

  const stepLog = activeGraph?.stepLog || [];
  const totalPages = Math.max(1, Math.ceil(stepLog.length / STEPS_PER_PAGE));
  const currentPage = Math.min(stepPage, totalPages);
  const paginatedSteps = stepLog.slice(
    (currentPage - 1) * STEPS_PER_PAGE,
    currentPage * STEPS_PER_PAGE
  );

  return (
    <>
      <div className="page-toolbar">
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Analisis Graph Coloring & Greedy Largest Degree First
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Dokumentasi akademik dan jejak eksekusi algoritma Welsh-Powell untuk Final Project
            Matematika Diskrit.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onGenerate}
          disabled={generating}
        >
          {generating ? <span className="spinner spinner-sm" /> : <Play size={14} />}
          <span>{scheduleResult ? 'Jalankan Ulang' : 'Jalankan Algoritma'}</span>
        </button>
      </div>

      {/* Academic Concept Explanation */}
      <div className="card">
        <div className="card-header">
          <div className="card-title-group">
            <h3 className="card-title">Pemodelan Graf pada Penjadwalan Shift</h3>
            <p className="card-description">
              Aturan pewarnaan graf: warna yang sama boleh diberikan pada dua vertex yang tidak
              bertetangga, tetapi tidak boleh pada dua vertex yang terhubung oleh edge konflik.
            </p>
          </div>
        </div>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grid-3">
            <div className="concept-card">
              <span className="concept-tag">Vertex (V)</span>
              <h4 className="concept-title">Posisi Penugasan Individu</h4>
              <p className="concept-desc">
                Setiap slot yang harus diisi pada tanggal, unit, shift, dan profesi tertentu
                dimodelkan sebagai satu simpul (vertex). Total pada dataset ini:{' '}
                <strong>{dataset.meta.totalDoctorPositions} vertex dokter</strong> dan{' '}
                <strong>{dataset.meta.totalNursePositions} vertex perawat</strong>.
              </p>
            </div>
            <div className="concept-card">
              <span className="concept-tag">Edge (E)</span>
              <h4 className="concept-title">Konflik Waktu Penugasan</h4>
              <p className="concept-desc">
                Edge menghubungkan dua vertex <em>u</em> dan <em>v</em> dalam graf profesi yang sama
                apabila interval waktu aktualnya bertumpang tindih (<em>u.start &lt; v.end</em> dan{' '}
                <em>v.start &lt; u.end</em>). Shift malam dihitung hingga pukul 07.00 hari
                berikutnya.
              </p>
            </div>
            <div className="concept-card">
              <span className="concept-tag">Color (C)</span>
              <h4 className="concept-title">Identitas Staf (staff_id)</h4>
              <p className="concept-desc">
                Warna yang diberikan pada vertex merepresentasikan <span className="mono">staff_id</span>{' '}
                yang ditugaskan. Satu staf dapat memiliki beberapa vertex berbeda selama tidak
                terhubung edge konflik dan seluruh constraint terpenuhi.
              </p>
            </div>
          </div>

          <div className="callout info">
            <Info size={16} className="callout-icon" />
            <span>
              <strong>Catatan Heuristik:</strong> Algoritma <em>Greedy Largest Degree First</em>{' '}
              (Welsh-Powell) merupakan metode <strong>heuristik</strong> yang cepat dan terstruktur,
              namun <strong>tidak selalu menjamin solusi optimal global</strong> (jumlah warna
              minimum atau pengisian 100% pada kasus dengan constraint ketat). Oleh karena itu, jika
              tidak ada kandidat yang memenuhi seluruh syarat, posisi secara jujur ditandai sebagai{' '}
              <strong>UNFILLED</strong>.
            </span>
          </div>
        </div>
      </div>

      {/* Live Comparison Metrics */}
      {scheduleResult && (
        <>
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title-group">
                  <h3 className="card-title">Doctor Conflict Graph</h3>
                  <p className="card-description">Hasil pewarnaan terpisah kelompok dokter</p>
                </div>
                <span className="badge badge-primary">
                  <Stethoscope size={12} /> {scheduleResult.doctorGraph.stats.totalCandidates} kandidat
                </span>
              </div>
              <div className="card-body">
                <div className="summary-list">
                  <div className="summary-row">
                    <span className="summary-key">Total Vertex (|V|)</span>
                    <span className="summary-val">{scheduleResult.doctorGraph.stats.totalVertices}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Total Edge Konflik (|E|)</span>
                    <span className="summary-val">{scheduleResult.doctorGraph.stats.totalEdges}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Degree (Min / Rata-rata / Maks)</span>
                    <span className="summary-val">
                      {scheduleResult.doctorGraph.stats.minDegree} /{' '}
                      {scheduleResult.doctorGraph.stats.avgDegree} /{' '}
                      {scheduleResult.doctorGraph.stats.maxDegree}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Warna Terpakai (Staf Aktif)</span>
                    <span className="summary-val">
                      {scheduleResult.doctorGraph.stats.colorsUsed} dari{' '}
                      {scheduleResult.doctorGraph.stats.totalCandidates}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Posisi Terisi / UNFILLED</span>
                    <span className="summary-val">
                      {scheduleResult.doctorGraph.stats.assignedCount} /{' '}
                      {scheduleResult.doctorGraph.stats.unfilledCount}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Persentase Keberhasilan</span>
                    <span className="summary-val">
                      {scheduleResult.doctorGraph.stats.successRate}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title-group">
                  <h3 className="card-title">Nurse Conflict Graph</h3>
                  <p className="card-description">Hasil pewarnaan terpisah kelompok perawat</p>
                </div>
                <span className="badge badge-primary">
                  <UserCheck size={12} /> {scheduleResult.nurseGraph.stats.totalCandidates} kandidat
                </span>
              </div>
              <div className="card-body">
                <div className="summary-list">
                  <div className="summary-row">
                    <span className="summary-key">Total Vertex (|V|)</span>
                    <span className="summary-val">{scheduleResult.nurseGraph.stats.totalVertices}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Total Edge Konflik (|E|)</span>
                    <span className="summary-val">{scheduleResult.nurseGraph.stats.totalEdges}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Degree (Min / Rata-rata / Maks)</span>
                    <span className="summary-val">
                      {scheduleResult.nurseGraph.stats.minDegree} /{' '}
                      {scheduleResult.nurseGraph.stats.avgDegree} /{' '}
                      {scheduleResult.nurseGraph.stats.maxDegree}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Warna Terpakai (Staf Aktif)</span>
                    <span className="summary-val">
                      {scheduleResult.nurseGraph.stats.colorsUsed} dari{' '}
                      {scheduleResult.nurseGraph.stats.totalCandidates}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Posisi Terisi / UNFILLED</span>
                    <span className="summary-val">
                      {scheduleResult.nurseGraph.stats.assignedCount} /{' '}
                      {scheduleResult.nurseGraph.stats.unfilledCount}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-key">Persentase Keberhasilan</span>
                    <span className="summary-val">
                      {scheduleResult.nurseGraph.stats.successRate}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Independent Constraint Audit Banner */}
          <div
            className={`callout ${
              scheduleResult.verification?.isValid ? 'success' : 'danger'
            }`}
          >
            {scheduleResult.verification?.isValid ? (
              <ShieldCheck size={16} className="callout-icon" />
            ) : (
              <CheckCircle2 size={16} className="callout-icon" />
            )}
            <span>
              <strong>Audit Verifikasi Otomatis:</strong>{' '}
              {scheduleResult.verification?.checkedAssignments} penugasan diperiksa ulang secara
              independen terhadap konflik warna graf, overlap waktu, jeda istirahat minimum,
              ketersediaan, kualifikasi unit, batas shift mingguan, dan hari kerja berturut-turut.
              Ditemukan <strong>{scheduleResult.verification?.violationCount} pelanggaran</strong>.
              Waktu eksekusi total: <strong>{scheduleResult.summary.totalExecutionMs} ms</strong>.
            </span>
          </div>
        </>
      )}

      {/* Algorithm Steps for Presentation */}
      <div className="card">
        <div className="card-header">
          <div className="card-title-group">
            <h3 className="card-title">Tahapan Algoritma Greedy Largest Degree First</h3>
            <p className="card-description">
              Ringkasan langkah sistematis yang diimplementasikan di{' '}
              <span className="mono">src/algorithms/greedyColoring.js</span>
            </p>
          </div>
        </div>
        <div className="card-body">
          <div className="algo-steps">
            {ALGORITHM_STAGES.map((stage) => (
              <div className="algo-step" key={stage.num}>
                <span className="algo-step-num">{stage.num}</span>
                <div>
                  <div className="algo-step-title">{stage.title}</div>
                  <div className="algo-step-desc">{stage.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Step-by-Step Execution Log */}
      <div className="card">
        <div className="card-header">
          <div className="card-title-group">
            <h3 className="card-title">Urutan Largest Degree First & Log Pewarnaan</h3>
            <p className="card-description">
              Jejak pemilihan kandidat staf untuk setiap vertex berdasarkan urutan pemrosesan
              Welsh-Powell
            </p>
          </div>

          <div className="segmented" role="tablist">
            <button
              type="button"
              className={`segmented-btn ${graphTab === 'Dokter' ? 'active' : ''}`}
              onClick={() => {
                setGraphTab('Dokter');
                setStepPage(1);
              }}
            >
              Dokter
            </button>
            <button
              type="button"
              className={`segmented-btn ${graphTab === 'Perawat' ? 'active' : ''}`}
              onClick={() => {
                setGraphTab('Perawat');
                setStepPage(1);
              }}
            >
              Perawat
            </button>
          </div>
        </div>

        {!scheduleResult ? (
          <div className="empty-inline" style={{ padding: '44px 20px' }}>
            Jalankan algoritma terlebih dahulu untuk menampilkan tabel urutan degree dan log
            pemilihan kandidat.
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Urutan</th>
                    <th>Vertex</th>
                    <th>Tanggal & Shift</th>
                    <th>Degree</th>
                    <th>Kandidat Feasible</th>
                    <th>Warna Terpilih (staff_id)</th>
                    <th>Beban Sebelum</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedSteps.map((s) => (
                    <tr key={s.vertexId} className={s.status === 'UNFILLED' ? 'row-unfilled' : ''}>
                      <td className="tabular-nums" style={{ fontWeight: 600 }}>
                        #{s.step}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>
                          {s.unit} · Slot #{s.slot}
                        </div>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--color-text-muted)' }}>
                          {s.vertexId}
                        </div>
                      </td>
                      <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                        {formatDateShort(s.date)} · {s.shift_name}
                      </td>
                      <td className="tabular-nums">
                        <span className="badge badge-neutral">d = {s.degree}</span>
                      </td>
                      <td className="tabular-nums">
                        {s.feasibleCount} / {s.totalCandidates}
                      </td>
                      <td>
                        {s.assignedStaffId ? (
                          <div className="staff-chip">
                            <span
                              className="color-swatch"
                              style={{ backgroundColor: staffColorMap.get(s.assignedStaffId) }}
                            />
                            <span className="mono" style={{ fontWeight: 600 }}>
                              {s.assignedStaffId}
                            </span>
                            <span style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>
                              ({s.isPrimaryUnit ? 'Utama' : 'Sekunder'})
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--color-danger-text)', fontSize: 12 }}>
                            Tidak ada kandidat valid
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums">
                        {s.loadBefore !== null ? `${s.loadBefore} shift` : '—'}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            s.status === 'ASSIGNED' ? 'badge-assigned' : 'badge-unfilled'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span className="tabular-nums">
                Langkah {stepLog.length === 0 ? 0 : (currentPage - 1) * STEPS_PER_PAGE + 1}–
                {Math.min(currentPage * STEPS_PER_PAGE, stepLog.length)} dari {stepLog.length}{' '}
                vertex
              </span>
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setStepPage((p) => Math.max(1, p - 1))}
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
                  onClick={() => setStepPage((p) => Math.min(totalPages, p + 1))}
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
