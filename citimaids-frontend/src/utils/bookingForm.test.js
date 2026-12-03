import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BOOKING_FORM_FIELDS,
  getBookingFieldMap,
  parseActiveCities,
  parseBookingFormFields,
} from './bookingForm';

describe('bookingForm Utilities', () => {
  it('parses active cities preserving custom territories without duplicates', () => {
    expect(parseActiveCities('Abu Dhabi, Al Dhafra, dubai, Al Dhafra, Custom City')).toEqual([
      'Abu Dhabi',
      'Al Dhafra',
      'dubai',
      'Custom City',
    ]);
    expect(parseActiveCities('')).toEqual(['Abu Dhabi', 'Dubai', 'Sharjah']);
  });

  it('merges saved booking_form_fields with defaults and enforces locked/enabled invariants', () => {
    const saved = JSON.stringify([
      { id: 'full_name', enabled: false, required: false }, // locked: stays true/true
      { id: 'email', enabled: true, required: true },
      { id: 'notes', enabled: false, required: true }, // disabled: required cleared to false
      { id: 'promo_code', enabled: true, required: true },
    ]);

    const parsed = parseBookingFormFields(saved);
    expect(parsed).toHaveLength(DEFAULT_BOOKING_FORM_FIELDS.length);

    const map = getBookingFieldMap(saved);
    expect(map.full_name.enabled).toBe(true);
    expect(map.full_name.required).toBe(true);
    expect(map.email.enabled).toBe(true);
    expect(map.email.required).toBe(true);
    expect(map.notes.enabled).toBe(false);
    expect(map.notes.required).toBe(false);
    expect(map.promo_code.enabled).toBe(true);
    expect(map.promo_code.required).toBe(true);
  });

  it('keeps preferred_time always enabled even when legacy config disabled it while preserving required setting', () => {
    const legacyOptional = JSON.stringify([
      { id: 'preferred_time', enabled: false, required: false },
    ]);
    const optionalField = parseBookingFormFields(legacyOptional).find(
      (field) => field.id === 'preferred_time'
    );
    expect(optionalField).toMatchObject({
      id: 'preferred_time',
      enabled: true,
      required: false,
      enabledLocked: true,
    });

    const legacyDisabledRequired = JSON.stringify([
      { id: 'preferred_time', enabled: false, required: true },
    ]);
    const requiredField = getBookingFieldMap(legacyDisabledRequired).preferred_time;
    expect(requiredField).toMatchObject({
      id: 'preferred_time',
      enabled: true,
      required: true,
      enabledLocked: true,
    });
  });
});
