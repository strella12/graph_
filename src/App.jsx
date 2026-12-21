import React, { useCallback, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import Toast from './components/Toast.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import { useSchedulerData } from './hooks/useSchedulerData.js';
import OverviewDashboard from './pages/OverviewDashboard.jsx';
import ShiftSchedule from './pages/ShiftSchedule.jsx';
import ConflictGraph from './pages/ConflictGraph.jsx';
import StaffManagement from './pages/StaffManagement.jsx';
import ShiftRequirements from './pages/ShiftRequirements.jsx';
import AlgorithmAnalysis from './pages/AlgorithmAnalysis.jsx';

export default function App() {
  const {
    dataset,
    scheduleResult,
    activityLog,
    staffColorMap,
    loading,
    generating,
    error,
    reloadDataset,
    generateSchedule,
    resetSchedule,
  } = useSchedulerData();

  const [activePage, setActivePage] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(({ type = 'info', title, message }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const handleGenerate = useCallback(async () => {
    const outcome = await generateSchedule();
    if (!outcome) return;
    if (outcome.ok) {
      const { totalAssigned, totalVertices, totalUnfilled, successRate } = outcome.result.summary;
      pushToast({
        type: totalUnfilled === 0 ? 'success' : 'warning',
        title: 'Penjadwalan Selesai',
        message: `${totalAssigned}/${totalVertices} posisi terisi (${successRate}%), ${totalUnfilled} UNFILLED. Hasil disimpan ke LocalStorage.`,
      });
    } else {
      pushToast({
        type: 'error',
        title: 'Gagal Menjalankan Algoritma',
        message: outcome.error || 'Terjadi kesalahan saat memproses graf konflik.',
      });
    }
  }, [generateSchedule, pushToast]);

  const handleConfirmReset = useCallback(() => {
    resetSchedule();
    setResetDialogOpen(false);
    pushToast({
      type: 'warning',
      title: 'Jadwal Direset',
      message: 'Hasil penjadwalan sementara dihapus dari LocalStorage. Dataset asli tetap utuh.',
    });
  }, [resetSchedule, pushToast]);

  if (loading) {
    return (
      <div className="state-panel">
        <div className="state-card">
          <div className="spinner" />
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Memuat Dataset Rumah Sakit</h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Membaca dan memvalidasi lima file CSV dari folder <span className="mono">public/data/</span>{' '}
            menggunakan PapaParse...
          </p>
        </div>
      </div>
    );
  }

  if (error || !dataset) {
    return (
      <div className="state-panel">
        <div className="state-card">
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={20} />
          </div>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Gagal Membaca Dataset</h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.55 }}>
            {error || 'Dataset tidak tersedia atau struktur kolom tidak valid.'}
          </p>
          <button type="button" className="btn btn-primary" onClick={reloadDataset}>
            <RefreshCw size={14} />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return (
          <OverviewDashboard
            dataset={dataset}
            scheduleResult={scheduleResult}
            activityLog={activityLog}
            generating={generating}
            onGenerate={handleGenerate}
            onNavigate={setActivePage}
          />
        );
      case 'schedule':
        return (
          <ShiftSchedule
            dataset={dataset}
            scheduleResult={scheduleResult}
            staffColorMap={staffColorMap}
            generating={generating}
            onGenerate={handleGenerate}
            onRequestReset={() => setResetDialogOpen(true)}
            onNotify={pushToast}
          />
        );
      case 'graph':
        return (
          <ConflictGraph
            dataset={dataset}
            scheduleResult={scheduleResult}
            staffColorMap={staffColorMap}
            generating={generating}
            onGenerate={handleGenerate}
          />
        );
      case 'staff':
        return (
          <StaffManagement
            dataset={dataset}
            scheduleResult={scheduleResult}
            staffColorMap={staffColorMap}
          />
        );
      case 'requirements':
        return <ShiftRequirements dataset={dataset} />;
      case 'analysis':
        return (
          <AlgorithmAnalysis
            dataset={dataset}
            scheduleResult={scheduleResult}
            staffColorMap={staffColorMap}
            generating={generating}
            onGenerate={handleGenerate}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        meta={dataset.meta}
        scheduleResult={scheduleResult}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="main-area">
        <Topbar
          activePage={activePage}
          meta={dataset.meta}
          scheduleResult={scheduleResult}
          generating={generating}
          onGenerate={handleGenerate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="page-content">{renderPage()}</main>
      </div>

      <ConfirmDialog
        open={resetDialogOpen}
        danger
        title="Reset Hasil Penjadwalan?"
        message="Tindakan ini akan menghapus hasil penjadwalan sementara yang tersimpan di LocalStorage dan mengembalikan aplikasi ke status belum digenerate. Dataset asli di folder public/data/ tidak akan berubah."
        confirmLabel="Ya, Reset Jadwal"
        cancelLabel="Batal"
        onConfirm={handleConfirmReset}
        onCancel={() => setResetDialogOpen(false)}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
