function escapeCsvField(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportScheduleToCsv(assignments, filename = 'hospital_shift_schedule.csv') {
  const headers = [
    'vertex_id',
    'requirement_id',
    'date',
    'end_date',
    'shift_id',
    'shift_name',
    'start_time',
    'end_time',
    'unit',
    'profession',
    'slot',
    'degree',
    'status',
    'assigned_staff_id',
    'assigned_staff_name',
    'is_primary_unit',
    'unfilled_reason',
  ];

  const rows = assignments.map((a) => [
    a.id,
    a.requirement_id,
    a.date,
    a.endDate,
    a.shift_id,
    a.shift_name,
    a.start_time,
    a.end_time,
    a.unit,
    a.profession,
    a.slot,
    a.degree,
    a.status,
    a.assignedStaffId || '',
    a.assignedStaffName || '',
    a.isPrimaryUnit === null ? '' : a.isPrimaryUnit ? 'True' : 'False',
    a.unfilledReason || '',
  ]);

  const csvContent = [
    headers.map(escapeCsvField).join(','),
    ...rows.map((row) => row.map(escapeCsvField).join(',')),
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
