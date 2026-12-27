import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { clearSettingsCache, useSettings } from '../../hooks/useSettings';
import api from '../../api/axios';
import {
  formatSystemDateTime,
  formatUAEPhone,
  getCurrencyMeta,
  isSettingEnabled,
} from '../../utils/formatters';
import {
  DEFAULT_BOOKING_STATUSES,
  buildStatusPalette,
  parseBookingStatuses,
} from '../../utils/bookingStatuses';
import {
  DEFAULT_ACTIVE_CITIES,
  DEFAULT_BOOKING_FORM_FIELDS,
  parseActiveCities,
  parseBookingFormFields,
} from '../../utils/bookingForm';
import AdminToast from '../../components/AdminToast';
import {
  brand,
  fonts,
  pageTitle,
  pageSubtitle,
  card,
  solidBtn as sharedSolidBtn,
  outlineBtn as sharedOutlineBtn,
  inputStyle as sharedInputStyle,
} from './adminStyles';

const TABS = [
  {
    id: 'general',
    label: 'General Settings',
    adminOnly: true,
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
        />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    id: 'profile',
    label: 'Profile Settings',
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
        />
      </svg>
    ),
  },
  {
    id: 'admins',
    label: 'Admin Accounts',
    adminOnly: true,
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
        />
      </svg>
    ),
  },
  {
    id: 'booking-status',
    label: 'Booking Statuses',
    adminOnly: true,
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
        />
      </svg>
    ),
  },
  {
    id: 'booking-form',
    label: 'Booking Form',
    adminOnly: true,
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
        />
      </svg>
    ),
  },
  {
    id: 'notifications',
    label: 'Notifications',
    adminOnly: true,
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
        />
      </svg>
    ),
  },
  {
    id: 'security',
    label: 'Security',
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
        />
      </svg>
    ),
  },
  {
    id: 'preferences',
    label: 'System Preferences',
    adminOnly: true,
    icon: (
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </svg>
    ),
  },
];

export default function Settings() {
  const { user } = useAuth();
  const { tab } = useParams();
  const navigate = useNavigate();
  const isStaff = user?.role === 'staff';
  const visibleTabs = isStaff ? TABS.filter((t) => !t.adminOnly) : TABS;
  const [activeTab, setActiveTab] = useState(tab || (isStaff ? 'profile' : 'general'));
  const [toast, setToast] = useState(null);

  const effectiveTab = visibleTabs.some((t) => t.id === activeTab)
    ? activeTab
    : visibleTabs[0]?.id || 'profile';

  const changeTab = (id) => {
    setActiveTab(id);
    navigate(`/admin/settings/${id}`, { replace: true });
  };

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="settings-scope" style={{ fontFamily: fonts.body }}>
      <style>{`
                .settings-scope input:not([type="color"]):not([type="checkbox"]):not([type="radio"]),
                .settings-scope select,
                .settings-scope textarea {
                    transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
                }
                .settings-scope input:not([type="color"]):not([type="checkbox"]):not([type="radio"]):hover:not(:disabled),
                .settings-scope select:hover:not(:disabled),
                .settings-scope textarea:hover:not(:disabled) {
                    border-color: #cbd5e1 !important;
                    background-color: #ffffff !important;
                }
                .settings-scope input:not([type="color"]):not([type="checkbox"]):not([type="radio"]):focus,
                .settings-scope select:focus,
                .settings-scope textarea:focus {
                    border-color: ${brand.royal} !important;
                    background-color: #ffffff !important;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12) !important;
                    outline: none !important;
                }
                .settings-input-wrap {
                    position: relative;
                    display: flex;
                    align-items: center;
                }
                .settings-input-icon {
                    position: absolute;
                    left: 13px;
                    color: #94a3b8;
                    display: inline-flex;
                    align-items: center;
                    pointer-events: none;
                    transition: color 0.18s ease;
                }
                .settings-input-wrap:focus-within .settings-input-icon {
                    color: ${brand.royal};
                }
                .settings-tab-btn {
                    transition: all 0.18s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .settings-tab-btn:not(.tab-active):hover {
                    background: #f1f5f9 !important;
                    color: ${brand.navy} !important;
                }
                .settings-tab-btn:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
                }
                .settings-btn-primary {
                    transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease !important;
                }
                .settings-btn-primary:hover:not(:disabled) {
                    transform: translateY(-1px);
                    box-shadow: 0 6px 18px rgba(10, 35, 66, 0.28) !important;
                    filter: brightness(1.06);
                }
                .settings-btn-primary:active:not(:disabled) {
                    transform: translateY(0);
                }
                .settings-btn-primary:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.3) !important;
                }
                .settings-btn-outline {
                    transition: all 0.16s ease !important;
                }
                .settings-btn-outline:hover:not(:disabled) {
                    border-color: #cbd5e1 !important;
                    background: #f8fafc !important;
                    color: ${brand.navy} !important;
                }
                .settings-btn-outline:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18) !important;
                }
                .settings-small-btn {
                    transition: all 0.15s ease !important;
                }
                .settings-small-btn:hover {
                    border-color: #93c5fd !important;
                    background: #eff6ff !important;
                    color: ${brand.royal} !important;
                    transform: translateY(-1px);
                }
                .settings-small-btn:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
                }
                .settings-notif-row {
                    transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
                }
                .settings-notif-row:hover {
                    border-color: #cbd5e1 !important;
                    box-shadow: 0 4px 12px rgba(10, 35, 66, 0.04);
                }
                .settings-toggle {
                    transition: background 0.2s ease, box-shadow 0.18s ease, filter 0.15s ease !important;
                }
                .settings-toggle:hover:not(:disabled) {
                    filter: brightness(0.95);
                }
                .settings-toggle:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
                }
                .settings-table-row {
                    transition: background-color 0.15s ease;
                }
                .settings-table-row:hover {
                    background-color: #f8fafc;
                }
                @media (max-width: 1024px) {
                    .settings-layout-grid {
                        grid-template-columns: 1fr !important;
                        gap: 16px !important;
                    }
                    .settings-subnav-sidebar {
                        display: flex !important;
                        flex-direction: row !important;
                        overflow-x: auto !important;
                        white-space: nowrap !important;
                        gap: 6px !important;
                        padding: 8px !important;
                        -webkit-overflow-scrolling: touch !important;
                    }
                    .settings-subnav-sidebar button {
                        width: auto !important;
                        flex-shrink: 0 !important;
                        margin-bottom: 0 !important;
                        padding: 9px 14px !important;
                    }
                }
                @media (max-width: 768px) {
                    .settings-form-row-4 {
                        grid-template-columns: repeat(2, 1fr) !important;
                    }
                    .settings-form-row-3 {
                        grid-template-columns: 1fr !important;
                    }
                    .settings-card-pad {
                        padding: 18px !important;
                    }
                }
                @media (max-width: 600px) {
                    .settings-form-row-4,
                    .settings-form-row-2 {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>

      <AdminToast toast={toast} />

      {/* Page Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={pageTitle}>Settings</h1>
        <p style={pageSubtitle}>Manage system settings and preferences</p>
      </div>

      {/* Layout */}
      <div
        className="settings-layout-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: '232px minmax(0, 1fr)',
          gap: 24,
          alignItems: 'start',
        }}
      >
        {/* Sidebar */}
        <div className="settings-subnav-sidebar" style={{ ...card, padding: 10 }}>
          {visibleTabs.map((t) => {
            const act = effectiveTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => changeTab(t.id)}
                className={`settings-tab-btn ${act ? 'tab-active' : ''}`}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '11px 14px',
                  border: 'none',
                  borderRadius: 12,
                  background: act
                    ? `linear-gradient(135deg, ${brand.navy}, ${brand.midBlue})`
                    : 'transparent',
                  color: act ? '#fff' : brand.navy,
                  boxShadow: act ? '0 4px 12px rgba(10,35,66,0.2)' : 'none',
                  cursor: 'pointer',
                  marginBottom: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    color: act ? brand.skyLight : '#64748b',
                  }}
                >
                  {t.icon}
                </span>
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: act ? 700 : 500,
                    color: act ? '#fff' : '#334155',
                  }}
                >
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div>
          {effectiveTab === 'general' && <GeneralSettings showToast={showToast} />}
          {effectiveTab === 'profile' && <ProfileSettings showToast={showToast} />}
          {effectiveTab === 'admins' && <AdminAccounts showToast={showToast} />}
          {effectiveTab === 'booking-status' && <BookingStatuses showToast={showToast} />}
          {effectiveTab === 'booking-form' && <BookingForm showToast={showToast} />}
          {effectiveTab === 'notifications' && <NotificationSettings showToast={showToast} />}
          {effectiveTab === 'security' && <SecuritySettings showToast={showToast} />}
          {effectiveTab === 'preferences' && <SystemPreferences showToast={showToast} />}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 1: General Settings                          */
/* ─────────────────────────────────────────────── */
const DEFAULT_GENERAL_FORM = {
  business_name: 'CitiMaids Cleaning Services LLC',
  contact_number: '+971 50 000 0000',
  additional_number: '',
  business_email: 'operations@citimaids.ae',
  additional_email: '',
  business_address: 'Al Reem Island, Abu Dhabi, United Arab Emirates',
  description: 'Luxury residential and commercial cleaning services tailored across Abu Dhabi.',
  operating_hours_weekdays: 'Monday – Saturday: 7:00 AM – 9:00 PM',
  operating_hours_sunday: 'Sunday: 8:00 AM – 6:00 PM',
  response_time: 'under 15 minutes',
  homes_cleaned_base: '500',
  facebook_url: 'https://web.facebook.com/people/CitiMaids-Cleaning-Services/61550129471847/',
  tiktok_url: 'https://www.tiktok.com/@citimaids?_t=8pO7VCQjaUy&_r=1',
};

function pickGeneralFields(source) {
  const next = { ...DEFAULT_GENERAL_FORM };
  for (const key of Object.keys(DEFAULT_GENERAL_FORM)) {
    if (source[key] !== undefined && source[key] !== null) {
      next[key] = String(source[key]);
    }
  }
  return next;
}

function GeneralSettings({ showToast }) {
  const [form, setForm] = useState(DEFAULT_GENERAL_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        if (res.data) {
          setForm(pickGeneralFields(res.data));
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', pickGeneralFields(form));
      clearSettingsCache();
      showToast('Settings saved successfully!');
    } catch {
      showToast('Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave}>
      <SettingsCard
        title="General Settings"
        subtitle="Update your business information and branding."
        icon={TABS[0].icon}
      >
        <SectionHeader icon={<BuildingIcon />}>BUSINESS INFORMATION</SectionHeader>
        <div
          className="settings-form-row-2"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}
        >
          <Field label="Business Name" htmlFor="gen-business-name">
            <IconInput icon={<BuildingIcon />}>
              <input
                id="gen-business-name"
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                style={iconInputStyle}
              />
            </IconInput>
          </Field>
          <Field label="Contact Number">
            <IconInput icon={<PhoneIcon />}>
              <input
                value={form.contact_number}
                onChange={(e) =>
                  setForm({ ...form, contact_number: formatUAEPhone(e.target.value) })
                }
                style={iconInputStyle}
              />
            </IconInput>
          </Field>
        </div>
        <div
          className="settings-form-row-2"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}
        >
          <Field label="Business Email">
            <IconInput icon={<MailIcon />}>
              <input
                type="email"
                value={form.business_email}
                onChange={(e) => setForm({ ...form, business_email: e.target.value })}
                style={iconInputStyle}
              />
            </IconInput>
          </Field>
          <Field label="Additional Number">
            <IconInput icon={<PhoneIcon />}>
              <input
                value={form.additional_number || ''}
                onChange={(e) =>
                  setForm({ ...form, additional_number: formatUAEPhone(e.target.value) })
                }
                style={iconInputStyle}
                placeholder="Optional"
              />
            </IconInput>
          </Field>
        </div>
        <div
          className="settings-form-row-2"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}
        >
          <Field label="Additional Email">
            <IconInput icon={<MailIcon />}>
              <input
                type="email"
                value={form.additional_email || ''}
                onChange={(e) => setForm({ ...form, additional_email: e.target.value })}
                style={iconInputStyle}
                placeholder="Optional"
              />
            </IconInput>
          </Field>
        </div>
        <div style={{ marginBottom: 16 }}>
          <Field label="Business Address">
            <IconInput icon={<MapPinIcon />}>
              <input
                value={form.business_address}
                onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                style={iconInputStyle}
              />
            </IconInput>
          </Field>
        </div>
        <div style={{ marginBottom: 24 }}>
          <Field label="Description">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
            />
          </Field>
        </div>

        <SectionHeader icon={<ClockIcon />}>SCHEDULE & MARKETING MILESTONES</SectionHeader>
        <div
          className="settings-form-row-2"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}
        >
          <Field label="Weekday Operating Hours">
            <input
              value={form.operating_hours_weekdays || ''}
              onChange={(e) => setForm({ ...form, operating_hours_weekdays: e.target.value })}
              style={inputStyle}
              placeholder="e.g. Monday – Saturday: 7:00 AM – 9:00 PM"
            />
          </Field>
          <Field label="Sunday / Weekend Operating Hours">
            <input
              value={form.operating_hours_sunday || ''}
              onChange={(e) => setForm({ ...form, operating_hours_sunday: e.target.value })}
              style={inputStyle}
              placeholder="e.g. Sunday: 8:00 AM – 6:00 PM"
            />
          </Field>
        </div>
        <div
          className="settings-form-row-2"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}
        >
          <Field label="Typical WhatsApp Response Time">
            <input
              value={form.response_time || ''}
              onChange={(e) => setForm({ ...form, response_time: e.target.value })}
              style={inputStyle}
              placeholder="e.g. under 15 minutes"
            />
          </Field>
          <Field label="Homes Cleaned Milestone Base (Automatic + live completed bookings)">
            <input
              type="number"
              min="0"
              value={form.homes_cleaned_base || ''}
              onChange={(e) => setForm({ ...form, homes_cleaned_base: e.target.value })}
              style={inputStyle}
              placeholder="e.g. 500"
            />
          </Field>
        </div>

        <SectionHeader icon={<GlobeIcon />}>SOCIAL MEDIA LINKS</SectionHeader>
        <div
          className="settings-form-row-2"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16,
            marginBottom: 8,
          }}
        >
          <Field label="Facebook Page URL" htmlFor="gen-facebook-url">
            <input
              id="gen-facebook-url"
              type="url"
              value={form.facebook_url || ''}
              onChange={(e) => setForm({ ...form, facebook_url: e.target.value })}
              style={inputStyle}
              placeholder="https://web.facebook.com/..."
            />
          </Field>
          <Field label="TikTok Profile URL" htmlFor="gen-tiktok-url">
            <input
              id="gen-tiktok-url"
              type="url"
              value={form.tiktok_url || ''}
              onChange={(e) => setForm({ ...form, tiktok_url: e.target.value })}
              style={inputStyle}
              placeholder="https://www.tiktok.com/@..."
            />
          </Field>
        </div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
          Localization (timezone, currency, date/time formats) and pagination defaults are managed
          under the System Preferences tab.
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
          <button type="submit" disabled={saving} className="settings-btn-primary" style={saveBtn}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </SettingsCard>
    </form>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 2: Profile Settings                          */
/* ─────────────────────────────────────────────── */
function ProfileSettings({ showToast }) {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [role, setRole] = useState(user?.role || 'Administrator');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((res) => {
        if (res.data) {
          setForm((prev) => ({
            ...prev,
            name: res.data.name || prev.name,
            email: res.data.email || prev.email,
          }));
          if (res.data.role) {
            setRole(res.data.role);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      showToast('Full name is required.', 'error');
      return;
    }
    if (!form.email.trim()) {
      showToast('Email address is required.', 'error');
      return;
    }

    const isChangingPassword = Boolean(
      form.new_password || form.current_password || form.confirm_password
    );

    if (isChangingPassword) {
      if (!form.current_password) {
        showToast('Please enter your current password.', 'error');
        return;
      }
      if (!form.new_password) {
        showToast('Please enter a new password.', 'error');
        return;
      }
      if (form.new_password.length < 6) {
        showToast('New password must be at least 6 characters.', 'error');
        return;
      }
      if (form.new_password !== form.confirm_password) {
        showToast('New passwords do not match.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      // 1. Update Profile (Name & Email)
      const profileRes = await api.put('/auth/profile', {
        name: form.name.trim(),
        email: form.email.trim(),
      });
      if (profileRes.data?.user && updateUser) {
        updateUser(profileRes.data.user);
      }

      // 2. Update Password if specified
      if (isChangingPassword) {
        await api.put('/auth/password', {
          current_password: form.current_password,
          new_password: form.new_password,
        });
        setForm((prev) => ({
          ...prev,
          current_password: '',
          new_password: '',
          confirm_password: '',
        }));
        showToast('Profile and password updated successfully!');
      } else {
        showToast('Profile updated successfully!');
      }
    } catch (err) {
      const msg =
        err.response?.data?.errors?.current_password?.[0] ||
        err.response?.data?.errors?.email?.[0] ||
        err.response?.data?.errors?.name?.[0] ||
        err.response?.data?.message ||
        'Failed to update profile.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const initials = form.name
    ? form.name
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AD';

  return (
    <form onSubmit={handleSave}>
      <SettingsCard
        icon={TABS[1].icon}
        title="Profile Settings"
        subtitle="Update your personal account credentials and password."
      >
        <SectionHeader icon={TABS[1].icon}>ACCOUNT INFORMATION</SectionHeader>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            marginBottom: 24,
            padding: '16px 20px',
            background: '#f8fafc',
            borderRadius: 10,
            border: '1px solid #e2e8f0',
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: '#3b82f6',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            {initials}
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#0A2342' }}>
              {form.name || 'Administrator'}
            </div>
            <div style={{ fontSize: 13, color: '#64748b' }}>{formatRoleLabel(role || 'staff')}</div>
          </div>
        </div>
        <div
          className="settings-form-row-2"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}
        >
          <Field label="Full Name" htmlFor="profile-name">
            <input
              id="profile-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              style={inputStyle}
              required
            />
          </Field>
          <Field label="Email Address" htmlFor="profile-email">
            <input
              id="profile-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              style={inputStyle}
              required
            />
          </Field>
        </div>

        <SectionHeader icon={TABS[6].icon}>CHANGE PASSWORD</SectionHeader>
        <div
          className="settings-form-row-3"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 8 }}
        >
          <Field label="Current Password" htmlFor="profile-current-password">
            <input
              id="profile-current-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={form.current_password}
              onChange={(e) => setForm({ ...form, current_password: e.target.value })}
              style={inputStyle}
            />
          </Field>
          <Field label="New Password" htmlFor="profile-new-password">
            <input
              id="profile-new-password"
              type="password"
              placeholder="••••••••"
              value={form.new_password}
              onChange={(e) => setForm({ ...form, new_password: e.target.value })}
              style={inputStyle}
            />
          </Field>
          <Field label="Confirm New Password" htmlFor="profile-confirm-password">
            <input
              id="profile-confirm-password"
              type="password"
              placeholder="••••••••"
              value={form.confirm_password}
              onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
              style={inputStyle}
            />
          </Field>
        </div>
        <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 24px' }}>
          Leave password fields blank to keep current password.
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" disabled={saving} className="settings-btn-primary" style={saveBtn}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </SettingsCard>
    </form>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 3: Admin Accounts                            */
/* ─────────────────────────────────────────────── */
const ROLE_OPTIONS = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'staff', label: 'Staff Member' },
];

function formatRoleLabel(role) {
  const found = ROLE_OPTIONS.find((r) => r.value === role);
  if (found) return found.label;
  if (!role) return 'Admin';
  return String(role)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getRoleBadgeStyle(role) {
  if (role === 'super_admin') {
    return { color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe' };
  }
  if (role === 'staff') {
    return { color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4' };
  }
  return { color: '#4338ca', background: '#eef2ff', border: '1px solid #c7d2fe' };
}

function formatLastLogin(timestamp, settings) {
  if (!timestamp) return 'Never logged in';
  const dt = new Date(timestamp);
  if (Number.isNaN(dt.getTime())) return 'Never logged in';
  if (settings) {
    return formatSystemDateTime(timestamp, settings);
  }
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function extractApiError(err, fallback) {
  const errors = err?.response?.data?.errors;
  if (errors && typeof errors === 'object') {
    const firstKey = Object.keys(errors)[0];
    if (firstKey && Array.isArray(errors[firstKey]) && errors[firstKey][0]) {
      return errors[firstKey][0];
    }
  }
  return err?.response?.data?.message || fallback;
}

function AdminAccounts({ showToast }) {
  const { user: currentUser, updateUser } = useAuth();
  const { settings } = useSettings();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [addModal, setAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    role: 'admin',
    status: 'active',
    password: '',
  });
  const [addSaving, setAddSaving] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    role: 'admin',
    status: 'active',
    password: '',
  });
  const [editSaving, setEditSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAdmins = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get('/admin/users');
      setAdmins(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setLoadError(extractApiError(err, 'Failed to load admin accounts.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get('/admin/users')
      .then((res) => {
        if (!active) return;
        setAdmins(Array.isArray(res.data) ? res.data : []);
        setLoadError('');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(extractApiError(err, 'Failed to load admin accounts.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.email.trim()) {
      showToast('Name and email are required.', 'error');
      return;
    }
    if (addForm.password.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }

    setAddSaving(true);
    try {
      const res = await api.post('/admin/users', {
        name: addForm.name.trim(),
        email: addForm.email.trim(),
        role: addForm.role,
        status: addForm.status,
        password: addForm.password,
      });
      setAdmins((prev) => [...prev, res.data]);
      setAddModal(false);
      setAddForm({ name: '', email: '', role: 'admin', status: 'active', password: '' });
      showToast('Admin account created successfully!');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to create admin account.'), 'error');
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (admin) => {
    setEditTarget(admin);
    setEditForm({
      name: admin.name || '',
      email: admin.email || '',
      role: admin.role || 'admin',
      status: admin.status || 'active',
      password: '',
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    if (!editForm.name.trim() || !editForm.email.trim()) {
      showToast('Name and email are required.', 'error');
      return;
    }
    if (editForm.password && editForm.password.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }

    const payload = {
      name: editForm.name.trim(),
      email: editForm.email.trim(),
      role: editForm.role,
      status: editForm.status,
    };
    if (editForm.password) {
      payload.password = editForm.password;
    }

    setEditSaving(true);
    try {
      const res = await api.put(`/admin/users/${editTarget.id}`, payload);
      const updated = res.data;
      setAdmins((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      if (currentUser?.id === updated.id && updateUser) {
        updateUser(updated);
      }
      setEditTarget(null);
      showToast('Admin account updated successfully!');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to update admin account.'), 'error');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/users/${deleteTarget.id}`);
      setAdmins((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast('Admin account deleted.');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to delete admin account.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {addModal && (
        <Overlay onClose={() => !addSaving && setAddModal(false)} title="Add Admin Account">
          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Full Name" required>
              <input
                required
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                placeholder="e.g. Support Staff"
                style={inputStyle}
              />
            </Field>
            <Field label="Email" required>
              <input
                required
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="e.g. staff@citimaids.com"
                style={inputStyle}
              />
            </Field>
            <div
              className="settings-form-row-2"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}
            >
              <Field label="Role">
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  value={addForm.status}
                  onChange={(e) => setAddForm({ ...addForm, status: e.target.value })}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            </div>
            <Field label="Password" required>
              <input
                required
                type="password"
                minLength={6}
                value={addForm.password}
                onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                placeholder="Minimum 6 characters"
                style={inputStyle}
              />
            </Field>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                disabled={addSaving}
                onClick={() => setAddModal(false)}
                className="settings-btn-outline"
                style={{ ...outlineBtn, flex: 1 }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addSaving}
                className="settings-btn-primary"
                style={{ ...saveBtn, flex: 1, opacity: addSaving ? 0.7 : 1 }}
              >
                {addSaving ? 'Creating...' : 'Add Account'}
              </button>
            </div>
          </form>
        </Overlay>
      )}

      {editTarget && (
        <Overlay onClose={() => !editSaving && setEditTarget(null)} title="Edit Admin Account">
          <form onSubmit={handleEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Full Name" required>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <Field label="Email" required>
              <input
                required
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                style={inputStyle}
              />
            </Field>
            <div
              className="settings-form-row-2"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}
            >
              <Field label="Role">
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  value={editForm.status}
                  disabled={currentUser?.id === editTarget.id}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  style={{
                    ...inputStyle,
                    cursor: currentUser?.id === editTarget.id ? 'not-allowed' : 'pointer',
                    opacity: currentUser?.id === editTarget.id ? 0.65 : 1,
                  }}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            </div>
            {currentUser?.id === editTarget.id && (
              <div style={{ fontSize: 11.5, color: '#64748b', marginTop: -6 }}>
                You cannot deactivate your currently signed-in account.
              </div>
            )}
            <Field label="New Password (Optional)">
              <input
                type="password"
                minLength={6}
                value={editForm.password}
                onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                placeholder="Leave blank to keep current password"
                style={inputStyle}
              />
            </Field>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditTarget(null)}
                className="settings-btn-outline"
                style={{ ...outlineBtn, flex: 1 }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="settings-btn-primary"
                style={{ ...saveBtn, flex: 1, opacity: editSaving ? 0.7 : 1 }}
              >
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Overlay>
      )}

      {deleteTarget && (
        <Overlay onClose={() => !deleting && setDeleteTarget(null)} title="Delete Admin Account?">
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 14px',
              }}
            >
              <svg
                width="20"
                height="20"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6M14 11v6M9 6V4h6v2" />
              </svg>
            </div>
            <p style={{ fontSize: 13.5, color: '#475569', margin: '0 0 20px', lineHeight: 1.5 }}>
              Are you sure you want to delete <strong>{deleteTarget.name}</strong> (
              {deleteTarget.email})? All active sessions for this account will be revoked.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="settings-btn-outline"
                style={{ ...outlineBtn, flex: 1 }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                style={{
                  ...saveBtn,
                  flex: 1,
                  background: '#dc2626',
                  boxShadow: '0 4px 14px rgba(220,38,38,0.25)',
                  opacity: deleting ? 0.7 : 1,
                }}
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      <SettingsCard
        icon={TABS[2].icon}
        title="Admin Accounts"
        subtitle="Manage administrator accounts and roles."
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>
            {loading
              ? 'Loading accounts...'
              : `${admins.length} administrator account${admins.length === 1 ? '' : 's'}`}
          </span>
          <button
            type="button"
            onClick={() => setAddModal(true)}
            className="settings-btn-primary"
            style={saveBtn}
          >
            + Add Admin
          </button>
        </div>

        {loadError ? (
          <div
            style={{
              padding: '20px',
              border: '1px solid #fecaca',
              borderRadius: 10,
              background: '#fef2f2',
              color: '#b91c1c',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              fontSize: 13.5,
            }}
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={fetchAdmins}
              className="settings-btn-outline"
              style={{ ...outlineBtn, padding: '7px 14px', fontSize: 12.5 }}
            >
              Retry
            </button>
          </div>
        ) : (
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <div style={{ minWidth: 660 }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.6fr 0.9fr 1.2fr 0.8fr 88px',
                    padding: '12px 20px',
                    background: '#fafbfc',
                    borderBottom: '1px solid #e2e8f0',
                  }}
                >
                  {['ADMIN', 'ROLE', 'LAST LOGIN', 'STATUS', 'ACTIONS'].map((h) => (
                    <span
                      key={h}
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#64748b',
                        textTransform: 'uppercase',
                        letterSpacing: 0.8,
                      }}
                    >
                      {h}
                    </span>
                  ))}
                </div>
                {loading ? (
                  <div
                    style={{
                      padding: '28px 20px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: 13,
                    }}
                  >
                    Loading administrator accounts...
                  </div>
                ) : admins.length === 0 ? (
                  <div
                    style={{
                      padding: '28px 20px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: 13,
                    }}
                  >
                    No administrator accounts found.
                  </div>
                ) : (
                  admins.map((admin, i) => {
                    const isSelf = currentUser?.id === admin.id;
                    const isActive = (admin.status || 'active') === 'active';
                    const roleStyle = getRoleBadgeStyle(admin.role);
                    const initials = (admin.name || 'AD')
                      .split(' ')
                      .filter(Boolean)
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <div
                        key={admin.id}
                        className="settings-table-row"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1.6fr 0.9fr 1.2fr 0.8fr 88px',
                          padding: '16px 20px',
                          borderBottom: i < admins.length - 1 ? '1px solid #f1f5f9' : 'none',
                          alignItems: 'center',
                        }}
                      >
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}
                        >
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: '50%',
                              background: i % 2 === 0 ? '#3b82f6' : '#8b5cf6',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 13,
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 14,
                                fontWeight: 600,
                                color: '#0A2342',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              <span
                                style={{
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {admin.name}
                              </span>
                              {isSelf && (
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    color: '#1d4ed8',
                                    background: '#dbeafe',
                                    padding: '1px 6px',
                                    borderRadius: 6,
                                    flexShrink: 0,
                                  }}
                                >
                                  You
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                color: '#94a3b8',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {admin.email}
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: roleStyle.color,
                            background: roleStyle.background,
                            border: roleStyle.border,
                            padding: '3px 10px',
                            borderRadius: 6,
                            width: 'fit-content',
                          }}
                        >
                          {formatRoleLabel(admin.role)}
                        </span>
                        <span style={{ fontSize: 12.5, color: '#64748b' }}>
                          {formatLastLogin(admin.last_login_at, settings)}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: isActive ? '#047857' : '#b91c1c',
                            background: isActive ? '#d1fae5' : '#fee2e2',
                            padding: '3px 10px',
                            borderRadius: 6,
                            width: 'fit-content',
                          }}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <SmallBtn
                            title="Edit"
                            onClick={() => openEdit(admin)}
                            icon={
                              <svg
                                width="13"
                                height="13"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                            }
                          />
                          {!isSelf && admins.length > 1 && (
                            <SmallBtn
                              title="Delete"
                              onClick={() => setDeleteTarget(admin)}
                              icon={
                                <svg
                                  width="13"
                                  height="13"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6l-1 14H6L5 6" />
                                  <path d="M10 11v6M14 11v6M9 6V4h6v2" />
                                </svg>
                              }
                            />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </SettingsCard>
    </div>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 4: Booking Statuses                          */
/* ─────────────────────────────────────────────── */
function BookingStatuses({ showToast }) {
  const [statuses, setStatuses] = useState(DEFAULT_BOOKING_STATUSES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/settings')
      .then((res) => {
        if (!active) return;
        if (res.data?.booking_statuses) {
          setStatuses(parseBookingStatuses(res.data.booking_statuses));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleFieldChange = (key, field, value) => {
    setStatuses((prev) => prev.map((s) => (s.key === key ? { ...s, [field]: value } : s)));
  };

  const handleReset = () => {
    setStatuses(DEFAULT_BOOKING_STATUSES);
    showToast('Reset to default booking statuses. Click Save Changes to apply.');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleaned = statuses.map((s, idx) => ({
      key: s.key,
      label: s.label.trim() || DEFAULT_BOOKING_STATUSES[idx].label,
      color: s.color || DEFAULT_BOOKING_STATUSES[idx].color,
      description: s.description.trim() || DEFAULT_BOOKING_STATUSES[idx].description,
    }));

    setSaving(true);
    try {
      await api.put('/settings', {
        booking_statuses: JSON.stringify(cleaned),
      });
      setStatuses(cleaned);
      clearSettingsCache();
      showToast('Booking statuses saved!');
    } catch {
      showToast('Failed to save booking statuses.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave}>
      <SettingsCard
        icon={TABS[3].icon}
        title="Booking Statuses"
        subtitle="Configure booking status labels, descriptions, and colors across the portal."
      >
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div
            style={{
              minWidth: 560,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              marginBottom: 24,
            }}
          >
            {loading ? (
              <div
                style={{
                  padding: '28px 16px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: 13,
                }}
              >
                Loading booking statuses...
              </div>
            ) : (
              statuses.map((s) => {
                const palette = buildStatusPalette(s.color);
                return (
                  <div
                    key={s.key}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '155px 1fr 1.2fr 125px',
                      gap: 14,
                      alignItems: 'center',
                      padding: '16px 20px',
                      border: '1px solid #e2e8f0',
                      borderRadius: 12,
                      borderLeft: `4px solid ${s.color}`,
                      background: '#fff',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 9999,
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: palette.bg,
                          color: palette.color,
                          border: `1px solid ${palette.border}`,
                          width: 'fit-content',
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: palette.dot,
                            flexShrink: 0,
                          }}
                        />
                        {s.label || s.key}
                      </span>
                      <span
                        style={{
                          fontSize: 10.5,
                          color: '#94a3b8',
                          fontFamily: 'monospace',
                          paddingLeft: 2,
                        }}
                      >
                        key: {s.key}
                      </span>
                    </div>
                    <input
                      aria-label={`${s.key} label`}
                      required
                      value={s.label}
                      onChange={(e) => handleFieldChange(s.key, 'label', e.target.value)}
                      placeholder="Status label"
                      style={{ ...inputStyle, fontWeight: 600, color: palette.color }}
                    />
                    <input
                      aria-label={`${s.key} description`}
                      value={s.description}
                      onChange={(e) => handleFieldChange(s.key, 'description', e.target.value)}
                      placeholder="Status description"
                      style={{ ...inputStyle, fontSize: 13, color: '#64748b' }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        aria-label={`${s.key} color`}
                        type="color"
                        value={s.color}
                        onChange={(e) => handleFieldChange(s.key, 'color', e.target.value)}
                        style={{
                          width: 36,
                          height: 36,
                          border: 'none',
                          background: 'none',
                          cursor: 'pointer',
                          borderRadius: 6,
                        }}
                      />
                      <span style={{ fontSize: 12, color: '#64748b', fontFamily: 'monospace' }}>
                        {s.color}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleReset}
            className="settings-btn-outline"
            style={{ ...outlineBtn, padding: '10px 18px', fontSize: 13 }}
          >
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving || loading}
            className="settings-btn-primary"
            style={{ ...saveBtn, opacity: saving || loading ? 0.7 : 1 }}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </SettingsCard>
    </form>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 5: Booking Form                              */
/* ─────────────────────────────────────────────── */
const ALL_PRESET_CITIES = [
  'Abu Dhabi',
  'Al Ain',
  'Dubai',
  'Sharjah',
  'Ajman',
  'Ras Al Khaimah',
  'Fujairah',
  'Umm Al Quwain',
];

function formatSlotTo24h(slot12) {
  if (!slot12) return '';
  const match = String(slot12).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return slot12;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const p = match[3].toUpperCase();
  if (p === 'PM' && h < 12) h += 12;
  if (p === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${m}`;
}

function parseFlexibleTime(input) {
  if (!input) return null;
  const str = String(input).trim().toUpperCase();

  // 1. Explicit 12-hour AM/PM with or without minutes (e.g. "8 AM", "8AM", "8:30 PM", "2pm", "11:45 AM")
  const ampmMatch = str.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
    const period = ampmMatch[3];
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    return `${h}:${String(m).padStart(2, '0')} ${period}`;
  }

  // 2. Numeric / 24-hour / single digit (e.g. "8", "14", "8:30", "14:30", "08:00", "20")
  const numMatch = str.match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (numMatch) {
    let h = parseInt(numMatch[1], 10);
    const m = numMatch[2] ? parseInt(numMatch[2], 10) : 0;
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;

    // 24-hour format: h >= 13
    if (h >= 13) {
      const pmH = h - 12;
      return `${pmH}:${String(m).padStart(2, '0')} PM`;
    }
    if (h === 12) {
      return `12:${String(m).padStart(2, '0')} PM`;
    }
    if (h === 0) {
      return `12:${String(m).padStart(2, '0')} AM`;
    }
    // Ambiguity resolution for single numbers 1..11:
    // In CitiMaids service hours (7:00 AM - 9:00 PM):
    // 1..6 is standard afternoon (1 PM - 6 PM)
    // 7..11 is morning (7 AM - 11 AM)
    if (h >= 1 && h <= 6) {
      return `${h}:${String(m).padStart(2, '0')} PM`;
    } else {
      return `${h}:${String(m).padStart(2, '0')} AM`;
    }
  }

  return null;
}

function sortTimeSlots(slots) {
  return [...slots].sort((a, b) => {
    const parseMins = (t) => {
      const match = String(t).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
      if (!match) return 0;
      let h = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const p = match[3].toUpperCase();
      if (p === 'PM' && h < 12) h += 12;
      if (p === 'AM' && h === 12) h = 0;
      return h * 60 + m;
    };
    return parseMins(a) - parseMins(b);
  });
}

function BookingForm({ showToast }) {
  const [timeSlots, setTimeSlots] = useState([
    '8:00 AM',
    '10:00 AM',
    '12:00 PM',
    '2:00 PM',
    '4:00 PM',
    '6:00 PM',
  ]);
  const [activeCities, setActiveCities] = useState(DEFAULT_ACTIVE_CITIES);
  const [selectedCityToAdd, setSelectedCityToAdd] = useState('');
  const [customCityInput, setCustomCityInput] = useState('');
  const [newSlotInput, setNewSlotInput] = useState('');
  const [saving, setSaving] = useState(false);

  const [fields, setFields] = useState(DEFAULT_BOOKING_FORM_FIELDS);

  useEffect(() => {
    let active = true;
    api
      .get('/settings')
      .then((res) => {
        if (!active || !res.data) return;
        if (res.data.booking_time_slots) {
          const parsedSlots = res.data.booking_time_slots
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          if (parsedSlots.length > 0) setTimeSlots(sortTimeSlots(parsedSlots));
        }
        if (res.data.active_cities) {
          setActiveCities(parseActiveCities(res.data.active_cities));
        }
        if (res.data.booking_form_fields) {
          setFields(parseBookingFormFields(res.data.booking_form_fields));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const toggle = (id, key) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.id !== id || f.locked) return f;
        if (key === 'enabled') {
          if (f.enabledLocked) return f;
          const nextEnabled = !f.enabled;
          return {
            ...f,
            enabled: nextEnabled,
            required: nextEnabled ? f.required : false,
          };
        }
        if (!f.enabled) return f;
        return { ...f, [key]: !f[key] };
      })
    );
  };

  const handleAddCity = () => {
    let cityToAdd = '';
    if (selectedCityToAdd === '__custom__') {
      cityToAdd = customCityInput.trim();
    } else {
      cityToAdd = selectedCityToAdd.trim();
    }

    if (!cityToAdd) {
      showToast('Please select or enter a city name.', 'error');
      return;
    }

    if (activeCities.some((c) => c.toLowerCase() === cityToAdd.toLowerCase())) {
      showToast(`${cityToAdd} is already in active service territories.`, 'error');
      return;
    }

    setActiveCities((prev) => [...prev, cityToAdd]);
    setSelectedCityToAdd('');
    setCustomCityInput('');
    showToast(`Added ${cityToAdd} to active service territories.`);
  };

  const removeCity = (cityToRemove) => {
    if (activeCities.length <= 1) {
      showToast('At least one service territory must remain active.', 'error');
      return;
    }
    setActiveCities((prev) => prev.filter((c) => c !== cityToRemove));
    showToast(`Removed ${cityToRemove} from active territories.`);
  };

  const removeTimeSlot = (slotToRemove) => {
    setTimeSlots((prev) => {
      if (prev.length <= 1) {
        showToast('At least one time slot preset is required.', 'error');
        return prev;
      }
      return prev.filter((s) => s !== slotToRemove);
    });
  };

  const addTimeSlot = () => {
    const raw = newSlotInput.trim();
    if (!raw) return;

    const parsed = parseFlexibleTime(raw);
    if (!parsed) {
      showToast('Invalid time format. Enter e.g. 8, 14, 08:30, 2 PM, or 14:00.', 'error');
      return;
    }

    if (timeSlots.includes(parsed)) {
      showToast(`Time slot ${parsed} (${formatSlotTo24h(parsed)}) already exists.`, 'error');
      return;
    }

    setTimeSlots((prev) => sortTimeSlots([...prev, parsed]));
    setNewSlotInput('');
    showToast(`Added ${parsed} (${formatSlotTo24h(parsed)}) to booking shortcuts.`);
  };

  const resetDefaultSlots = () => {
    setTimeSlots(['8:00 AM', '10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM', '6:00 PM']);
    showToast('Reset to standard CitiMaids time slots.');
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', {
        booking_time_slots: timeSlots.join(', '),
        active_cities: activeCities.join(', '),
        booking_form_fields: JSON.stringify(fields),
      });
      clearSettingsCache();
      showToast('Booking form configuration saved successfully!');
    } catch {
      showToast('Failed to save booking configuration.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave}>
      <SettingsCard
        title="Booking Form & Service Territories"
        subtitle="Manage active Emirates, appointment time slots, and form fields on the customer booking portal."
      >
        {/* Section 1: Active Service Territories */}
        <SectionHeader icon={<MapPinIcon />}>ACTIVE SERVICE TERRITORIES</SectionHeader>
        <p style={{ fontSize: 13, color: '#64748b', margin: '-6px 0 16px' }}>
          Configure which UAE Emirates and cities CitiMaids accepts bookings in. Only active cities
          will appear in the customer booking dropdown.
        </p>

        {/* Active Territory Badges */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          {activeCities.map((city) => (
            <div
              key={city}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                background: city === 'Abu Dhabi' ? '#eff6ff' : '#f8fafc',
                border: `1.5px solid ${city === 'Abu Dhabi' ? '#93c5fd' : '#cbd5e1'}`,
                color: city === 'Abu Dhabi' ? '#1e40af' : '#334155',
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 700,
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
              }}
            >
              <span>📍 {city}</span>
              {city === 'Abu Dhabi' && (
                <span
                  style={{
                    fontSize: 10,
                    background: '#dbeafe',
                    color: '#1d4ed8',
                    padding: '2px 6px',
                    borderRadius: 6,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                  }}
                >
                  HQ
                </span>
              )}
              <button
                type="button"
                onClick={() => removeCity(city)}
                title={`Deactivate ${city}`}
                style={{
                  background: city === 'Abu Dhabi' ? '#dbeafe' : '#e2e8f0',
                  border: 'none',
                  borderRadius: '50%',
                  width: 18,
                  height: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: city === 'Abu Dhabi' ? '#1d4ed8' : '#64748b',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: 0,
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        {/* Add City Row with Dropdown & Custom Option */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            marginBottom: 28,
          }}
        >
          <select
            aria-label="Add UAE Emirate or City"
            value={selectedCityToAdd}
            onChange={(e) => {
              setSelectedCityToAdd(e.target.value);
              if (e.target.value !== '__custom__') setCustomCityInput('');
            }}
            style={{ ...inputStyle, width: 230, cursor: 'pointer' }}
          >
            <option value="">-- Add UAE Emirate / City --</option>
            {ALL_PRESET_CITIES.map((c) => (
              <option key={c} value={c} disabled={activeCities.includes(c)}>
                {c} {activeCities.includes(c) ? '(Active)' : ''}
              </option>
            ))}
            <option value="__custom__">+ Other / Custom City...</option>
          </select>

          {selectedCityToAdd === '__custom__' && (
            <input
              aria-label="Custom city or region name"
              type="text"
              placeholder="Type city or region name"
              value={customCityInput}
              onChange={(e) => setCustomCityInput(e.target.value)}
              style={{ ...inputStyle, width: 210 }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCity();
                }
              }}
            />
          )}

          <button
            type="button"
            onClick={handleAddCity}
            disabled={
              !selectedCityToAdd || (selectedCityToAdd === '__custom__' && !customCityInput.trim())
            }
            style={{
              padding: '9px 18px',
              borderRadius: 8,
              background: '#0A2342',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              border: 'none',
              cursor: 'pointer',
              opacity:
                !selectedCityToAdd ||
                (selectedCityToAdd === '__custom__' && !customCityInput.trim())
                  ? 0.5
                  : 1,
            }}
          >
            + Add Territory
          </button>
        </div>

        {/* Section 2: Time Slot Presets */}
        <SectionHeader icon={<ClockIcon />}>BOOKING TIME SLOT SHORTCUTS</SectionHeader>
        <p style={{ fontSize: 13, color: '#64748b', margin: '-6px 0 16px' }}>
          These preset shortcut pills appear on the booking portal for fast customer selection.
          Customers can also enter custom times within operating hours.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {timeSlots.map((slot) => {
            const h24 = formatSlotTo24h(slot);
            return (
              <div
                key={slot}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  background: '#f0fdf4',
                  border: '1.5px solid #bbf7d0',
                  color: '#166534',
                  padding: '6px 12px',
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 700,
                  boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                }}
              >
                <span>{slot}</span>
                <span
                  style={{
                    fontSize: 11,
                    color: '#15803d',
                    background: '#dcfce7',
                    padding: '2px 6px',
                    borderRadius: 6,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                  }}
                >
                  {h24}
                </span>
                <button
                  type="button"
                  onClick={() => removeTimeSlot(slot)}
                  title={`Remove ${slot}`}
                  style={{
                    background: '#dcfce7',
                    border: 'none',
                    borderRadius: '50%',
                    width: 18,
                    height: 18,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#15803d',
                    fontSize: 11,
                    fontWeight: 900,
                    padding: 0,
                    lineHeight: 1,
                    marginLeft: 2,
                  }}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <input
            aria-label="Custom booking time slot"
            type="text"
            placeholder="e.g. 8, 14, 08:30, or 2 PM"
            value={newSlotInput}
            onChange={(e) => setNewSlotInput(e.target.value)}
            style={{ ...inputStyle, width: 220 }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                addTimeSlot();
              }
            }}
          />
          <button
            type="button"
            onClick={addTimeSlot}
            style={{
              padding: '9px 18px',
              borderRadius: 8,
              background: '#0A2342',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            + Add Slot
          </button>
          <button
            type="button"
            onClick={resetDefaultSlots}
            style={{
              padding: '9px 14px',
              borderRadius: 8,
              background: '#f8fafc',
              color: '#64748b',
              fontWeight: 600,
              fontSize: 12,
              border: '1px solid #e2e8f0',
              cursor: 'pointer',
            }}
          >
            Reset Default Slots
          </button>
        </div>
        <div
          style={{
            fontSize: 12,
            color: '#64748b',
            marginBottom: 28,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span>💡</span>
          <span>
            Accepts single digits (e.g. <strong>8</strong> for 08:00, <strong>2</strong> for 14:00),
            24-hour format (e.g. <strong>14</strong>, <strong>14:30</strong>, <strong>20</strong>),
            or 12-hour AM/PM (e.g. <strong>8am</strong>, <strong>2:30pm</strong>).
          </span>
        </div>

        {/* Section 3: Form Fields Customization */}
        <SectionHeader icon={TABS[4].icon}>FORM FIELD REQUIREMENTS</SectionHeader>
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div style={{ minWidth: 420 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 100px 100px',
                gap: 0,
                marginBottom: 8,
              }}
            >
              <span style={thStyle}>FORM FIELD</span>
              <span style={{ ...thStyle, textAlign: 'center' }}>ENABLED</span>
              <span style={{ ...thStyle, textAlign: 'center' }}>REQUIRED</span>
            </div>
            {fields.map((f) => (
              <div
                key={f.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 100px 100px',
                  gap: 0,
                  padding: '14px 0',
                  borderBottom: '1px solid #f1f5f9',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: '#0A2342' }}>{f.label}</div>
                  {f.locked && (
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      Required system field
                    </div>
                  )}
                  {!f.locked && f.enabledLocked && (
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      Always visible (Required toggle customizable)
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'center' }}>
                  <Toggle
                    ariaLabel={`${f.label} enabled`}
                    on={f.enabled}
                    disabled={f.locked || f.enabledLocked}
                    onToggle={() => toggle(f.id, 'enabled')}
                  />
                </div>
                <div style={{ textAlign: 'center' }}>
                  <Toggle
                    ariaLabel={`${f.label} required`}
                    on={f.required}
                    disabled={f.locked || !f.enabled}
                    onToggle={() => toggle(f.id, 'required')}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
          <button type="submit" disabled={saving} className="settings-btn-primary" style={saveBtn}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </SettingsCard>
    </form>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 6: Notifications                             */
/* ─────────────────────────────────────────────── */
const DEFAULT_NOTIFICATION_PREFS = {
  email_new_booking: true,
  email_status_change: true,
  email_booking_reminder: false,
  sms_new_booking: false,
  sms_status_change: false,
  daily_digest: true,
  weekly_report: false,
  notify_client_on_confirm: true,
  notify_client_on_complete: true,
};

function parseNotificationPrefs(raw) {
  if (!raw) return DEFAULT_NOTIFICATION_PREFS;
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return DEFAULT_NOTIFICATION_PREFS;
    }
  }
  if (!parsed || typeof parsed !== 'object') return DEFAULT_NOTIFICATION_PREFS;
  const merged = {};
  for (const key of Object.keys(DEFAULT_NOTIFICATION_PREFS)) {
    merged[key] = key in parsed ? Boolean(parsed[key]) : DEFAULT_NOTIFICATION_PREFS[key];
  }
  return merged;
}

function NotificationSettings({ showToast }) {
  const { settings } = useSettings();
  const [notifs, setNotifs] = useState(DEFAULT_NOTIFICATION_PREFS);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.get('/settings'), api.get('/admin/notifications/logs')])
      .then(([settingsRes, logsRes]) => {
        if (!active) return;
        if (
          settingsRes.status === 'fulfilled' &&
          settingsRes.value?.data?.notification_preferences
        ) {
          setNotifs(parseNotificationPrefs(settingsRes.value.data.notification_preferences));
        }
        if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value?.data)) {
          setLogs(logsRes.value.data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshLogs = async () => {
    try {
      const res = await api.get('/admin/notifications/logs');
      setLogs(Array.isArray(res.data) ? res.data : []);
    } catch {
      showToast('Failed to refresh notification activity.', 'error');
    }
  };

  const toggle = (key) => setNotifs((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', {
        notification_preferences: JSON.stringify(notifs),
      });
      clearSettingsCache();
      showToast('Notification preferences saved!');
    } catch {
      showToast('Failed to save notification preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const res = await api.post('/admin/notifications/test');
      if (res.data?.log) {
        setLogs((prev) => [res.data.log, ...prev].slice(0, 25));
      }
      showToast(res.data?.message || 'Test notification dispatched!');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to send test notification.'), 'error');
    } finally {
      setTesting(false);
    }
  };

  const groups = [
    {
      title: 'Admin Email Notifications',
      icon: (
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      ),
      items: [
        {
          key: 'email_new_booking',
          label: 'New Booking Submitted',
          desc: 'Get emailed when a customer submits a new booking.',
        },
        {
          key: 'email_status_change',
          label: 'Booking Status Changed',
          desc: 'Notify when a booking status is updated.',
        },
        {
          key: 'email_booking_reminder',
          label: 'Upcoming Booking Reminders',
          desc: 'Daily reminders for bookings scheduled tomorrow.',
        },
      ],
    },
    {
      title: 'SMS Notifications',
      icon: (
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="5" y="2" width="14" height="20" rx="2" />
          <path d="M12 18h.01" />
        </svg>
      ),
      items: [
        {
          key: 'sms_new_booking',
          label: 'SMS on New Booking',
          desc: 'Receive an SMS for every new booking.',
        },
        {
          key: 'sms_status_change',
          label: 'SMS on Status Change',
          desc: 'Get an SMS when booking status changes.',
        },
      ],
    },
    {
      title: 'Reports & Digests',
      icon: (
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      ),
      items: [
        {
          key: 'daily_digest',
          label: 'Daily Summary Digest',
          desc: 'Daily email summary of bookings and revenue.',
        },
        {
          key: 'weekly_report',
          label: 'Weekly Report',
          desc: 'Weekly performance report every Monday.',
        },
      ],
    },
    {
      title: 'Client Notifications',
      icon: (
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
        </svg>
      ),
      items: [
        {
          key: 'notify_client_on_confirm',
          label: 'Notify Client on Confirmation',
          desc: 'Send client an email when their booking is confirmed.',
        },
        {
          key: 'notify_client_on_complete',
          label: 'Notify Client on Completion',
          desc: 'Send client an email when service is completed.',
        },
      ],
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <form onSubmit={handleSave}>
        <SettingsCard
          icon={TABS[5].icon}
          title="Notifications"
          subtitle="Configure when and how automated alerts are sent on booking events."
        >
          {loading ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: 13,
              }}
            >
              Loading notification preferences...
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.title} style={{ marginBottom: 24 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#374151',
                    marginBottom: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {g.icon} {g.title}
                </div>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                  {g.items.map((item, i) => (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '16px 20px',
                        borderBottom: i < g.items.length - 1 ? '1px solid #f1f5f9' : 'none',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 500, color: '#0A2342' }}>
                          {item.label}
                        </div>
                        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                          {item.desc}
                        </div>
                      </div>
                      <Toggle
                        ariaLabel={item.label}
                        on={notifs[item.key]}
                        onToggle={() => toggle(item.key)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              disabled={testing || loading}
              onClick={handleSendTest}
              className="settings-btn-outline"
              style={{
                ...outlineBtn,
                padding: '10px 18px',
                fontSize: 13,
                opacity: testing || loading ? 0.7 : 1,
              }}
            >
              {testing ? 'Sending Test...' : 'Send Test Notification'}
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="settings-btn-primary"
              style={{ ...saveBtn, opacity: saving || loading ? 0.7 : 1 }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </SettingsCard>
      </form>

      {/* Recent Notification Activity */}
      <SettingsCard
        icon={<ClockIcon />}
        title="Recent Notification Activity"
        subtitle="Audit trail of emails and SMS alerts dispatched by booking events."
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
          <button
            type="button"
            onClick={refreshLogs}
            className="settings-btn-outline"
            style={{ ...outlineBtn, padding: '7px 14px', fontSize: 12.5 }}
          >
            Refresh Activity
          </button>
        </div>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <div style={{ minWidth: 620 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '86px 1.6fr 1.2fr 92px 135px 24px',
                  padding: '12px 18px',
                  background: '#fafbfc',
                  borderBottom: '1px solid #e2e8f0',
                  gap: 8,
                }}
              >
                {['CHANNEL', 'SUBJECT / MESSAGE', 'RECIPIENT', 'STATUS', 'SENT AT', ''].map(
                  (h, i) => (
                    <span key={h || `col-${i}`} style={thStyle}>
                      {h}
                    </span>
                  )
                )}
              </div>
              {logs.length === 0 ? (
                <div
                  style={{
                    padding: '26px 18px',
                    textAlign: 'center',
                    color: '#94a3b8',
                    fontSize: 13,
                  }}
                >
                  No notifications dispatched yet. Submit a booking, update a booking status, or
                  send a test notification.
                </div>
              ) : (
                logs.map((log, idx) => {
                  const statusCfg =
                    log.status === 'failed'
                      ? { bg: '#fee2e2', color: '#b91c1c', label: 'Failed' }
                      : log.status === 'logged'
                        ? { bg: '#fef3c7', color: '#b45309', label: 'Logged' }
                        : { bg: '#d1fae5', color: '#047857', label: 'Sent' };
                  const isExpanded = expandedLogId === log.id;

                  return (
                    <div
                      key={log.id}
                      style={{
                        borderBottom: idx < logs.length - 1 ? '1px solid #f1f5f9' : 'none',
                        background: isExpanded ? '#fafbfc' : '#ffffff',
                      }}
                    >
                      <button
                        type="button"
                        className="settings-table-row"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedLogId((prev) => (prev === log.id ? null : log.id))
                        }
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '86px 1.6fr 1.2fr 92px 135px 24px',
                          width: '100%',
                          padding: '13px 18px',
                          alignItems: 'center',
                          gap: 8,
                          border: 'none',
                          background: 'transparent',
                          textAlign: 'left',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: log.channel === 'sms' ? '#7c3aed' : '#1d4ed8',
                            background: log.channel === 'sms' ? '#f5f3ff' : '#eff6ff',
                            padding: '3px 8px',
                            borderRadius: 6,
                            width: 'fit-content',
                          }}
                        >
                          {log.channel || 'email'}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: '#0A2342',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {log.subject || log.event}
                          </div>
                          {log.message && (
                            <div
                              style={{
                                fontSize: 11.5,
                                color: '#64748b',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {log.message}
                            </div>
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: 12.5,
                            color: '#334155',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {log.recipient}
                        </span>
                        <span
                          title={log.error_message || undefined}
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            padding: '3px 10px',
                            borderRadius: 6,
                            width: 'fit-content',
                            background: statusCfg.bg,
                            color: statusCfg.color,
                          }}
                        >
                          {statusCfg.label}
                        </span>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          {formatLastLogin(log.created_at, settings)}
                        </span>
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#94a3b8"
                          strokeWidth="2"
                          style={{
                            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.15s ease',
                            justifySelf: 'end',
                          }}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {isExpanded && (
                        <div
                          role="region"
                          aria-label={`Notification details for ${log.subject || log.event}`}
                          style={{
                            margin: '0 18px 14px',
                            padding: '12px 14px',
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: 8,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                          }}
                        >
                          <div>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                color: '#64748b',
                                marginBottom: 2,
                              }}
                            >
                              Subject
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: '#0A2342',
                                wordBreak: 'break-word',
                              }}
                            >
                              {log.subject || log.event}
                            </div>
                          </div>
                          <div>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                color: '#64748b',
                                marginBottom: 2,
                              }}
                            >
                              Message
                            </div>
                            <div
                              style={{
                                fontSize: 12.5,
                                color: '#334155',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                lineHeight: 1.5,
                              }}
                            >
                              {log.message || 'No message body recorded.'}
                            </div>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '6px 16px',
                              paddingTop: 6,
                              borderTop: '1px solid #f1f5f9',
                              fontSize: 11.5,
                              color: '#64748b',
                            }}
                          >
                            <span>
                              <strong>Recipient:</strong> {log.recipient}
                            </span>
                            <span>
                              <strong>Event:</strong> {log.event}
                            </span>
                            {log.booking_id && (
                              <span>
                                <strong>Booking ID:</strong> #{log.booking_id}
                              </span>
                            )}
                          </div>
                          {log.error_message && (
                            <div
                              style={{
                                fontSize: 12,
                                color: '#b91c1c',
                                background: '#fef2f2',
                                border: '1px solid #fecaca',
                                borderRadius: 6,
                                padding: '8px 10px',
                                wordBreak: 'break-word',
                              }}
                            >
                              <strong>Error:</strong> {log.error_message}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 7: Security                                  */
/* ─────────────────────────────────────────────── */
function SecuritySettings({ showToast }) {
  const { user, updateUser, clearLocalSession, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const canMonitorAllAccounts = user?.role === 'super_admin' || user?.role === 'admin';
  const [twoFactor, setTwoFactor] = useState(false);
  const [serverTwoFactorEnabled, setServerTwoFactorEnabled] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('60');
  const [activeSessionsCount, setActiveSessionsCount] = useState(1);
  const [recoveryCodesRemaining, setRecoveryCodesRemaining] = useState(0);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [loginHistory, setLoginHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [confirmForceLogout, setConfirmForceLogout] = useState(false);
  const [forcingLogout, setForcingLogout] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.get('/auth/security'), api.get('/auth/login-history')])
      .then(([securityRes, historyRes]) => {
        if (!active) return;
        if (securityRes.status === 'fulfilled' && securityRes.value?.data) {
          const d = securityRes.value.data;
          const enabled = Boolean(d.two_factor_enabled);
          setTwoFactor(enabled);
          setServerTwoFactorEnabled(enabled);
          if (d.session_timeout_minutes !== undefined && d.session_timeout_minutes !== null) {
            setSessionTimeout(String(d.session_timeout_minutes));
          }
          if (typeof d.active_sessions_count === 'number') {
            setActiveSessionsCount(d.active_sessions_count);
          }
          if (typeof d.recovery_codes_remaining === 'number') {
            setRecoveryCodesRemaining(d.recovery_codes_remaining);
          }
        }
        if (historyRes.status === 'fulfilled' && Array.isArray(historyRes.value?.data)) {
          setLoginHistory(historyRes.value.data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshHistory = async () => {
    try {
      const res = await api.get('/auth/login-history');
      setLoginHistory(Array.isArray(res.data) ? res.data : []);
    } catch {
      showToast('Failed to refresh login history.', 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/auth/security', {
        two_factor_enabled: twoFactor,
        session_timeout_minutes: Number(sessionTimeout),
      });
      const data = res.data || {};
      const nextEnabled = Boolean(data.two_factor_enabled ?? twoFactor);
      setTwoFactor(nextEnabled);
      setServerTwoFactorEnabled(nextEnabled);
      if (data.session_timeout_minutes !== undefined) {
        setSessionTimeout(String(data.session_timeout_minutes));
      }
      if (typeof data.active_sessions_count === 'number') {
        setActiveSessionsCount(data.active_sessions_count);
      }
      if (typeof data.recovery_codes_remaining === 'number') {
        setRecoveryCodesRemaining(data.recovery_codes_remaining);
      }
      if (Array.isArray(data.recovery_codes) && data.recovery_codes.length > 0) {
        setRecoveryCodes(data.recovery_codes);
      } else if (!nextEnabled) {
        setRecoveryCodes([]);
      }
      if (data.user) {
        updateUser(data.user);
      }
      clearSettingsCache();
      showToast(data.message || 'Security settings saved!');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to save security settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateCodes = async () => {
    setRegenerating(true);
    try {
      const res = await api.post('/auth/two-factor/recovery-codes');
      setRecoveryCodes(Array.isArray(res.data?.recovery_codes) ? res.data.recovery_codes : []);
      if (typeof res.data?.recovery_codes_remaining === 'number') {
        setRecoveryCodesRemaining(res.data.recovery_codes_remaining);
      }
      showToast(res.data?.message || 'New backup recovery codes generated.');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to regenerate backup codes.'), 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyRecoveryCodes = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(recoveryCodes.join('\n'));
        showToast('Backup recovery codes copied to clipboard.');
      }
    } catch {
      showToast('Copy failed — please record the codes manually.', 'error');
    }
  };

  const handleForceLogoutAll = async () => {
    setForcingLogout(true);
    try {
      const res = await api.post('/auth/logout-all');
      showToast(res.data?.message || 'All active admin sessions have been terminated.');
      if (typeof clearLocalSession === 'function') {
        clearLocalSession();
      } else if (typeof logout === 'function') {
        await logout();
      }
      navigate('/admin/login?reason=force_logout', { replace: true });
    } catch (err) {
      showToast(extractApiError(err, 'Failed to terminate active sessions.'), 'error');
      setForcingLogout(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <form onSubmit={handleSave}>
        <SettingsCard
          icon={TABS[6].icon}
          title="Security"
          subtitle="Configure authentication protections, session expiration, and active sessions."
        >
          {loading ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: 13,
              }}
            >
              Loading security settings...
            </div>
          ) : (
            <>
              {/* 2FA */}
              <div
                style={{
                  padding: '16px 20px',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 600,
                        color: '#0A2342',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      Two-Factor Authentication
                      {serverTwoFactorEnabled && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#047857',
                            background: '#d1fae5',
                            padding: '2px 8px',
                            borderRadius: 999,
                          }}
                        >
                          Active ({recoveryCodesRemaining} backup code
                          {recoveryCodesRemaining === 1 ? '' : 's'})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
                      Require a 6-digit email verification code (or backup recovery code) when
                      signing in.
                    </div>
                  </div>
                  <Toggle
                    ariaLabel="Two-Factor Authentication"
                    disabled={saving}
                    on={twoFactor}
                    onToggle={() => setTwoFactor((v) => !v)}
                  />
                </div>

                {serverTwoFactorEnabled && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: '1px solid #f1f5f9',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontSize: 12, color: '#64748b' }}>
                      Backup codes let you sign in if email delivery is unavailable.
                    </span>
                    <button
                      type="button"
                      disabled={regenerating}
                      onClick={handleRegenerateCodes}
                      className="settings-btn-outline"
                      style={{
                        ...outlineBtn,
                        padding: '6px 12px',
                        fontSize: 12,
                        opacity: regenerating ? 0.7 : 1,
                      }}
                    >
                      {regenerating ? 'Generating...' : 'Regenerate Backup Codes'}
                    </button>
                  </div>
                )}

                {recoveryCodes.length > 0 && (
                  <div
                    role="region"
                    aria-label="Backup Recovery Codes"
                    style={{
                      marginTop: 14,
                      padding: '14px 16px',
                      borderRadius: 8,
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#92400e' }}>
                        Save These Single-Use Backup Recovery Codes
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          onClick={handleCopyRecoveryCodes}
                          style={{
                            ...outlineBtn,
                            padding: '4px 10px',
                            fontSize: 11.5,
                            background: '#fff',
                          }}
                        >
                          Copy Codes
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecoveryCodes([])}
                          style={{
                            ...outlineBtn,
                            padding: '4px 10px',
                            fontSize: 11.5,
                            background: '#fff',
                          }}
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: '#b45309', marginBottom: 10 }}>
                      Each code works once if you cannot access your email verification code. They
                      will not be shown again once dismissed.
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                        gap: 8,
                      }}
                    >
                      {recoveryCodes.map((code) => (
                        <code
                          key={code}
                          style={{
                            fontFamily: 'monospace',
                            fontSize: 13,
                            fontWeight: 700,
                            color: '#0A2342',
                            background: '#ffffff',
                            border: '1px solid #fde68a',
                            borderRadius: 6,
                            padding: '6px 8px',
                            textAlign: 'center',
                          }}
                        >
                          {code}
                        </code>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Session timeout */}
              <div
                style={{
                  padding: '16px 20px',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  marginBottom: 16,
                }}
              >
                <label
                  htmlFor="security-session-timeout"
                  style={{
                    display: 'block',
                    fontSize: 15,
                    fontWeight: 600,
                    color: '#0A2342',
                    marginBottom: 8,
                  }}
                >
                  Session Timeout
                </label>
                <div style={{ fontSize: 13, color: '#64748b', marginBottom: 12 }}>
                  Automatically log out inactive sessions after the selected duration (enforced on
                  both server tokens and browser inactivity).
                </div>
                <select
                  id="security-session-timeout"
                  value={sessionTimeout}
                  disabled={saving || !canMonitorAllAccounts}
                  onChange={(e) => setSessionTimeout(e.target.value)}
                  style={{
                    ...inputStyle,
                    maxWidth: 240,
                    cursor: saving || !canMonitorAllAccounts ? 'not-allowed' : 'pointer',
                    opacity: !canMonitorAllAccounts ? 0.7 : 1,
                  }}
                >
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="120">2 hours</option>
                  <option value="480">8 hours</option>
                  <option value="0">Never</option>
                </select>
                {!canMonitorAllAccounts && (
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
                    Global session timeout is configured by administrators.
                  </div>
                )}
              </div>

              {/* Force logout */}
              <div
                style={{
                  padding: '16px 20px',
                  border: '1px solid #fee2e2',
                  borderRadius: 10,
                  background: '#fef2f2',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 600,
                        color: '#dc2626',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      Force Logout All Sessions
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#991b1b',
                          background: '#fee2e2',
                          padding: '2px 8px',
                          borderRadius: 999,
                        }}
                      >
                        {activeSessionsCount} active session
                        {activeSessionsCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: '#ef4444', marginTop: 2 }}>
                      Immediately revoke all active Sanctum API tokens and sign out every admin
                      session.
                    </div>
                  </div>
                  {!confirmForceLogout ? (
                    <button
                      type="button"
                      onClick={() => setConfirmForceLogout(true)}
                      className="settings-btn-outline"
                      style={{
                        ...outlineBtn,
                        borderColor: '#ef4444',
                        color: '#ef4444',
                        background: '#fff',
                      }}
                    >
                      Force Logout
                    </button>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button
                        type="button"
                        disabled={forcingLogout}
                        onClick={handleForceLogoutAll}
                        style={{
                          ...saveBtn,
                          background: '#dc2626',
                          padding: '8px 14px',
                          fontSize: 12.5,
                          opacity: forcingLogout ? 0.7 : 1,
                        }}
                      >
                        {forcingLogout ? 'Logging Out...' : 'Confirm Force Logout'}
                      </button>
                      <button
                        type="button"
                        disabled={forcingLogout}
                        onClick={() => setConfirmForceLogout(false)}
                        style={{
                          ...outlineBtn,
                          padding: '8px 12px',
                          fontSize: 12.5,
                          background: '#fff',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
            <button
              type="submit"
              disabled={loading || saving}
              className="settings-btn-primary"
              style={{ ...saveBtn, opacity: loading || saving ? 0.7 : 1 }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </SettingsCard>
      </form>

      {/* Login History */}
      <SettingsCard
        icon={<ClockIcon />}
        title="Login History"
        subtitle={
          canMonitorAllAccounts
            ? 'Recent portal login attempts across all admin and staff accounts.'
            : 'Recent login attempts to your admin account.'
        }
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
          <button
            type="button"
            onClick={refreshHistory}
            className="settings-btn-outline"
            style={{ ...outlineBtn, padding: '7px 14px', fontSize: 12.5 }}
          >
            Refresh History
          </button>
        </div>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <div style={{ minWidth: 660 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.35fr 1.15fr 1fr 1.1fr 92px',
                  padding: '12px 20px',
                  background: '#fafbfc',
                  borderBottom: '1px solid #e2e8f0',
                  gap: 8,
                }}
              >
                {['ACCOUNT', 'DEVICE', 'IP ADDRESS', 'TIME', 'RESULT'].map((h) => (
                  <span key={h} style={thStyle}>
                    {h}
                  </span>
                ))}
              </div>
              {loginHistory.length === 0 ? (
                <div
                  style={{
                    padding: '24px 20px',
                    textAlign: 'center',
                    color: '#94a3b8',
                    fontSize: 13,
                  }}
                >
                  No login attempts recorded yet.
                </div>
              ) : (
                loginHistory.map((l, i) => (
                  <div
                    key={l.id ?? i}
                    className="settings-table-row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.35fr 1.15fr 1fr 1.1fr 92px',
                      padding: '14px 20px',
                      borderBottom: i < loginHistory.length - 1 ? '1px solid #f1f5f9' : 'none',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: '#0A2342',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {l.user?.name || 'Unrecognized Email'}
                        </span>
                        {l.user?.role && (
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              color: '#475569',
                              background: '#f1f5f9',
                              padding: '1px 6px',
                              borderRadius: 6,
                              flexShrink: 0,
                            }}
                          >
                            {formatRoleLabel(l.user.role)}
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: '#64748b',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 1,
                        }}
                      >
                        {l.email || l.user?.email || '—'}
                      </div>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, color: '#0A2342' }}>{l.device}</div>
                      {l.status !== 'success' && l.failure_reason && (
                        <div style={{ fontSize: 11.5, color: '#b91c1c', marginTop: 2 }}>
                          {l.failure_reason}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: 13, color: '#64748b', fontFamily: 'monospace' }}>
                      {l.ip_address || '—'}
                    </span>
                    <span style={{ fontSize: 12.5, color: '#64748b' }}>
                      {formatLastLogin(l.created_at, settings)}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '3px 10px',
                        borderRadius: 6,
                        width: 'fit-content',
                        background: l.status === 'success' ? '#d1fae5' : '#fee2e2',
                        color: l.status === 'success' ? '#10b981' : '#ef4444',
                      }}
                    >
                      {l.status === 'success' ? '✓ Success' : '✗ Failed'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}

/* ─────────────────────────────────────────────── */
/* TAB 8: System Preferences                        */
/* ─────────────────────────────────────────────── */
const DEFAULT_SYSTEM_PREFS = {
  language: 'en',
  currency: 'AED',
  currency_symbol: 'AED',
  date_format: 'MMM DD, YYYY',
  time_format: '12h',
  items_per_page: '10',
  maintenance_mode: false,
  allow_registrations: true,
  max_bookings_per_day: '20',
  advance_booking_days: '60',
  min_advance_hours: '2',
};

function SystemPreferences({ showToast }) {
  const [prefs, setPrefs] = useState(DEFAULT_SYSTEM_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/settings')
      .then((res) => {
        if (!active || !res?.data) return;
        const s = res.data;
        const currencyCode = s.currency || DEFAULT_SYSTEM_PREFS.currency;
        const currencyMeta = getCurrencyMeta(currencyCode);
        setPrefs({
          language: s.language || DEFAULT_SYSTEM_PREFS.language,
          currency: currencyMeta.code,
          currency_symbol: s.currency_symbol || currencyMeta.symbol,
          date_format: s.date_format || DEFAULT_SYSTEM_PREFS.date_format,
          time_format: s.time_format || DEFAULT_SYSTEM_PREFS.time_format,
          items_per_page: String(s.items_per_page || DEFAULT_SYSTEM_PREFS.items_per_page),
          maintenance_mode: isSettingEnabled(s.maintenance_mode, false),
          allow_registrations: isSettingEnabled(s.allow_registrations, true),
          max_bookings_per_day: String(
            s.max_bookings_per_day ?? DEFAULT_SYSTEM_PREFS.max_bookings_per_day
          ),
          advance_booking_days: String(
            s.advance_booking_days ?? DEFAULT_SYSTEM_PREFS.advance_booking_days
          ),
          min_advance_hours: String(s.min_advance_hours ?? DEFAULT_SYSTEM_PREFS.min_advance_hours),
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const set = (key, val) => setPrefs((prev) => ({ ...prev, [key]: val }));

  const handleCurrencyChange = (currencyCode) => {
    const meta = getCurrencyMeta(currencyCode);
    setPrefs((prev) => ({
      ...prev,
      currency: meta.code,
      currency_symbol: meta.symbol,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const maxPerDay = Math.max(0, parseInt(prefs.max_bookings_per_day || '0', 10) || 0);
      const advanceDays = Math.max(0, parseInt(prefs.advance_booking_days || '0', 10) || 0);
      const minHours = Math.max(0, parseInt(prefs.min_advance_hours || '0', 10) || 0);
      const currencyMeta = getCurrencyMeta(prefs.currency);

      await api.put('/settings', {
        language: prefs.language,
        currency: currencyMeta.code,
        currency_symbol: currencyMeta.symbol,
        date_format: prefs.date_format,
        time_format: prefs.time_format,
        items_per_page: String(prefs.items_per_page || '10'),
        maintenance_mode: prefs.maintenance_mode ? 'true' : 'false',
        allow_registrations: prefs.allow_registrations ? 'true' : 'false',
        max_bookings_per_day: String(maxPerDay),
        advance_booking_days: String(advanceDays),
        min_advance_hours: String(minHours),
      });
      clearSettingsCache();
      showToast('System preferences saved!');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to save system preferences.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave}>
      <SettingsCard
        icon={TABS[7].icon}
        title="System Preferences"
        subtitle="Configure global localization, display formatting, booking rules, and site availability."
      >
        {loading ? (
          <div
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: '#64748b',
              fontSize: 13,
            }}
          >
            Loading system preferences...
          </div>
        ) : (
          <>
            <SectionHeader icon={<GlobeIcon />}>LOCALIZATION</SectionHeader>
            <div
              className="settings-form-row-3"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 16,
                marginBottom: 24,
              }}
            >
              <Field label="Language" htmlFor="pref-language">
                <select
                  id="pref-language"
                  value={prefs.language}
                  onChange={(e) => set('language', e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="en">English</option>
                  <option value="ar">Arabic (العربية)</option>
                  <option value="fil">Filipino</option>
                </select>
              </Field>
              <Field label="Currency" htmlFor="pref-currency">
                <select
                  id="pref-currency"
                  value={prefs.currency}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="AED">AED — UAE Dirham (AED)</option>
                  <option value="USD">USD — US Dollar ($)</option>
                  <option value="PHP">PHP — Philippine Peso (₱)</option>
                </select>
              </Field>
              <Field label="Date Format" htmlFor="pref-date-format">
                <select
                  id="pref-date-format"
                  value={prefs.date_format}
                  onChange={(e) => set('date_format', e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="MMM DD, YYYY">May 18, 2025</option>
                  <option value="MM/DD/YYYY">05/18/2025</option>
                  <option value="DD/MM/YYYY">18/05/2025</option>
                  <option value="YYYY-MM-DD">2025-05-18</option>
                </select>
              </Field>
            </div>

            <SectionHeader icon={<SlidersIcon />}>PAGINATION & DISPLAY</SectionHeader>
            <div
              className="settings-form-row-2"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 8 }}
            >
              <Field label="Items Per Page" htmlFor="pref-items-per-page">
                <select
                  id="pref-items-per-page"
                  value={prefs.items_per_page}
                  onChange={(e) => set('items_per_page', e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  {['5', '10', '25', '50', '100'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Time Format" htmlFor="pref-time-format">
                <select
                  id="pref-time-format"
                  value={prefs.time_format}
                  onChange={(e) => set('time_format', e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="12h">12-Hour (AM/PM)</option>
                  <option value="24h">24-Hour</option>
                </select>
              </Field>
            </div>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 24px' }}>
              Date Format, Time Format, and Items Per Page stay synced with General Settings and
              apply across booking, billing, and admin tables.
            </p>

            <SectionHeader icon={TABS[4].icon}>BOOKING RULES</SectionHeader>
            <div
              className="settings-form-row-3"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 16,
                marginBottom: 8,
              }}
            >
              <Field label="Max Bookings Per Day" htmlFor="pref-max-bookings">
                <input
                  id="pref-max-bookings"
                  type="number"
                  min="0"
                  value={prefs.max_bookings_per_day}
                  onChange={(e) => set('max_bookings_per_day', e.target.value)}
                  style={inputStyle}
                />
              </Field>
              <Field label="Advance Booking (days ahead)" htmlFor="pref-advance-days">
                <input
                  id="pref-advance-days"
                  type="number"
                  min="0"
                  value={prefs.advance_booking_days}
                  onChange={(e) => set('advance_booking_days', e.target.value)}
                  style={inputStyle}
                />
              </Field>
              <Field label="Min Advance Notice (hours)" htmlFor="pref-min-hours">
                <input
                  id="pref-min-hours"
                  type="number"
                  min="0"
                  value={prefs.min_advance_hours}
                  onChange={(e) => set('min_advance_hours', e.target.value)}
                  style={inputStyle}
                />
              </Field>
            </div>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 24px' }}>
              Enforced on both the public booking calendar and API submissions (use 0 for no limit).
            </p>

            <SectionHeader icon={TABS[7].icon}>SYSTEM</SectionHeader>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
              <NotifRow
                label="Maintenance Mode"
                desc="Take the customer-facing site offline with a scheduled maintenance notice (Admin Portal stays accessible)."
                on={prefs.maintenance_mode}
                danger={prefs.maintenance_mode}
                disabled={saving}
                onToggle={() => set('maintenance_mode', !prefs.maintenance_mode)}
              />
              {prefs.maintenance_mode && (
                <div
                  role="status"
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    fontSize: 12.5,
                    color: '#b91c1c',
                    fontWeight: 500,
                  }}
                >
                  Maintenance Mode is toggled ON — save changes to pause public browsing and booking
                  submissions while keeping <code>/admin</code> active.
                </div>
              )}
              <NotifRow
                label="Allow New Client Registrations"
                desc="Allow brand-new clients to submit bookings through the public form. When disabled, only existing clients can submit."
                on={prefs.allow_registrations}
                disabled={saving}
                onToggle={() => set('allow_registrations', !prefs.allow_registrations)}
              />
            </div>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            disabled={loading || saving}
            className="settings-btn-primary"
            style={{ ...saveBtn, opacity: loading || saving ? 0.7 : 1 }}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </SettingsCard>
    </form>
  );
}

/* ─────────────────────────────────────────────── */
/* Shared UI components                             */
/* ─────────────────────────────────────────────── */
function SettingsCard({ title, subtitle, icon, children }) {
  return (
    <div className="settings-card-pad" style={{ ...card, padding: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        {icon && (
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: '#eff6ff',
              border: '1px solid #dbeafe',
              color: brand.royal,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon}
          </div>
        )}
        <div>
          <h2
            style={{
              fontSize: 18,
              fontWeight: 800,
              color: brand.navy,
              margin: '0 0 2px',
              fontFamily: fonts.heading,
            }}
          >
            {title}
          </h2>
          <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Field({ label, required, htmlFor, children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        style={{
          display: 'block',
          fontSize: 12.5,
          fontWeight: 700,
          color: '#334155',
          marginBottom: 6,
        }}
      >
        {label}
        {required && <span style={{ color: '#ef4444' }}> *</span>}
      </label>
      {children}
    </div>
  );
}

function IconInput({ icon, children }) {
  return (
    <div className="settings-input-wrap">
      <span className="settings-input-icon">{icon}</span>
      {children}
    </div>
  );
}

function SectionHeader({ icon, children }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 11.5,
        fontWeight: 800,
        color: '#64748b',
        letterSpacing: 0.9,
        textTransform: 'uppercase',
        marginBottom: 16,
        borderBottom: '1px solid #f1f5f9',
        paddingBottom: 10,
      }}
    >
      {icon && (
        <span style={{ color: brand.royal, display: 'inline-flex', alignItems: 'center' }}>
          {icon}
        </span>
      )}
      <span>{children}</span>
    </div>
  );
}

function Toggle({ on, onToggle, disabled, ariaLabel }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={Boolean(on)}
      className="settings-toggle"
      onClick={!disabled ? onToggle : undefined}
      style={{
        width: 44,
        height: 24,
        borderRadius: 12,
        border: 'none',
        cursor: disabled ? 'default' : 'pointer',
        background: on ? brand.royal : '#cbd5e1',
        position: 'relative',
        flexShrink: 0,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: 3,
          left: on ? 23 : 3,
          width: 18,
          height: 18,
          borderRadius: '50%',
          background: '#fff',
          transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        }}
      />
    </button>
  );
}

function NotifRow({ label, desc, on, onToggle, danger, disabled }) {
  return (
    <div
      className="settings-notif-row"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 16,
        padding: '16px 20px',
        border: `1px solid ${danger && on ? '#fecaca' : brand.border}`,
        borderRadius: 12,
        background: danger && on ? '#fef2f2' : '#fff',
      }}
    >
      <div>
        <div
          style={{ fontSize: 14, fontWeight: 600, color: danger && on ? '#dc2626' : brand.navy }}
        >
          {label}
        </div>
        <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>{desc}</div>
      </div>
      <Toggle ariaLabel={label} disabled={disabled} on={on} onToggle={onToggle} />
    </div>
  );
}

function Overlay({ children, onClose, title }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10,35,66,0.55)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 18,
          border: `1px solid ${brand.border}`,
          padding: 28,
          width: 440,
          maxWidth: '90vw',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 25px 60px rgba(10,35,66,0.22)',
        }}
      >
        {title && (
          <h3
            style={{
              margin: '0 0 20px',
              fontSize: 18,
              fontWeight: 800,
              color: brand.navy,
              fontFamily: fonts.heading,
            }}
          >
            {title}
          </h3>
        )}
        {children}
      </div>
    </div>
  );
}

function SmallBtn({ title, onClick, icon }) {
  return (
    <button
      type="button"
      className="settings-small-btn"
      title={title}
      onClick={onClick}
      style={{
        width: 32,
        height: 32,
        borderRadius: 8,
        border: `1px solid ${brand.border}`,
        background: '#fff',
        color: '#475569',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
      }}
    >
      {icon}
    </button>
  );
}

/* ── Crisp inline icons for Settings sections & fields ── */
const BuildingIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"
    />
  </svg>
);
const PhoneIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"
    />
  </svg>
);
const MailIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M22 7l-10 7L2 7" />
  </svg>
);
const MapPinIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"
    />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
const ClockIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
  </svg>
);
const SlidersIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"
    />
  </svg>
);
const GlobeIcon = () => (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"
    />
  </svg>
);

/* ─────────────────────────────────────────────── */
/* Shared styles                                    */
/* ─────────────────────────────────────────────── */
const inputStyle = {
  ...sharedInputStyle,
};
const iconInputStyle = {
  ...sharedInputStyle,
  paddingLeft: 38,
};
const saveBtn = {
  ...sharedSolidBtn,
  padding: '10px 24px',
  fontSize: 13.5,
};
const outlineBtn = {
  ...sharedOutlineBtn,
  padding: '10px 20px',
  fontSize: 13.5,
};
const thStyle = {
  fontSize: 11,
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: 0.8,
};
