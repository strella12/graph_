import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadHospitalDataset } from '../utils/csvLoader.js';
import { runGreedyLargestDegreeFirst } from '../algorithms/greedyColoring.js';
import { buildStaffColorMap } from '../utils/colors.js';
import {
  clearSchedulerState,
  loadSchedulerState,
  saveSchedulerState,
} from '../utils/storage.js';

function createActivity(message, tone = 'info') {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    message,
    tone,
    timestamp: new Date().toISOString(),
  };
}

export function useSchedulerData() {
  const [dataset, setDataset] = useState(null);
  const [scheduleResult, setScheduleResult] = useState(null);
  const [activityLog, setActivityLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [hasSavedSession, setHasSavedSession] = useState(false);

  // Dynamic CSV loading on mount + restore from LocalStorage if present
  const initializeData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadHospitalDataset();
      setDataset(loaded);

      const saved = loadSchedulerState();
      if (saved && saved.scheduleResult && saved.scheduleResult.assignments?.length > 0) {
        setScheduleResult(saved.scheduleResult);
        setActivityLog(
          Array.isArray(saved.activityLog) && saved.activityLog.length > 0
            ? saved.activityLog
            : [createActivity('Hasil penjadwalan sebelumnya dipulihkan dari LocalStorage.', 'info')]
        );
        setHasSavedSession(true);
      } else {
        setScheduleResult(null);
        setActivityLog([
          createActivity(
            `Dataset berhasil dimuat: ${loaded.meta.totalStaff} staf, ${loaded.meta.totalPositions} posisi shift.`,
            'success'
          ),
        ]);
        setHasSavedSession(false);
      }
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat membaca dataset.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initializeData();
  }, [initializeData]);

  // Deterministic staff color mapping for graph nodes & badges
  const staffColorMap = useMemo(() => {
    if (!dataset) return new Map();
    return buildStaffColorMap(dataset.staff);
  }, [dataset]);

  // Run the Greedy Largest Degree First algorithm and persist to LocalStorage
  const generateSchedule = useCallback(() => {
    if (!dataset) return null;
    setGenerating(true);

    return new Promise((resolve) => {
      // Allow UI to render loading spinner briefly before running synchronous graph coloring
      setTimeout(() => {
        try {
          const result = runGreedyLargestDegreeFirst(dataset);
          const tone = result.summary.totalUnfilled === 0 ? 'success' : 'warning';
          const newEntry = createActivity(
            `Jadwal dibuat dengan Greedy Largest Degree First: ${result.summary.totalAssigned}/${result.summary.totalVertices} terisi (${result.summary.successRate}%), ${result.summary.totalUnfilled} UNFILLED.`,
            tone
          );
          const nextLog = [newEntry, ...activityLog].slice(0, 15);

          setScheduleResult(result);
          setActivityLog(nextLog);
          setHasSavedSession(saveSchedulerState({ scheduleResult: result, activityLog: nextLog }));
          setGenerating(false);
          resolve({ ok: true, result });
        } catch (err) {
          const failEntry = createActivity(
            `Gagal menjalankan algoritma: ${err.message}`,
            'danger'
          );
          setActivityLog((prev) => [failEntry, ...prev].slice(0, 15));
          setGenerating(false);
          resolve({ ok: false, error: err.message });
        }
      }, 120);
    });
  }, [dataset, activityLog]);

  // Reset temporary schedule state without touching original CSV files
  const resetSchedule = useCallback(() => {
    clearSchedulerState();
    setScheduleResult(null);
    setHasSavedSession(false);
    const resetEntry = createActivity(
      'Hasil penjadwalan sementara direset. Dataset asli di public/data/ tidak berubah.',
      'warning'
    );
    setActivityLog((prev) => [resetEntry, ...prev].slice(0, 15));
  }, []);

  const recordActivity = useCallback(
    (message, tone = 'info') => {
      const entry = createActivity(message, tone);
      setActivityLog((prev) => {
        const nextLog = [entry, ...prev].slice(0, 15);
        if (scheduleResult) {
          saveSchedulerState({ scheduleResult, activityLog: nextLog });
        }
        return nextLog;
      });
    },
    [scheduleResult]
  );

  return {
    dataset,
    scheduleResult,
    activityLog,
    staffColorMap,
    loading,
    generating,
    error,
    hasSavedSession,
    reloadDataset: initializeData,
    generateSchedule,
    resetSchedule,
    recordActivity,
  };
}
