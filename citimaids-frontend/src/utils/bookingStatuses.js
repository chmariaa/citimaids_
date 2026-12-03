export const BOOKING_STATUS_KEYS = ['pending', 'confirmed', 'completed', 'cancelled'];

export const DEFAULT_BOOKING_STATUSES = [
  {
    key: 'pending',
    label: 'Pending',
    color: '#f59e0b',
    description: 'Awaiting admin review',
  },
  {
    key: 'confirmed',
    label: 'Confirmed',
    color: '#3b82f6',
    description: 'Booking is confirmed',
  },
  {
    key: 'completed',
    label: 'Completed',
    color: '#10b981',
    description: 'Service has been completed',
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    color: '#ef4444',
    description: 'Booking was cancelled',
  },
];

// Curated high-contrast palettes for the 4 default hex values
const PRESET_COLOR_PALETTES = {
  '#f59e0b': {
    color: '#b45309',
    bg: '#fef3c7',
    border: '#fde68a',
    dot: '#d97706',
    activeBg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    activeBorder: '#d97706',
    shadow: 'rgba(217, 119, 6, 0.35)',
    shadowHover: 'rgba(217, 119, 6, 0.45)',
    hoverBg: '#fffbeb',
    hoverBorder: '#f59e0b',
    hoverText: '#92400e',
    hoverSubText: '#b45309',
    hoverDot: '#d97706',
  },
  '#3b82f6': {
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    dot: '#2563eb',
    activeBg: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
    activeBorder: '#1d4ed8',
    shadow: 'rgba(37, 99, 235, 0.35)',
    shadowHover: 'rgba(37, 99, 235, 0.45)',
    hoverBg: '#eff6ff',
    hoverBorder: '#3b82f6',
    hoverText: '#1e40af',
    hoverSubText: '#2563eb',
    hoverDot: '#2563eb',
  },
  '#10b981': {
    color: '#166534',
    bg: '#f0fdf4',
    border: '#dcfce7',
    dot: '#16a34a',
    activeBg: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    activeBorder: '#047857',
    shadow: 'rgba(5, 150, 105, 0.35)',
    shadowHover: 'rgba(5, 150, 105, 0.45)',
    hoverBg: '#ecfdf5',
    hoverBorder: '#10b981',
    hoverText: '#065f46',
    hoverSubText: '#059669',
    hoverDot: '#059669',
  },
  '#ef4444': {
    color: '#991b1b',
    bg: '#fef2f2',
    border: '#fecaca',
    dot: '#dc2626',
    activeBg: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    activeBorder: '#b91c1c',
    shadow: 'rgba(220, 38, 38, 0.35)',
    shadowHover: 'rgba(220, 38, 38, 0.45)',
    hoverBg: '#fef2f2',
    hoverBorder: '#ef4444',
    hoverText: '#991b1b',
    hoverSubText: '#dc2626',
    hoverDot: '#dc2626',
  },
};

function normalizeHex(hex, fallback = '#3b82f6') {
  if (typeof hex !== 'string') return fallback;
  const trimmed = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
}

function hexToRgb(hex) {
  const norm = normalizeHex(hex);
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function mixHex(hexA, hexB, ratioB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const ratioA = 1 - ratioB;
  return rgbToHex(
    a.r * ratioA + b.r * ratioB,
    a.g * ratioA + b.g * ratioB,
    a.b * ratioA + b.b * ratioB
  );
}

/**
 * Derive an accessible pill + button theme palette from any hex color.
 */
export function buildStatusPalette(hex) {
  const normalized = normalizeHex(hex);
  if (PRESET_COLOR_PALETTES[normalized]) {
    return PRESET_COLOR_PALETTES[normalized];
  }

  const { r, g, b } = hexToRgb(normalized);
  const bg = mixHex(normalized, '#ffffff', 0.88);
  const border = mixHex(normalized, '#ffffff', 0.65);
  const darker = mixHex(normalized, '#000000', 0.25);
  const richest = mixHex(normalized, '#000000', 0.35);

  return {
    color: richest,
    bg,
    border,
    dot: normalized,
    activeBg: `linear-gradient(135deg, ${normalized} 0%, ${darker} 100%)`,
    activeBorder: darker,
    shadow: `rgba(${r}, ${g}, ${b}, 0.35)`,
    shadowHover: `rgba(${r}, ${g}, ${b}, 0.45)`,
    hoverBg: mixHex(normalized, '#ffffff', 0.92),
    hoverBorder: normalized,
    hoverText: richest,
    hoverSubText: darker,
    hoverDot: normalized,
  };
}

/**
 * Parse `settings.booking_statuses` (JSON string or array) into normalized 4-status array.
 */
export function parseBookingStatuses(raw) {
  let parsed = null;
  if (Array.isArray(raw)) {
    parsed = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const json = JSON.parse(raw);
      if (Array.isArray(json)) parsed = json;
    } catch {
      parsed = null;
    }
  }

  return DEFAULT_BOOKING_STATUSES.map((def, idx) => {
    const match = Array.isArray(parsed)
      ? parsed.find((item) => item && (item.key === def.key || item.id === idx + 1))
      : null;

    return {
      key: def.key,
      label:
        typeof match?.label === 'string' && match.label.trim() ? match.label.trim() : def.label,
      color: normalizeHex(match?.color, def.color),
      description:
        typeof match?.description === 'string' && match.description.trim()
          ? match.description.trim()
          : def.description,
    };
  });
}

/**
 * Return keyed map { pending, confirmed, completed, cancelled } with label, description, hex, and palette.
 */
export function getBookingStatusMap(raw) {
  const list = parseBookingStatuses(raw);
  const map = {};
  for (const item of list) {
    const palette = buildStatusPalette(item.color);
    map[item.key] = {
      ...palette,
      key: item.key,
      label: item.label,
      subtitle: item.description,
      description: item.description,
      hex: item.color,
    };
  }
  return map;
}
