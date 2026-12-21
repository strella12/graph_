import Papa from 'papaparse';

const REQUIRED_SCHEMAS = {
  staff: {
    file: 'staff.csv',
    columns: [
      'staff_id',
      'staff_name',
      'profession',
      'primary_unit',
      'max_shifts_per_week',
      'max_consecutive_days',
      'min_rest_hours',
    ],
  },
  qualifications: {
    file: 'staff_qualifications.csv',
    columns: ['staff_id', 'unit', 'is_primary'],
  },
  requirements: {
    file: 'shift_requirements.csv',
    columns: [
      'requirement_id',
      'date',
      'unit',
      'shift_id',
      'shift_name',
      'start_time',
      'end_time',
      'profession',
      'required_count',
    ],
  },
  availability: {
    file: 'availability.csv',
    columns: ['staff_id', 'date', 'shift_id', 'is_available', 'note'],
  },
  rules: {
    file: 'scheduling_rules.csv',
    columns: ['rule', 'value', 'description'],
  },
};

function parseBoolean(val) {
  if (typeof val === 'boolean') return val;
  const normalized = String(val ?? '').trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return null;
}

function parsePositiveInt(val, fallback = 0) {
  const n = Number.parseInt(String(val ?? '').trim(), 10);
  return Number.isFinite(n) ? n : fallback;
}

async function fetchAndParseCsv(key) {
  const schema = REQUIRED_SCHEMAS[key];
  const url = `/data/${schema.file}`;

  let response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch (err) {
    throw new Error(`Gagal mengakses file ${schema.file}: ${err.message}`);
  }

  if (!response.ok) {
    throw new Error(
      `File ${schema.file} tidak ditemukan atau tidak dapat dibaca (HTTP ${response.status}).`
    );
  }

  const text = await response.text();
  if (!text.trim()) {
    throw new Error(`File ${schema.file} kosong.`);
  }

  // Guard against SPA fallback returning HTML instead of CSV
  if (text.trimStart().toLowerCase().startsWith('<!doctype html')) {
    throw new Error(
      `File ${schema.file} tidak ditemukan di folder public/data/. Server mengembalikan HTML.`
    );
  }

  const parsed = Papa.parse(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
    transform: (v) => (typeof v === 'string' ? v.trim() : v),
  });

  if (parsed.errors && parsed.errors.length > 0) {
    const firstErr = parsed.errors[0];
    throw new Error(
      `Kesalahan parsing CSV pada ${schema.file} (baris ${firstErr.row ?? '?'}): ${firstErr.message}`
    );
  }

  const fields = parsed.meta.fields || [];
  const missingColumns = schema.columns.filter((col) => !fields.includes(col));
  if (missingColumns.length > 0) {
    throw new Error(
      `Struktur kolom pada ${schema.file} tidak sesuai. Kolom yang hilang: ${missingColumns.join(', ')}.`
    );
  }

  if (!parsed.data || parsed.data.length === 0) {
    throw new Error(`File ${schema.file} tidak memiliki baris data.`);
  }

  return parsed.data;
}

/**
 * Dynamically load and validate all 5 CSV dataset files from /public/data/.
 */
export async function loadHospitalDataset() {
  const [rawStaff, rawQualifications, rawRequirements, rawAvailability, rawRules] =
    await Promise.all([
      fetchAndParseCsv('staff'),
      fetchAndParseCsv('qualifications'),
      fetchAndParseCsv('requirements'),
      fetchAndParseCsv('availability'),
      fetchAndParseCsv('rules'),
    ]);

  // Normalize & validate staff
  const staff = rawStaff.map((row, idx) => {
    if (!row.staff_id || !row.profession) {
      throw new Error(`Data tidak valid pada staff.csv baris ${idx + 2}: staff_id atau profession kosong.`);
    }
    return {
      staff_id: row.staff_id,
      staff_name: row.staff_name || row.staff_id,
      profession: row.profession,
      primary_unit: row.primary_unit,
      max_shifts_per_week: parsePositiveInt(row.max_shifts_per_week, 5),
      max_consecutive_days: parsePositiveInt(row.max_consecutive_days, 5),
      min_rest_hours: parsePositiveInt(row.min_rest_hours, 11),
    };
  });

  const staffIdSet = new Set(staff.map((s) => s.staff_id));
  if (staffIdSet.size !== staff.length) {
    throw new Error('Ditemukan staff_id duplikat pada staff.csv.');
  }

  // Normalize & validate qualifications
  const qualifications = rawQualifications.map((row, idx) => {
    const isPrimary = parseBoolean(row.is_primary);
    if (isPrimary === null) {
      throw new Error(
        `Nilai is_primary tidak valid pada staff_qualifications.csv baris ${idx + 2}: "${row.is_primary}".`
      );
    }
    if (!staffIdSet.has(row.staff_id)) {
      throw new Error(
        `Referensi staff_id "${row.staff_id}" pada staff_qualifications.csv baris ${idx + 2} tidak ditemukan di staff.csv.`
      );
    }
    return {
      staff_id: row.staff_id,
      unit: row.unit,
      is_primary: isPrimary,
    };
  });

  // Normalize & validate requirements
  const requirements = rawRequirements.map((row, idx) => {
    const requiredCount = parsePositiveInt(row.required_count, NaN);
    if (!Number.isFinite(requiredCount) || requiredCount < 0) {
      throw new Error(
        `Nilai required_count tidak valid pada shift_requirements.csv baris ${idx + 2}: "${row.required_count}".`
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
      throw new Error(
        `Format tanggal tidak valid pada shift_requirements.csv baris ${idx + 2}: "${row.date}" (wajib YYYY-MM-DD).`
      );
    }
    return {
      requirement_id: row.requirement_id,
      date: row.date,
      unit: row.unit,
      shift_id: row.shift_id,
      shift_name: row.shift_name,
      start_time: row.start_time,
      end_time: row.end_time,
      profession: row.profession,
      required_count: requiredCount,
    };
  });

  // Normalize & validate availability
  const availability = rawAvailability.map((row, idx) => {
    const isAvailable = parseBoolean(row.is_available);
    if (isAvailable === null) {
      throw new Error(
        `Nilai is_available tidak valid pada availability.csv baris ${idx + 2}: "${row.is_available}".`
      );
    }
    return {
      staff_id: row.staff_id,
      date: row.date,
      shift_id: row.shift_id,
      is_available: isAvailable,
      note: row.note || '',
    };
  });

  // Normalize scheduling rules
  const rules = rawRules.map((row) => ({
    rule: row.rule,
    value: row.value,
    description: row.description,
  }));

  // Build lookup maps for O(1) access
  const staffMap = new Map(staff.map((s) => [s.staff_id, s]));

  const qualificationMap = new Map();
  for (const q of qualifications) {
    if (!qualificationMap.has(q.staff_id)) {
      qualificationMap.set(q.staff_id, new Map());
    }
    qualificationMap.get(q.staff_id).set(q.unit, q.is_primary);
  }

  const availabilityMap = new Map();
  for (const a of availability) {
    const key = `${a.staff_id}|${a.date}|${a.shift_id}`;
    availabilityMap.set(key, { is_available: a.is_available, note: a.note });
  }

  // Extract metadata
  const dates = Array.from(new Set(requirements.map((r) => r.date))).sort();
  const units = Array.from(new Set(requirements.map((r) => r.unit)));
  const shifts = Array.from(new Set(requirements.map((r) => r.shift_id)));
  const professions = Array.from(new Set(staff.map((s) => s.profession)));

  const doctorStaff = staff.filter((s) => s.profession === 'Dokter');
  const nurseStaff = staff.filter((s) => s.profession === 'Perawat');

  const totalDoctorPositions = requirements
    .filter((r) => r.profession === 'Dokter')
    .reduce((sum, r) => sum + r.required_count, 0);
  const totalNursePositions = requirements
    .filter((r) => r.profession === 'Perawat')
    .reduce((sum, r) => sum + r.required_count, 0);

  return {
    staff,
    qualifications,
    requirements,
    availability,
    rules,
    staffMap,
    qualificationMap,
    availabilityMap,
    meta: {
      dates,
      units,
      shifts,
      professions,
      totalStaff: staff.length,
      totalDoctors: doctorStaff.length,
      totalNurses: nurseStaff.length,
      totalPositions: totalDoctorPositions + totalNursePositions,
      totalDoctorPositions,
      totalNursePositions,
      periodStart: dates[0] || '',
      periodEnd: dates[dates.length - 1] || '',
      loadedAt: new Date().toISOString(),
    },
  };
}

export { REQUIRED_SCHEMAS };
