export const formatUAEPhone = (value) => {
  if (!value) return '';

  // Allow users to delete the prefix completely
  if (['+', '+9', '+97', '+971', '+971 '].includes(value)) {
    return value;
  }

  let cleaned = value.replace(/[^\d+]/g, '');
  if (cleaned === '' || cleaned === '+') return cleaned;

  // Auto-prefix
  if (cleaned.startsWith('0')) {
    cleaned = '+971' + cleaned.substring(1);
  } else if (cleaned.startsWith('971')) {
    cleaned = '+' + cleaned;
  } else if (!cleaned.startsWith('+')) {
    cleaned = '+971' + cleaned;
  } else if (cleaned.startsWith('+') && !cleaned.startsWith('+971')) {
    // If they typed +something else, force +971
    cleaned = '+971' + cleaned.substring(1);
  }

  let digits = cleaned.substring(4);
  digits = digits.substring(0, 9);

  let formatted = '+971';
  if (digits.length > 0) {
    formatted += ' ' + digits.substring(0, 2);
  }
  if (digits.length > 2) {
    formatted += ' ' + digits.substring(2, 5);
  }
  if (digits.length > 5) {
    formatted += ' ' + digits.substring(5, 9);
  }

  return formatted.trim();
};

const CURRENCY_CONFIG = {
  AED: { code: 'AED', symbol: 'AED', space: true },
  USD: { code: 'USD', symbol: '$', space: false },
  PHP: { code: 'PHP', symbol: '₱', space: false },
};

export function isSettingEnabled(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return defaultValue;
}

export function getCurrencyMeta(currencyCode = 'AED') {
  const key = String(currencyCode || 'AED')
    .trim()
    .toUpperCase();
  return CURRENCY_CONFIG[key] || CURRENCY_CONFIG.AED;
}

export function formatCurrency(amount, settingsOrCode = {}, options = {}) {
  const code =
    typeof settingsOrCode === 'string' ? settingsOrCode : settingsOrCode?.currency || 'AED';
  const meta = getCurrencyMeta(code);
  const num = Number(amount ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const fractionDigits = options.compact && Number.isInteger(safeNum) ? 0 : (options.decimals ?? 2);
  const formattedNumber = safeNum.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

  return meta.space ? `${meta.symbol} ${formattedNumber}` : `${meta.symbol}${formattedNumber}`;
}

export function getItemsPerPage(settings = {}, fallback = 10) {
  const parsed = Number(settings?.items_per_page);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.max(1, Math.min(Math.round(parsed), 100));
}

export function addDaysToYMD(ymd, days) {
  if (!ymd || !Number.isFinite(Number(days))) return ymd;
  const parts = String(ymd)
    .slice(0, 10)
    .split('-')
    .map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return ymd;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Number(days)));
  return dt.toISOString().slice(0, 10);
}

function getDateLocale(language) {
  if (language === 'ar') return 'ar-AE';
  if (language === 'fil') return 'en-PH';
  return 'en-US';
}

function resolveTimezone(tz) {
  return tz || 'Asia/Dubai';
}

function extractParts(dateInput, timezone) {
  if (!dateInput) return null;
  if (typeof dateInput === 'string') {
    const dateOnlyMatch = dateInput.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      return {
        year: dateOnlyMatch[1],
        month: dateOnlyMatch[2],
        day: dateOnlyMatch[3],
        hour: null,
        minute: null,
        dateOnly: true,
      };
    }
  }

  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return null;

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: resolveTimezone(timezone),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const map = {};
    for (const { type, value } of formatter.formatToParts(dt)) {
      map[type] = value;
    }
    const hourNum = Number(map.hour) === 24 ? 0 : Number(map.hour);
    return {
      year: map.year,
      month: map.month,
      day: map.day,
      hour: String(hourNum).padStart(2, '0'),
      minute: map.minute,
      dateOnly: false,
      dateObj: dt,
    };
  } catch {
    return {
      year: String(dt.getFullYear()),
      month: String(dt.getMonth() + 1).padStart(2, '0'),
      day: String(dt.getDate()).padStart(2, '0'),
      hour: String(dt.getHours()).padStart(2, '0'),
      minute: String(dt.getMinutes()).padStart(2, '0'),
      dateOnly: false,
      dateObj: dt,
    };
  }
}

export function formatSystemDate(dateInput, settings = {}, options = {}) {
  if (!dateInput) return '—';
  const parts = extractParts(dateInput, settings?.timezone);
  if (!parts) return String(dateInput);

  const dateFormat = settings?.date_format || 'MMM DD, YYYY';
  if (dateFormat === 'DD/MM/YYYY') {
    return `${parts.day}/${parts.month}/${parts.year}`;
  }
  if (dateFormat === 'MM/DD/YYYY') {
    return `${parts.month}/${parts.day}/${parts.year}`;
  }
  if (dateFormat === 'YYYY-MM-DD') {
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  const dt = new Date(
    Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12, 0, 0)
  );
  const fmtOptions = {
    timeZone: 'UTC',
    month: options.longMonth ? 'long' : 'short',
    day: 'numeric',
    year: 'numeric',
  };
  if (options.includeWeekday) {
    fmtOptions.weekday = 'long';
  }
  return new Intl.DateTimeFormat(getDateLocale(settings?.language), fmtOptions).format(dt);
}

export function formatSystemTime(timeInput, settings = {}) {
  if (!timeInput) return '—';
  const timeFormat = settings?.time_format === '24h' ? '24h' : '12h';

  let hours = null;
  let minutes = null;

  if (typeof timeInput === 'string') {
    const trimmed = timeInput.trim();
    const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (m12) {
      hours = parseInt(m12[1], 10);
      minutes = parseInt(m12[2], 10);
      const period = m12[3].toUpperCase();
      if (period === 'PM' && hours < 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
    } else if (m24) {
      hours = parseInt(m24[1], 10);
      minutes = parseInt(m24[2], 10);
    }
  }

  if (hours === null || minutes === null) {
    const parts = extractParts(timeInput, settings?.timezone);
    if (!parts || parts.hour === null) return String(timeInput);
    hours = parseInt(parts.hour, 10);
    minutes = parseInt(parts.minute, 10);
  }

  if (timeFormat === '24h') {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function formatSystemDateTime(dateInput, settings = {}) {
  if (!dateInput) return '—';
  const datePart = formatSystemDate(dateInput, settings);
  const timePart = formatSystemTime(dateInput, settings);
  if (timePart === '—') return datePart;
  return `${datePart}, ${timePart}`;
}
