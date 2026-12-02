export const DEFAULT_ACTIVE_CITIES = ['Abu Dhabi', 'Dubai', 'Sharjah'];

export const DEFAULT_BOOKING_FORM_FIELDS = [
  { id: 'full_name', label: 'Full Name', required: true, enabled: true, locked: true },
  { id: 'contact_number', label: 'Contact Number', required: true, enabled: true, locked: true },
  { id: 'email', label: 'Email Address', required: false, enabled: true, locked: false },
  { id: 'service', label: 'Service Selection', required: true, enabled: true, locked: true },
  { id: 'preferred_date', label: 'Preferred Date', required: true, enabled: true, locked: true },
  {
    id: 'preferred_time',
    label: 'Preferred Time',
    required: true,
    enabled: true,
    locked: false,
    enabledLocked: true,
  },
  { id: 'address', label: 'Service Address', required: true, enabled: true, locked: false },
  {
    id: 'notes',
    label: 'Special Notes / Instructions',
    required: false,
    enabled: true,
    locked: false,
  },
  {
    id: 'number_of_rooms',
    label: 'Number of Rooms',
    required: false,
    enabled: false,
    locked: false,
  },
  { id: 'promo_code', label: 'Promo Code', required: false, enabled: false, locked: false },
];

export function parseActiveCities(raw, fallback = DEFAULT_ACTIVE_CITIES) {
  if (!raw || typeof raw !== 'string') return [...fallback];
  const seen = new Set();
  const parsed = [];
  for (const part of raw.split(',')) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parsed.push(clean);
  }
  return parsed.length > 0 ? parsed : [...fallback];
}

export function parseBookingFormFields(raw) {
  let decoded = raw;
  if (typeof raw === 'string') {
    try {
      decoded = JSON.parse(raw);
    } catch {
      decoded = null;
    }
  }

  if (!Array.isArray(decoded)) {
    return DEFAULT_BOOKING_FORM_FIELDS.map((f) => ({ ...f }));
  }

  const byId = new Map();
  for (const item of decoded) {
    if (item && typeof item === 'object' && item.id) {
      byId.set(item.id, item);
    }
  }

  return DEFAULT_BOOKING_FORM_FIELDS.map((def) => {
    const saved = byId.get(def.id);
    const enabledLocked = Boolean(def.enabledLocked);
    if (!saved) return { ...def, enabledLocked };
    if (def.locked) {
      return { ...def, enabled: true, required: true, locked: true, enabledLocked: true };
    }
    const enabled = enabledLocked
      ? true
      : 'enabled' in saved
        ? Boolean(saved.enabled)
        : def.enabled;
    const required = enabled ? Boolean(saved.required) : false;
    return {
      ...def,
      enabled,
      required,
      locked: false,
      enabledLocked,
    };
  });
}

export function getBookingFieldMap(raw) {
  const fields = parseBookingFormFields(raw);
  const map = {};
  for (const f of fields) {
    map[f.id] = f;
  }
  return map;
}
