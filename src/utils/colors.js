/**
 * Curated, muted, distinguishable color palette for graph coloring nodes.
 * Carefully selected to avoid neon/garish colors and remain legible
 * against the off-white healthcare dashboard canvas.
 */

const DOCTOR_PALETTE = [
  '#2E5A4C', '#4A7C6F', '#6B8F71', '#3E667A', '#5E7F94',
  '#7D6B8E', '#8F7062', '#B58954', '#5A7B68', '#4F6D6A',
  '#6E8A98', '#96747D', '#6D7F52', '#476A6F', '#7F7865',
];

const NURSE_PALETTE = [
  '#3A6B5C', '#528070', '#6D9B7B', '#4A7A8C', '#5E8FA0',
  '#7C9AA8', '#6B6E94', '#867CA1', '#997A8E', '#9C7E66',
  '#B59160', '#7D9266', '#4E7A65', '#3D6270', '#678478',
  '#8C8565', '#5C748A', '#7A687A', '#648C82', '#947462',
  '#527060', '#748E96', '#8E7D6D', '#4B6B7A', '#769173',
  '#6B7B8C', '#8F8096', '#5F8479', '#9E8570', '#4A7269',
];

export const UNFILLED_STYLE = {
  bg: '#FBF2F2',
  border: '#CD7777',
  text: '#8F3D3D',
  dot: '#CD7777',
};

export function buildStaffColorMap(staffList) {
  const map = new Map();
  let dIdx = 0;
  let nIdx = 0;

  const sorted = [...staffList].sort((a, b) => a.staff_id.localeCompare(b.staff_id));
  for (const member of sorted) {
    if (member.profession === 'Dokter') {
      map.set(member.staff_id, DOCTOR_PALETTE[dIdx % DOCTOR_PALETTE.length]);
      dIdx += 1;
    } else {
      map.set(member.staff_id, NURSE_PALETTE[nIdx % NURSE_PALETTE.length]);
      nIdx += 1;
    }
  }
  return map;
}

export function hexToRgba(hex, alpha = 1) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
