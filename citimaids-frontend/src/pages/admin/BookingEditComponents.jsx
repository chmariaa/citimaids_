import React, { useState, useEffect, useRef } from 'react';
import { brand, fonts, inputStyle } from './adminStyles';
import { useSettings } from '../../hooks/useSettings';

/**
 * Format phone number according to UAE standards:
 * - Abu Dhabi: Area code 2 (e.g., +971 2 XXX XXXX)
 * - Dubai: Area code 4 (e.g., +971 4 XXX XXXX)
 * - Sharjah / Ajman / UAQ: Area code 6 (e.g., +971 6 XXX XXXX)
 * - Al Ain: Area code 3 (e.g., +971 3 XXX XXXX)
 * - Ras Al Khaimah: Area code 7 (e.g., +971 7 XXX XXXX)
 * - Fujairah: Area code 9 (e.g., +971 9 XXX XXXX)
 * - Mobile: 50, 52, 54, 55, 56, 58 (e.g., +971 50 XXX XXXX)
 */
export function formatUAEPhone(value) {
  if (!value) return '';
  let digits = String(value).replace(/\D/g, '');

  // Strip international UAE prefix or leading zero for normalization
  if (digits.startsWith('971')) {
    digits = digits.slice(3);
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!digits) return '+971 ';

  const first = digits[0];

  // Landline area codes: 2, 3, 4, 6, 7, 9 (1 digit area code + 7 digits)
  if (['2', '3', '4', '6', '7', '9'].includes(first)) {
    const area = digits.slice(0, 1);
    const mid = digits.slice(1, 4);
    const rest = digits.slice(4, 8);
    let res = `+971 ${area}`;
    if (mid) res += ` ${mid}`;
    if (rest) res += ` ${rest}`;
    return res;
  }

  // Mobile prefixes: 50, 52, 54, 55, 56, 58 (2 digits + 7 digits)
  if (first === '5') {
    const mob = digits.slice(0, 2);
    const mid = digits.slice(2, 5);
    const rest = digits.slice(5, 9);
    let res = `+971 ${mob}`;
    if (mid) res += ` ${mid}`;
    if (rest) res += ` ${rest}`;
    return res;
  }

  // Fallback progressive formatting
  const p1 = digits.slice(0, 2);
  const p2 = digits.slice(2, 5);
  const p3 = digits.slice(5, 9);
  let res = `+971 ${p1}`;
  if (p2) res += ` ${p2}`;
  if (p3) res += ` ${p3}`;
  return res;
}

/**
 * Auto-append @gmail.com if no domain was specified
 */
export function autoCompleteGmail(email) {
  if (!email) return '';
  const trimmed = email.trim();
  if (!trimmed) return '';
  if (!trimmed.includes('@')) {
    return `${trimmed}@gmail.com`;
  }
  if (trimmed.endsWith('@')) {
    return `${trimmed}gmail.com`;
  }
  return trimmed;
}

/**
 * Extract only the customer-typed access note from structured notes string
 */
export function extractCustomerNote(rawNotes) {
  if (!rawNotes) return '';
  // Match "Notes: <customer text>"
  const match = rawNotes.match(/\|\s*Notes:\s*(.*)$/i);
  if (match) {
    const note = match[1].trim();
    return note.toLowerCase() === 'none' ? '' : note;
  }
  // If note has structured prefixes without Notes: part
  if (rawNotes.startsWith('Property:') || rawNotes.startsWith('Slot:') || rawNotes.startsWith('Time:')) {
    return '';
  }
  return rawNotes.trim();
}

/**
 * Extract metadata prefix (e.g. Property: ..., Est: ...) from structured notes
 */
export function extractMetadataPrefix(rawNotes) {
  if (!rawNotes || !rawNotes.startsWith('Property:')) return '';
  const parts = rawNotes.split(' | ');
  const kept = parts.filter((p) => !p.startsWith('Time:') && !p.startsWith('Notes:'));
  return kept.join(' | ');
}

/**
 * Extract preferred time string from booking or notes (e.g. "2:00 PM")
 */
export function extractBookingTime(booking) {
  if (booking?.preferred_time) return booking.preferred_time;
  if (booking?.time) return booking.time;
  if (booking?.notes) {
    const match = booking.notes.match(/Time:\s*([0-9:AMPamp\s]+?)(?:\s*\||$)/i);
    if (match) return match[1].trim();
    const slotMatch = booking.notes.match(/Slot:\s*([^|]+)/i);
    if (slotMatch) return slotMatch[1].trim();
  }
  return '02:00 PM';
}

/**
 * Custom Dropdown Select Component
 * - Functional chevron icon on the right
 * - Double press or re-clicking toggle-closes the dropdown
 * - Outside click closes
 * - Animated rotating chevron
 */
export function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option...',
  style = {},
  required = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => String(o.value) === String(value));
  const displayText = selectedOption ? selectedOption.label : placeholder;

  const toggleDropdown = () => {
    setIsOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', ...style }}>
      {/* Hidden input for HTML form validation */}
      {required && (
        <input
          type="text"
          value={value || ''}
          required={required}
          onChange={() => {}}
          style={{
            position: 'absolute',
            opacity: 0,
            width: 1,
            height: 1,
            pointerEvents: 'none',
          }}
          tabIndex={-1}
        />
      )}

      {/* Main trigger button */}
      <button
        type="button"
        onClick={toggleDropdown}
        style={{
          ...inputStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          textAlign: 'left',
          cursor: 'pointer',
          background: '#fff',
          borderColor: isOpen ? brand.royal : brand.border,
          boxShadow: isOpen ? '0 0 0 3px rgba(30, 58, 138, 0.12)' : 'none',
          transition: 'all 0.15s ease',
          userSelect: 'none',
          paddingRight: 12,
        }}
      >
        <span
          style={{
            color: selectedOption ? brand.navy : '#94a3b8',
            fontSize: 13.5,
            fontWeight: selectedOption ? 600 : 400,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {displayText}
        </span>

        {/* Functional animated chevron icon */}
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 20,
            height: 20,
            color: '#64748b',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            flexShrink: 0,
            marginLeft: 8,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            background: '#ffffff',
            borderRadius: 12,
            border: `1px solid ${brand.border}`,
            boxShadow: '0 10px 25px -5px rgba(10, 35, 66, 0.12), 0 8px 10px -6px rgba(10, 35, 66, 0.08)',
            zIndex: 1000,
            maxHeight: 220,
            overflowY: 'auto',
            padding: 4,
          }}
        >
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: isSelected ? 700 : 500,
                  color: isSelected ? brand.royal : brand.navy,
                  background: isSelected ? '#eff6ff' : 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'background 0.12s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = 'transparent';
                }}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={brand.royal} strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Inline Custom Time Input Component (NO second window popup!)
 * - Single appointment time (no "From" / "To" ranges)
 * - [ Hour ] : [ Minute ] [ AM / PM ] (AM/PM shown only for 12-hour format)
 * - Limits hour to 12 if 12-hour format, 24 if 24-hour format
 * - Fully functional 2-digit typing for minutes and hours
 */
export function CustomTimePicker({ value, onChange, is12Hour: propIs12Hour }) {
  const { settings } = useSettings();
  const is12Hour =
    propIs12Hour !== undefined ? propIs12Hour : (settings?.time_format || '12h') !== '24h';

  const minuteRef = useRef(null);
  const isFocusedRef = useRef(false);
  const [isFocused, setIsFocused] = useState(false);

  // Parse time string like "02:00 PM" or "14:30"
  const parseTime = (timeStr, is12) => {
    let hour = is12 ? '02' : '14';
    let minute = '00';
    let period = 'PM';

    if (timeStr) {
      const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
      if (match) {
        let h = parseInt(match[1], 10);
        minute = match[2];
        const p = match[3] ? match[3].toUpperCase() : null;

        if (is12) {
          if (p) {
            period = p;
            if (h === 0) h = 12;
            if (h > 12) h = 12;
          } else {
            // Convert 24h number to 12h
            if (h >= 12) {
              period = 'PM';
              if (h > 12) h -= 12;
            } else {
              period = 'AM';
              if (h === 0) h = 12;
            }
          }
          hour = h.toString().padStart(2, '0');
        } else {
          // 24h format
          if (p === 'PM' && h < 12) h += 12;
          if (p === 'AM' && h === 12) h = 0;
          if (h > 23) h = 23;
          hour = h.toString().padStart(2, '0');
          period = '';
        }
      }
    }
    return { hour, minute, period };
  };

  const parsed = parseTime(value, is12Hour);
  const [hour, setHour] = useState(parsed.hour);
  const [minute, setMinute] = useState(parsed.minute);
  const [period, setPeriod] = useState(parsed.period);

  useEffect(() => {
    if (isFocusedRef.current) return;
    const p = parseTime(value, is12Hour);
    setHour(p.hour);
    setMinute(p.minute);
    setPeriod(p.period);
  }, [value, is12Hour]);

  const updateParent = (h, m, p) => {
    const minH = is12Hour ? 1 : 0;
    const formattedHour = (parseInt(h, 10) || minH).toString().padStart(2, '0');
    const formattedMinute = (parseInt(m, 10) || 0).toString().padStart(2, '0');
    if (is12Hour) {
      onChange(`${formattedHour}:${formattedMinute} ${p || 'AM'}`);
    } else {
      onChange(`${formattedHour}:${formattedMinute}`);
    }
  };

  const handleHour = (e) => {
    let raw = e.target.value.replace(/\D/g, '');
    if (raw.length > 2) {
      raw = raw.slice(-2);
    }
    const maxHour = is12Hour ? 12 : 23;
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > maxHour) {
      raw = String(maxHour);
    }
    setHour(raw);

    if (raw.length === 2) {
      updateParent(raw, minute || '00', period);
      minuteRef.current?.focus();
      minuteRef.current?.select();
    } else if (raw.length === 1) {
      const digit = parseInt(raw, 10);
      const threshold = is12Hour ? 1 : 2;
      if (digit > threshold) {
        const padded = raw.padStart(2, '0');
        setHour(padded);
        updateParent(padded, minute || '00', period);
        minuteRef.current?.focus();
        minuteRef.current?.select();
      }
    }
  };

  const handleHourBlur = () => {
    let h = hour ? hour.trim() : '';
    if (!h) {
      h = is12Hour ? '09' : '09';
    } else {
      let num = parseInt(h, 10);
      if (isNaN(num)) num = is12Hour ? 9 : 9;
      if (is12Hour) {
        if (num < 1) num = 12;
        if (num > 12) num = 12;
      } else {
        if (num < 0) num = 0;
        if (num > 23) num = 23;
      }
      h = num.toString().padStart(2, '0');
    }
    setHour(h);
    updateParent(h, minute || '00', period);
  };

  const handleMinute = (e) => {
    let raw = e.target.value.replace(/\D/g, '');
    if (raw.length > 2) {
      raw = raw.slice(-2);
    }
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > 59) {
      raw = '59';
    }
    setMinute(raw);

    if (raw.length === 2) {
      updateParent(hour || (is12Hour ? '09' : '09'), raw, period);
    }
  };

  const handleMinuteBlur = () => {
    let m = minute ? minute.trim() : '';
    if (!m) {
      m = '00';
    } else {
      let num = parseInt(m, 10);
      if (isNaN(num)) num = 0;
      if (num < 0) num = 0;
      if (num > 59) num = 59;
      m = num.toString().padStart(2, '0');
    }
    setMinute(m);
    updateParent(hour || (is12Hour ? '09' : '09'), m, period);
  };

  const handlePeriod = (newPeriod) => {
    setPeriod(newPeriod);
    updateParent(hour, minute, newPeriod);
  };

  return (
    <div
      onFocus={() => {
        isFocusedRef.current = true;
        setIsFocused(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          isFocusedRef.current = false;
          setIsFocused(false);
        }
      }}
      style={{
        height: 48,
        boxSizing: 'border-box',
        background: brand.softBg,
        border: isFocused ? `1.5px solid ${brand.royal}` : `1.5px solid ${brand.border}`,
        boxShadow: isFocused ? '0 0 0 3px rgba(37, 99, 235, 0.08)' : 'none',
        borderRadius: 12,
        padding: '0 12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        transition: 'all 0.15s ease',
      }}
    >
      {/* Compact Inline Controls - [ 04 ] : [ 30 ] */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {/* Hour input */}
        <input
          type="text"
          inputMode="numeric"
          placeholder={is12Hour ? '02' : '14'}
          value={hour}
          onChange={handleHour}
          onBlur={handleHourBlur}
          onFocus={(e) => e.target.select()}
          style={{
            width: 36,
            height: 32,
            textAlign: 'center',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            fontSize: 13.5,
            fontWeight: 600,
            color: '#1e293b',
            outline: 'none',
            fontFamily: fonts.heading,
            padding: 0,
            boxSizing: 'border-box',
          }}
        />

        {/* Colon */}
        <span
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: '#64748b',
            userSelect: 'none',
            padding: '0 1px',
          }}
        >
          :
        </span>

        {/* Minute input */}
        <input
          ref={minuteRef}
          type="text"
          inputMode="numeric"
          placeholder="00"
          value={minute}
          onChange={handleMinute}
          onBlur={handleMinuteBlur}
          onFocus={(e) => e.target.select()}
          style={{
            width: 36,
            height: 32,
            textAlign: 'center',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            fontSize: 13.5,
            fontWeight: 600,
            color: '#1e293b',
            outline: 'none',
            fontFamily: fonts.heading,
            padding: 0,
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Compact horizontal [ AM | PM ] pill toggle on the right (12-hour format only) */}
      {is12Hour && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: '#f1f5f9',
            borderRadius: 8,
            padding: 2,
            border: '1px solid #e2e8f0',
            gap: 2,
          }}
        >
          <button
            type="button"
            onClick={() => handlePeriod('AM')}
            style={{
              padding: '4px 8px',
              border: 'none',
              borderRadius: 6,
              background: period === 'AM' ? '#ffffff' : 'transparent',
              color: period === 'AM' ? '#1e3a8a' : '#64748b',
              boxShadow: period === 'AM' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              fontSize: 11,
              fontWeight: period === 'AM' ? 700 : 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              fontFamily: fonts.heading,
              lineHeight: 1,
            }}
          >
            AM
          </button>
          <button
            type="button"
            onClick={() => handlePeriod('PM')}
            style={{
              padding: '4px 8px',
              border: 'none',
              borderRadius: 6,
              background: period === 'PM' ? '#ffffff' : 'transparent',
              color: period === 'PM' ? '#1e3a8a' : '#64748b',
              boxShadow: period === 'PM' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              fontSize: 11,
              fontWeight: period === 'PM' ? 700 : 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              fontFamily: fonts.heading,
              lineHeight: 1,
            }}
          >
            PM
          </button>
        </div>
      )}
    </div>
  );
}
