const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_ID_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Parse a YYYY-MM-DD date and HH:MM time into UTC milliseconds.
 * Using UTC avoids DST shifts or local browser timezone inconsistencies.
 */
export function parseDateTimeMs(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0);
}

/**
 * Build exact start and end timestamps for a shift.
 * Overnight shifts (where end_time <= start_time, e.g. 23:00 -> 07:00)
 * automatically roll over to the next calendar day.
 */
export function getShiftInterval(dateStr, startTime, endTime) {
  const startMs = parseDateTimeMs(dateStr, startTime);
  let endMs = parseDateTimeMs(dateStr, endTime);
  const isOvernight = endMs <= startMs;
  if (isOvernight) {
    endMs += DAY_MS;
  }
  const endDateObj = new Date(endMs);
  const endDate = formatIsoDateUTC(endDateObj);
  const durationHours = (endMs - startMs) / HOUR_MS;

  return {
    startMs,
    endMs,
    endDate,
    isOvernight,
    durationHours,
  };
}

export function formatIsoDateUTC(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Strict time overlap between two shift intervals.
 * Adjacent shifts (e.g. 15:00 end and 15:00 start) return false here
 * and are instead handled by the minimum rest hours constraint.
 */
export function intervalsOverlap(a, b) {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

/**
 * Compute gap in hours between two non-overlapping intervals.
 * Returns negative value if intervals overlap.
 */
export function getRestGapHours(a, b) {
  if (intervalsOverlap(a, b)) {
    const overlapMs = Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs);
    return -(overlapMs / HOUR_MS);
  }
  const gapMs = Math.max(a.startMs - b.endMs, b.startMs - a.endMs);
  return gapMs / HOUR_MS;
}

/**
 * Compute maximum consecutive working days from an iterable of YYYY-MM-DD strings.
 */
export function getMaxConsecutiveDays(dateStrings) {
  const uniqueDates = Array.from(new Set(dateStrings)).sort();
  if (uniqueDates.length === 0) return 0;

  let maxStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < uniqueDates.length; i++) {
    const prevMs = parseDateTimeMs(uniqueDates[i - 1], '00:00');
    const currMs = parseDateTimeMs(uniqueDates[i], '00:00');
    const diffDays = Math.round((currMs - prevMs) / DAY_MS);

    if (diffDays === 1) {
      currentStreak += 1;
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
      }
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
  }

  return maxStreak;
}

/**
 * Format YYYY-MM-DD to short Indonesian label, e.g. "Sen, 4 Jan".
 */
export function formatDateShort(dateStr) {
  if (!dateStr) return '-';
  const ms = parseDateTimeMs(dateStr, '00:00');
  const d = new Date(ms);
  return `${DAYS_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]}`;
}

/**
 * Format YYYY-MM-DD to full Indonesian label, e.g. "4 Januari 2027".
 */
export function formatDateLong(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS_ID_LONG[m - 1]} ${y}`;
}

/**
 * Format HH:MM -> HH.MM for Indonesian time presentation where appropriate.
 */
export function formatTimeRange(startTime, endTime, isOvernight = false) {
  return `${startTime}–${endTime}${isOvernight ? ' (+1)' : ''}`;
}

export function getShiftOrder(shiftId) {
  const order = { PAGI: 1, SORE: 2, MALAM: 3 };
  return order[String(shiftId || '').toUpperCase()] ?? 99;
}

export function formatTimestampId(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return isoString;
  }
}
