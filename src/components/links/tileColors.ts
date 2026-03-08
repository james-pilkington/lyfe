export const TILE_COLORS = [
  { bg: '#dbeafe', fg: '#1e40af' }, // blue
  { bg: '#dcfce7', fg: '#166534' }, // green
  { bg: '#fce7f3', fg: '#9d174d' }, // pink
  { bg: '#fef3c7', fg: '#92400e' }, // amber
  { bg: '#ede9fe', fg: '#5b21b6' }, // purple
  { bg: '#fee2e2', fg: '#991b1b' }, // red
  { bg: '#cffafe', fg: '#164e63' }, // cyan
  { bg: '#fef9c3', fg: '#854d0e' }, // yellow
  { bg: '#f3e8ff', fg: '#6b21a8' }, // violet
  { bg: '#d1fae5', fg: '#065f46' }, // emerald
];

export function getTileColor(title: string): { bg: string; fg: string } {
  const code = (title || ' ').toLowerCase().charCodeAt(0);
  return TILE_COLORS[code % TILE_COLORS.length];
}
