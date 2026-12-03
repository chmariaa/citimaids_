import { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { useSettings } from '../../hooks/useSettings';
import { formatSystemDate, formatSystemDateTime } from '../../utils/formatters';
import {
  brand,
  fonts,
  card,
  tabBtn,
  searchBar as searchBarToken,
  searchInput as searchInputToken,
  avatar,
  getClientAvatarColor,
} from './adminStyles';

// ── Status config (Pending or Resolved) ────────────────────────────────────────
const STATUS_TABS = [
  { key: 'all', label: 'All Inquiries' },
  { key: 'pending', label: 'Pending' },
  { key: 'resolved', label: 'Resolved' },
];

/**
 * Helper to determine requested service from inquiry data.
 * Checks explicit properties or gracefully detects from the message content.
 */
function getRequestedService(inquiry) {
  if (inquiry?.requested_service) return inquiry.requested_service;
  if (inquiry?.service) return inquiry.service;
  if (inquiry?.service_name) return inquiry.service_name;

  const msg = (inquiry?.message || '').toLowerCase();
  if (msg.includes('deep clean') || msg.includes('deep cleaning')) return 'Deep Cleaning';
  if (msg.includes('commercial') || msg.includes('office')) return 'Commercial Office Cleaning';
  if (
    msg.includes('move in') ||
    msg.includes('move-in') ||
    msg.includes('move out') ||
    msg.includes('move-out')
  ) {
    return 'Move In / Move Out Cleaning';
  }
  if (msg.includes('villa')) return 'Villa Deep Cleaning';
  if (msg.includes('residential') || msg.includes('home cleaning') || msg.includes('apartment')) {
    return 'Residential Cleaning';
  }
  if (
    msg.includes('sofa') ||
    msg.includes('carpet') ||
    msg.includes('upholstery') ||
    msg.includes('mattress')
  ) {
    return 'Upholstery & Carpet Cleaning';
  }
  if (msg.includes('disinfection') || msg.includes('sanitiz')) return 'Sanitization & Disinfection';
  if (msg.includes('maid') || msg.includes('hourly')) return 'Standard Maid Service';

  return 'General Cleaning Inquiry';
}

function InquiryStatusBadge({ status }) {
  const isPending = status === 'pending';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: 8,
        border: `1px solid ${isPending ? '#fcd34d' : '#86efac'}`,
        fontSize: 11.5,
        fontWeight: 700,
        color: isPending ? '#b45309' : '#047857',
        background: isPending ? '#fef3c7' : '#d1fae5',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: isPending ? '#d97706' : '#16a34a',
        }}
      />
      {isPending ? 'Pending' : 'Resolved'}
    </span>
  );
}

function initials(name = '') {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

function getContactLinks(inquiry) {
  const cleanPhone = (inquiry?.phone || '').replace(/\D/g, '');
  const hasPhone = cleanPhone.length >= 7;
  const hasEmail = Boolean(inquiry?.email && inquiry.email.trim());
  const requestedService = getRequestedService(inquiry);

  const waText = encodeURIComponent(
    `Hi ${inquiry?.name || 'there'}! Thank you for contacting CitiMaids regarding your inquiry about ${requestedService}. How can we assist you today?`
  );
  const waUrl = hasPhone ? `https://wa.me/${cleanPhone}?text=${waText}` : null;

  const emailSubject = encodeURIComponent(`CitiMaids Response - Inquiry for ${requestedService}`);
  const emailBody = encodeURIComponent(
    `Dear ${inquiry?.name || 'Customer'},\n\nThank you for reaching out to CitiMaids Cleaning Services.\n\nRegarding your inquiry:\n"${inquiry?.message || ''}"\n\n`
  );
  const mailtoUrl = hasEmail
    ? `mailto:${inquiry.email.trim()}?subject=${emailSubject}&body=${emailBody}`
    : null;

  return { cleanPhone, hasPhone, hasEmail, requestedService, waUrl, mailtoUrl };
}

// ── Manage & Respond Modal / Panel ─────────────────────────────────────────────
function ManageRespondModal({ inquiry, onClose, onSaved }) {
  const { settings } = useSettings();
  const [currentStatus, setCurrentStatus] = useState(inquiry.status || 'pending');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const isPending = currentStatus === 'pending';
  const { cleanPhone, hasPhone, hasEmail, requestedService, waUrl, mailtoUrl } =
    getContactLinks(inquiry);

  const handleToggleStatus = async () => {
    const newStatus = isPending ? 'replied' : 'pending';
    setUpdatingStatus(true);
    try {
      await api.patch(`/inquiries/${inquiry.id}/status`, { status: newStatus });
      setCurrentStatus(newStatus);
      if (onSaved) onSaved();
    } catch (err) {
      console.error('Failed to update inquiry status', err);
      alert('Could not update inquiry status. Please try again.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const overlay = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(10,35,66,0.55)',
    backdropFilter: 'blur(4px)',
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  };

  const modal = {
    background: '#ffffff',
    borderRadius: 20,
    padding: '28px 32px 32px',
    maxWidth: 540,
    width: '100%',
    boxShadow: '0 24px 60px rgba(10,35,66,0.22)',
    position: 'relative',
    maxHeight: '90vh',
    overflowY: 'auto',
    fontFamily: fonts.body,
    border: '1px solid #e2e8f0',
  };

  const avatarColor = getClientAvatarColor(inquiry.name || inquiry.id);

  return (
    <div style={overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={modal}>
        {/* Close Button */}
        <button
          onClick={onClose}
          type="button"
          title="Close modal"
          style={{
            position: 'absolute',
            top: 18,
            right: 18,
            width: 32,
            height: 32,
            borderRadius: '50%',
            border: 'none',
            background: '#f1f5f9',
            color: '#64748b',
            fontSize: 16,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#e2e8f0';
            e.currentTarget.style.color = '#0f172a';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#f1f5f9';
            e.currentTarget.style.color = '#64748b';
          }}
        >
          ✕
        </button>

        {/* 1. Customer Name and Inquiry Status (Pending or Resolved) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
          <div
            style={{
              ...avatar(avatarColor, 48),
              fontFamily: fonts.heading,
              fontSize: 18,
              boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            }}
          >
            {initials(inquiry.name)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2
              style={{
                fontSize: 19,
                fontWeight: 800,
                color: brand.navy,
                margin: 0,
                fontFamily: fonts.heading,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {inquiry.name}
            </h2>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginTop: 6,
                flexWrap: 'wrap',
              }}
            >
              {/* Inquiry Status Badge (Pending or Resolved) */}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '3px 10px',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  background: isPending ? '#fef3c7' : '#d1fae5',
                  color: isPending ? '#b45309' : '#047857',
                  border: `1px solid ${isPending ? '#fcd34d' : '#86efac'}`,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: isPending ? '#d97706' : '#16a34a',
                  }}
                />
                {isPending ? 'Pending' : 'Resolved'}
              </span>
              {inquiry.created_at && (
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  Received {formatSystemDateTime(inquiry.created_at, settings)}
                </span>
              )}

              {/* Status Toggle Action */}
              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={updatingStatus}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563eb',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: updatingStatus ? 'wait' : 'pointer',
                  textDecoration: 'underline',
                  padding: 0,
                  fontFamily: fonts.body,
                }}
              >
                {updatingStatus ? 'Updating…' : isPending ? 'Mark as Resolved' : 'Mark as Pending'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Requested Service */}
        <div
          style={{
            background: brand.softBg,
            border: `1px solid ${brand.border}`,
            borderRadius: 14,
            padding: '14px 16px',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: 0.6,
              marginBottom: 4,
            }}
          >
            Requested Service
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: brand.navy,
              fontFamily: fonts.heading,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: brand.royal,
              }}
            />
            {requestedService}
          </div>
        </div>

        {/* 3. Contact Info (Email and Phone Number) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 12,
            marginBottom: 16,
          }}
        >
          {/* Email */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '12px 14px',
            }}
          >
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
                marginBottom: 3,
              }}
            >
              Email Address
            </div>
            {hasEmail ? (
              <a
                href={mailtoUrl}
                style={{
                  color: '#2563eb',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: 13,
                  wordBreak: 'break-all',
                }}
              >
                {inquiry.email}
              </a>
            ) : (
              <span style={{ color: '#94a3b8', fontSize: 13, fontStyle: 'italic' }}>
                No email provided
              </span>
            )}
          </div>

          {/* Phone Number */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '12px 14px',
            }}
          >
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
                marginBottom: 3,
              }}
            >
              Phone Number
            </div>
            {hasPhone ? (
              <a
                href={waUrl || `tel:${cleanPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#16a34a',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                {inquiry.phone}
              </a>
            ) : (
              <span style={{ color: '#94a3b8', fontSize: 13, fontStyle: 'italic' }}>
                No phone provided
              </span>
            )}
          </div>
        </div>

        {/* 4. Full Customer Message */}
        <div style={{ marginBottom: 22 }}>
          <div
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: 0.6,
              marginBottom: 6,
            }}
          >
            Full Customer Message
          </div>
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '14px 16px',
              fontSize: 13.5,
              lineHeight: 1.65,
              color: '#1e293b',
              whiteSpace: 'pre-wrap',
              maxHeight: 180,
              overflowY: 'auto',
              fontFamily: fonts.body,
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.02)',
            }}
          >
            "{inquiry.message}"
          </div>
        </div>

        {/* 5. Contact Customer Section — ONLY TWO BUTTONS: WhatsApp & Email */}
        <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 18 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: brand.navy,
              textTransform: 'uppercase',
              letterSpacing: 0.8,
              marginBottom: 12,
              fontFamily: fonts.heading,
            }}
          >
            Contact Customer
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {/* WhatsApp Button */}
            <button
              type="button"
              disabled={!hasPhone}
              onClick={() => {
                if (hasPhone && waUrl) {
                  window.open(waUrl, '_blank', 'noopener,noreferrer');
                }
              }}
              title={
                hasPhone
                  ? `Open WhatsApp conversation with ${inquiry.phone}`
                  : 'Customer did not provide a phone number'
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '12px 18px',
                borderRadius: 12,
                border: 'none',
                background: hasPhone
                  ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
                  : '#f1f5f9',
                color: hasPhone ? '#ffffff' : '#94a3b8',
                fontSize: 13.5,
                fontWeight: 700,
                cursor: hasPhone ? 'pointer' : 'not-allowed',
                boxShadow: hasPhone ? '0 4px 12px rgba(22, 163, 74, 0.25)' : 'none',
                transition: 'all 0.15s ease-in-out',
                fontFamily: fonts.heading,
              }}
              onMouseEnter={(e) => {
                if (hasPhone) e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                if (hasPhone) e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2zm.01 17.01c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.03 8.03 0 01-1.23-4.24c0-4.42 3.6-8.02 8.03-8.02 2.14 0 4.16.84 5.68 2.35a8.03 8.03 0 012.35 5.68c0 4.43-3.6 8.03-8.04 8.09z" />
              </svg>
              <span>WhatsApp</span>
            </button>

            {/* Email Button */}
            <button
              type="button"
              disabled={!hasEmail}
              onClick={() => {
                if (hasEmail && mailtoUrl) {
                  window.location.href = mailtoUrl;
                }
              }}
              title={
                hasEmail
                  ? `Open email draft to ${inquiry.email}`
                  : 'Customer did not provide an email address'
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '12px 18px',
                borderRadius: 12,
                border: 'none',
                background: hasEmail
                  ? `linear-gradient(135deg, ${brand.navy} 0%, ${brand.midBlue} 100%)`
                  : '#f1f5f9',
                color: hasEmail ? '#ffffff' : '#94a3b8',
                fontSize: 13.5,
                fontWeight: 700,
                cursor: hasEmail ? 'pointer' : 'not-allowed',
                boxShadow: hasEmail ? '0 4px 12px rgba(10, 35, 66, 0.25)' : 'none',
                transition: 'all 0.15s ease-in-out',
                fontFamily: fonts.heading,
              }}
              onMouseEnter={(e) => {
                if (hasEmail) e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                if (hasEmail) e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <svg
                width="18"
                height="18"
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
              <span>Email</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Inquiries Panel Main Component ─────────────────────────────────────────────
export default function InquiriesPanel({ onPendingCountChange }) {
  const { settings } = useSettings();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [modalTarget, setModalTarget] = useState(null);

  const fetchInquiries = () => {
    setLoading(true);
    api
      .get('/admin/inquiries')
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : [];
        setInquiries(list);
        const pendingCount = list.filter((i) => i.status === 'pending').length;
        if (onPendingCountChange) onPendingCountChange(pendingCount);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchInquiries();
  }, []);

  // ── Counts per tab (Pending vs Resolved) ───────────────────────────────────
  const counts = useMemo(() => {
    const c = { all: inquiries.length, pending: 0, resolved: 0 };
    inquiries.forEach((inq) => {
      if (inq.status === 'pending') {
        c.pending++;
      } else {
        c.resolved++;
      }
    });
    return c;
  }, [inquiries]);

  // ── Filtered list ───────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = inquiries;
    if (tab === 'pending') {
      list = list.filter((inq) => inq.status === 'pending');
    } else if (tab === 'resolved') {
      list = list.filter((inq) => inq.status !== 'pending');
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (inq) =>
          inq.name.toLowerCase().includes(q) ||
          inq.email.toLowerCase().includes(q) ||
          (inq.phone ?? '').toLowerCase().includes(q) ||
          inq.message.toLowerCase().includes(q) ||
          getRequestedService(inq).toLowerCase().includes(q)
      );
    }
    return list;
  }, [inquiries, tab, search]);

  return (
    <div>
      {/* Filter Tabs & Search Bar Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        {/* Status Tab Filter Buttons (Pending / Resolved) */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {STATUS_TABS.map((t) => {
            const isSelected = tab === t.key;
            const count = counts[t.key] ?? 0;
            return (
              <button
                key={t.key}
                type="button"
                style={{
                  ...tabBtn(isSelected),
                  fontFamily: fonts.heading,
                  border: isSelected ? '1.5px solid transparent' : `1.5px solid ${brand.border}`,
                  boxSizing: 'border-box',
                  height: 38,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap',
                  userSelect: 'none',
                }}
                onClick={() => setTab(t.key)}
              >
                <span>{t.label}</span>
                {count > 0 && (
                  <span
                    style={{
                      padding: '1px 7px',
                      borderRadius: 12,
                      fontSize: 11,
                      fontWeight: 800,
                      background: isSelected ? 'rgba(255, 255, 255, 0.25)' : '#f1f5f9',
                      color: isSelected ? '#ffffff' : '#64748b',
                      transition: 'background 0.15s, color 0.15s',
                    }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Bar matching Bookings/Clients */}
        <div
          style={{
            ...searchBarToken,
            maxWidth: 360,
            flex: '1 1 240px',
            boxShadow: '0 2px 6px rgba(10,35,66,0.02)',
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2.2"
          >
            <circle cx="11" cy="11" r="8" />
            <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
          </svg>
          <input
            style={searchInputToken}
            placeholder="Search by name, email, phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              type="button"
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                fontSize: 14,
                padding: '2px 6px',
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Inquiries Table Card */}
      <div data-card-container="true" style={{ ...card, overflow: 'hidden', width: '100%' }}>
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div style={{ minWidth: 780 }}>
            {/* Header row */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1.6fr) 110px 105px 96px',
                gap: 12,
                padding: '14px 20px',
                background: brand.softBg,
                borderBottom: `1px solid ${brand.border}`,
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
                fontSize: 10,
                fontWeight: 700,
                color: '#64748b',
                letterSpacing: 0.8,
                textTransform: 'uppercase',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                VISITOR & INQUIRY
              </span>
              <span
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                CONTACT DETAILS
              </span>
              <span
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                RECEIVED
              </span>
              <span
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                STATUS
              </span>
              <span style={{ minWidth: 0, textAlign: 'right' }}>ACTIONS</span>
            </div>

            {/* Content */}
            {loading ? (
              <div
                style={{ padding: '60px 0', textAlign: 'center', color: '#94a3b8', fontSize: 14 }}
              >
                Loading customer inquiries…
              </div>
            ) : filtered.length === 0 ? (
              <div
                style={{ padding: '60px 0', textAlign: 'center', color: '#94a3b8', fontSize: 14 }}
              >
                {search
                  ? 'No inquiries matching your search.'
                  : 'No customer inquiries in this category.'}
              </div>
            ) : (
              filtered.map((inq, index) => {
                const { cleanPhone, hasPhone, hasEmail, waUrl, mailtoUrl } = getContactLinks(inq);
                const isLast = index === filtered.length - 1;
                const inqAvatarColor = getClientAvatarColor(inq.name || inq.id);

                return (
                  <div
                    key={inq.id}
                    style={{
                      borderBottom: isLast ? 'none' : '1px solid #f1f5f9',
                      background: '#ffffff',
                      borderBottomLeftRadius: isLast ? 18 : 0,
                      borderBottomRightRadius: isLast ? 18 : 0,
                      transition: 'background 0.15s',
                    }}
                  >
                    <div
                      onClick={() => setModalTarget(inq)}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1.6fr) 110px 105px 96px',
                        gap: 12,
                        padding: '16px 20px',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                    >
                      {/* Visitor & Snippet */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <div
                          style={{
                            ...avatar(inqAvatarColor, 38),
                            fontFamily: fonts.heading,
                          }}
                        >
                          {initials(inq.name)}
                        </div>
                        <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
                          <div
                            style={{
                              fontWeight: 700,
                              color: brand.navy,
                              fontSize: 13.5,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              fontFamily: fonts.heading,
                            }}
                          >
                            {inq.name}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: '#64748b',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              marginTop: 2,
                              fontStyle: 'italic',
                            }}
                          >
                            "{inq.message}"
                          </div>
                        </div>
                      </div>

                      {/* Contact Details — Plain text email and phone ONLY (no icons) */}
                      <div
                        style={{
                          fontSize: 13,
                          color: '#334155',
                          minWidth: 0,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {hasEmail ? (
                            <a
                              href={`mailto:${inq.email}`}
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                color: '#2563eb',
                                textDecoration: 'none',
                                fontWeight: 600,
                                fontSize: 13,
                              }}
                            >
                              {inq.email}
                            </a>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: 12 }}>No email</span>
                          )}
                        </div>
                        <div
                          style={{
                            marginTop: 2,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {hasPhone ? (
                            <a
                              href={`https://wa.me/${cleanPhone}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                color: '#16a34a',
                                textDecoration: 'none',
                                fontWeight: 600,
                                fontSize: 12,
                              }}
                            >
                              {inq.phone}
                            </a>
                          ) : inq.phone ? (
                            <span style={{ color: '#64748b', fontSize: 12 }}>{inq.phone}</span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: 11 }}>
                              No phone provided
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Date */}
                      <div
                        style={{
                          fontSize: 12,
                          color: '#64748b',
                          minWidth: 0,
                          flexShrink: 0,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatSystemDate(inq.created_at, settings)}
                      </div>

                      {/* Status Badge (Pending or Resolved) */}
                      <div style={{ minWidth: 0, flexShrink: 0 }}>
                        <InquiryStatusBadge status={inq.status} />
                      </div>

                      {/* Actions — Direct WhatsApp & Email Icon Buttons */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 8,
                          minWidth: 0,
                          flexShrink: 0,
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* WhatsApp Icon Button */}
                        <button
                          type="button"
                          disabled={!hasPhone}
                          aria-label={
                            hasPhone
                              ? `Message ${inq.name} on WhatsApp`
                              : 'No phone number provided'
                          }
                          title={
                            hasPhone
                              ? `Chat on WhatsApp (${inq.phone})`
                              : 'Customer did not provide a phone number'
                          }
                          onClick={() => {
                            if (hasPhone && waUrl) {
                              window.open(waUrl, '_blank', 'noopener,noreferrer');
                            }
                          }}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            border: hasPhone ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
                            background: hasPhone ? '#dcfce7' : '#f8fafc',
                            color: hasPhone ? '#15803d' : '#cbd5e1',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: hasPhone ? 'pointer' : 'not-allowed',
                            transition: 'all 0.15s ease',
                            padding: 0,
                          }}
                          onMouseEnter={(e) => {
                            if (hasPhone) {
                              e.currentTarget.style.background = '#bbf7d0';
                              e.currentTarget.style.transform = 'translateY(-1px)';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (hasPhone) {
                              e.currentTarget.style.background = '#dcfce7';
                              e.currentTarget.style.transform = 'translateY(0)';
                            }
                          }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2zm.01 17.01c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.03 8.03 0 01-1.23-4.24c0-4.42 3.6-8.02 8.03-8.02 2.14 0 4.16.84 5.68 2.35a8.03 8.03 0 012.35 5.68c0 4.43-3.6 8.03-8.04 8.09z" />
                          </svg>
                        </button>

                        {/* Email Icon Button */}
                        <button
                          type="button"
                          disabled={!hasEmail}
                          aria-label={hasEmail ? `Email ${inq.name}` : 'No email address provided'}
                          title={
                            hasEmail
                              ? `Send email to ${inq.email}`
                              : 'Customer did not provide an email address'
                          }
                          onClick={() => {
                            if (hasEmail && mailtoUrl) {
                              window.location.href = mailtoUrl;
                            }
                          }}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            border: hasEmail ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                            background: hasEmail ? '#eff6ff' : '#f8fafc',
                            color: hasEmail ? '#1d4ed8' : '#cbd5e1',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: hasEmail ? 'pointer' : 'not-allowed',
                            transition: 'all 0.15s ease',
                            padding: 0,
                          }}
                          onMouseEnter={(e) => {
                            if (hasEmail) {
                              e.currentTarget.style.background = '#dbeafe';
                              e.currentTarget.style.transform = 'translateY(-1px)';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (hasEmail) {
                              e.currentTarget.style.background = '#eff6ff';
                              e.currentTarget.style.transform = 'translateY(0)';
                            }
                          }}
                        >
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
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Manage & Respond Modal */}
      {modalTarget && (
        <ManageRespondModal
          inquiry={modalTarget}
          onClose={() => setModalTarget(null)}
          onSaved={fetchInquiries}
        />
      )}
    </div>
  );
}
