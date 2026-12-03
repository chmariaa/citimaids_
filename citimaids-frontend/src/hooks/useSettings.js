import { useState, useEffect } from 'react';
import api from '../api/axios';
import { DEFAULT_BOOKING_STATUSES } from '../utils/bookingStatuses';
import { DEFAULT_BOOKING_FORM_FIELDS } from '../utils/bookingForm';

const SETTINGS_UPDATED_EVENT = 'citimaids:settings-updated';

const DEFAULT_SETTINGS = {
  business_name: 'CitiMaids Cleaning Services',
  contact_number: '+971 52 634 9461',
  additional_number: '+971 58 175 3958',
  business_email: 'info@citi-maids.com',
  additional_email: 'citimaidsuae@gmail.com',
  business_address: 'Aljazeera Tower, Room 45, Hamdan St, Abu Dhabi, UAE',
  facebook_url: 'https://web.facebook.com/people/CitiMaids-Cleaning-Services/61550129471847/',
  tiktok_url: 'https://www.tiktok.com/@citimaids?_t=8pO7VCQjaUy&_r=1',
  description: 'Premier residential, commercial, and maintenance services across Abu Dhabi.',
  operating_hours_weekdays: 'Monday – Saturday: 7:00 AM – 9:00 PM',
  operating_hours_sunday: 'Sunday: 8:00 AM – 6:00 PM',
  response_time: 'under 15 minutes',
  homes_cleaned_base: '500',
  completed_cleanings_count: '504',
  booking_time_slots: '8:00 AM, 10:00 AM, 12:00 PM, 2:00 PM, 4:00 PM, 6:00 PM',
  booking_statuses: JSON.stringify(DEFAULT_BOOKING_STATUSES),
  booking_form_fields: JSON.stringify(DEFAULT_BOOKING_FORM_FIELDS),
  notification_preferences: JSON.stringify({
    email_new_booking: true,
    email_status_change: true,
    email_booking_reminder: false,
    sms_new_booking: false,
    sms_status_change: false,
    daily_digest: true,
    weekly_report: false,
    notify_client_on_confirm: true,
    notify_client_on_complete: true,
  }),
  active_cities: 'Abu Dhabi, Dubai, Sharjah',
  session_timeout_minutes: '60',
  timezone: 'Asia/Dubai',
  language: 'en',
  currency: 'AED',
  currency_symbol: 'AED',
  date_format: 'MMM DD, YYYY',
  time_format: '12h',
  items_per_page: '10',
  maintenance_mode: 'false',
  allow_registrations: 'true',
  max_bookings_per_day: '20',
  advance_booking_days: '60',
  min_advance_hours: '2',
};

let globalSettings = DEFAULT_SETTINGS;
let globalSettingsPromise = null;

export function clearSettingsCache() {
  globalSettings = DEFAULT_SETTINGS;
  globalSettingsPromise = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT));
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(globalSettings);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    const loadSettings = () => {
      if (!globalSettingsPromise) {
        globalSettingsPromise = api.get('/settings').then((res) => {
          const merged = { ...DEFAULT_SETTINGS, ...res.data };
          globalSettings = merged;
          return merged;
        });
      }

      globalSettingsPromise
        .then((data) => {
          if (!active) return;
          setSettings(data);
          setLoading(false);
        })
        .catch((err) => {
          console.warn('useSettings fetch error (using defaults):', err);
          if (!active) return;
          setError(err);
          setLoading(false);
          globalSettingsPromise = null;
        });
    };

    if (globalSettings === DEFAULT_SETTINGS) {
      loadSettings();
    }

    const onUpdated = () => loadSettings();
    if (typeof window !== 'undefined') {
      window.addEventListener(SETTINGS_UPDATED_EVENT, onUpdated);
    }

    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener(SETTINGS_UPDATED_EVENT, onUpdated);
      }
    };
  }, []);

  return { settings, loading, error };
}
