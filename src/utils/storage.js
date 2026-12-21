const STORAGE_KEY = 'hospital_shift_scheduler_v1';

export function saveSchedulerState(state) {
  try {
    const payload = {
      version: 1,
      savedAt: new Date().toISOString(),
      scheduleResult: state.scheduleResult,
      activityLog: state.activityLog || [],
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Gagal menyimpan ke LocalStorage:', err);
    return false;
  }
}

export function loadSchedulerState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return null;
    return parsed;
  } catch (err) {
    console.warn('Gagal membaca LocalStorage:', err);
    return null;
  }
}

export function clearSchedulerState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (err) {
    console.warn('Gagal menghapus LocalStorage:', err);
    return false;
  }
}

export function getStorageSizeInfo() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { exists: false, bytes: 0 };
    return { exists: true, bytes: new Blob([raw]).size };
  } catch {
    return { exists: false, bytes: 0 };
  }
}
