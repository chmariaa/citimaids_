import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatSystemDate,
  formatSystemTime,
  formatSystemDateTime,
  getItemsPerPage,
  isSettingEnabled,
  addDaysToYMD,
} from './formatters';
import { isRtlLanguage, translate } from './i18n';

describe('System Formatters & Localization Helpers', () => {
  it('formats currencies for AED, USD, and PHP cleanly', () => {
    expect(formatCurrency(250, { currency: 'AED' })).toBe('AED 250.00');
    expect(formatCurrency(250, { currency: 'USD' })).toBe('$250.00');
    expect(formatCurrency(1250.5, { currency: 'PHP' })).toBe('₱1,250.50');
    expect(formatCurrency(300, { currency: 'USD' }, { compact: true })).toBe('$300');
  });

  it('formats dates and times according to configured date_format and time_format', () => {
    expect(formatSystemDate('2026-12-05', { date_format: 'DD/MM/YYYY' })).toBe('05/12/2026');
    expect(formatSystemDate('2026-12-05', { date_format: 'MM/DD/YYYY' })).toBe('12/05/2026');
    expect(formatSystemDate('2026-12-05', { date_format: 'YYYY-MM-DD' })).toBe('2026-12-05');
    expect(formatSystemDate('2026-12-05', { date_format: 'MMM DD, YYYY' })).toBe('Dec 5, 2026');

    expect(formatSystemTime('2:30 PM', { time_format: '24h' })).toBe('14:30');
    expect(formatSystemTime('8:00 AM', { time_format: '24h' })).toBe('08:00');
    expect(formatSystemTime('14:30', { time_format: '12h' })).toBe('2:30 PM');

    expect(
      formatSystemDateTime('2026-12-05T10:15:00Z', {
        timezone: 'Asia/Dubai',
        date_format: 'YYYY-MM-DD',
        time_format: '24h',
      })
    ).toBe('2026-12-05, 14:15');
  });

  it('parses booleans, items_per_page, day offsets, and translations safely', () => {
    expect(isSettingEnabled('true', false)).toBe(true);
    expect(isSettingEnabled('false', true)).toBe(false);
    expect(isSettingEnabled(undefined, true)).toBe(true);

    expect(getItemsPerPage({ items_per_page: '25' }, 10)).toBe(25);
    expect(getItemsPerPage({}, 15)).toBe(15);

    expect(addDaysToYMD('2026-12-30', 3)).toBe('2027-01-02');
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('en')).toBe(false);
    expect(translate('fil', 'nav.bookNow')).toBe('Mag-book Ngayon');
  });
});
