// Shared color themes. Each scene reads the active theme so switching
// scenes keeps a consistent palette.
export const THEMES = [
  {
    name: 'ultraviolet',
    bg: [7, 7, 14],
    colors: ['#9d8cff', '#5ee7ff', '#ff7ad9', '#c8b8ff', '#6a5cff'],
    accent: '#9d8cff',
  },
  {
    name: 'ember',
    bg: [13, 7, 6],
    colors: ['#ffb35c', '#ff6a3d', '#ffd9a0', '#ff3d68', '#ffe9c9'],
    accent: '#ff9a4d',
  },
  {
    name: 'lagoon',
    bg: [4, 12, 14],
    colors: ['#3df5c8', '#2fb9ff', '#b8fff1', '#1f7aff', '#7dffcb'],
    accent: '#3df5c8',
  },
  {
    name: 'mono',
    bg: [9, 9, 10],
    colors: ['#f2f0ea', '#b9b6ad', '#ffffff', '#8a877e', '#d8d5cc'],
    accent: '#f2f0ea',
  },
];

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);
