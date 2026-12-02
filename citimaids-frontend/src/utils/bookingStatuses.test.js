import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BOOKING_STATUSES,
  buildStatusPalette,
  getBookingStatusMap,
  parseBookingStatuses,
} from './bookingStatuses';

describe('bookingStatuses utility', () => {
  it('returns default 4 statuses when input is empty or invalid', () => {
    expect(parseBookingStatuses(null)).toEqual(DEFAULT_BOOKING_STATUSES);
    expect(parseBookingStatuses('{invalid-json')).toEqual(DEFAULT_BOOKING_STATUSES);
  });

  it('parses custom JSON statuses including legacy id-based entries', () => {
    const raw = JSON.stringify([
      { id: 1, label: 'New Inquiry', color: '#8b5cf6', description: 'Needs dispatch' },
      { key: 'completed', label: 'Done', color: '#0ea5e9', description: 'Finished' },
    ]);

    const parsed = parseBookingStatuses(raw);
    expect(parsed[0]).toEqual({
      key: 'pending',
      label: 'New Inquiry',
      color: '#8b5cf6',
      description: 'Needs dispatch',
    });
    expect(parsed[2]).toEqual({
      key: 'completed',
      label: 'Done',
      color: '#0ea5e9',
      description: 'Finished',
    });
    expect(parsed[1].label).toBe('Confirmed');
  });

  it('derives accessible badge and gradient palettes for custom hex colors', () => {
    const palette = buildStatusPalette('#8b5cf6');
    expect(palette.dot).toBe('#8b5cf6');
    expect(palette.bg).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette.activeBg).toContain('linear-gradient');

    const map = getBookingStatusMap(
      JSON.stringify([
        { key: 'pending', label: 'Queued', color: '#8b5cf6', description: 'In queue' },
      ])
    );
    expect(map.pending.label).toBe('Queued');
    expect(map.pending.subtitle).toBe('In queue');
    expect(map.pending.dot).toBe('#8b5cf6');
  });
});
