import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useSettings } from '../../hooks/useSettings';
import { getBookingStatusMap } from '../../utils/bookingStatuses';
import { formatCurrency, formatSystemDate } from '../../utils/formatters';
import {
  brand,
  fonts,
  card,
  solidBtn,
  outlineBtn,
  statusBadge,
  idBadge,
  avatar,
  getClientAvatarColor,
} from './adminStyles';

// ── Pure-CSS 7-Day Trend Chart ────────────────────────────────────────────────
function MiniBarChart({ bars, settings }) {
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 80, paddingTop: 10 }}>
      {bars.map((b, i) => {
        const heightPct = Math.max(Math.round((b.value / max) * 100), 10);
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
              flex: 1,
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: b.today ? brand.royal : '#64748b',
              }}
            >
              {b.value}
            </span>
            <div
              style={{
                width: '100%',
                maxWidth: 36,
                height: `${heightPct}%`,
                minHeight: 8,
                background: b.today
                  ? 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)'
                  : 'linear-gradient(180deg, #cbd5e1 0%, #94a3b8 100%)',
                borderRadius: '6px 6px 0 0',
                transition: 'height 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: b.today ? '0 4px 10px rgba(37, 99, 235, 0.25)' : 'none',
              }}
              title={`${b.label}: ${b.value} bookings (${b.revenue || formatCurrency(0, settings, { compact: true })})`}
            />
            <span
              style={{
                fontSize: 11,
                fontWeight: b.today ? 800 : 600,
                color: b.today ? brand.royal : '#94a3b8',
                whiteSpace: 'nowrap',
              }}
            >
              {b.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── Borderless Ghost WhatsApp icon matching Bookings ───────────────────────────
function WhatsAppIcon({ phone }) {
  const clean = (phone || '').replace(/[^0-9+]/g, '');
  const href = `https://wa.me/${clean.startsWith('+') ? clean.slice(1) : clean}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title="Contact Client on WhatsApp"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        borderRadius: 8,
        border: 'none',
        background: 'transparent',
        color: '#16a34a',
        textDecoration: 'none',
        cursor: 'pointer',
        transition: 'background 0.15s',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
      </svg>
    </a>
  );
}

// ── Borderless Ghost View (eye) button matching Bookings ───────────────────────
function ViewIcon({ onClick }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="View booking details"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        borderRadius: 8,
        border: 'none',
        background: 'transparent',
        color: '#2563eb',
        cursor: 'pointer',
        transition: 'background 0.15s',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      <svg
        width="16"
        height="16"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  );
}

// ── Hover button utility with consistent micro-interaction across admin ───────
function HoverBtn({
  children,
  onClick,
  base = {},
  hoverStyle = {},
  type = 'button',
  disabled = false,
  title,
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...base,
        ...(hovered && !disabled ? hoverStyle : {}),
        transition: 'all 0.15s ease-in-out',
      }}
    >
      {children}
    </button>
  );
}

// ── Helper to extract clean neighborhood / community from address ─────────────
function extractCommunity(address) {
  if (!address) return 'UAE Metropolitan';
  const lower = address.toLowerCase();
  if (lower.includes('reem')) return 'Al Reem Island, Abu Dhabi';
  if (lower.includes('saadiyat')) return 'Saadiyat Island, Abu Dhabi';
  if (lower.includes('yas')) return 'Yas Island, Abu Dhabi';
  if (lower.includes('khalidiya') || lower.includes('khalidiyah'))
    return 'Al Khalidiyah, Abu Dhabi';
  if (lower.includes('marina')) return 'Dubai Marina, Dubai';
  if (lower.includes('downtown')) return 'Downtown Dubai';
  if (lower.includes('jbr') || lower.includes('jumeirah beach')) return 'JBR, Dubai';
  if (lower.includes('jumeirah')) return 'Jumeirah, Dubai';
  if (lower.includes('business bay')) return 'Business Bay, Dubai';
  if (lower.includes('sharjah') || lower.includes('nahda')) return 'Al Nahda, Sharjah';
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0]}, ${parts[1]}`;
  return address.length > 28 ? address.slice(0, 28) + '...' : address;
}

// ── Helper to extract time slot from booking fields or notes ──────────────────
function extractTimeSlot(b) {
  if (b.preferred_time) return b.preferred_time;
  if (b.time) return b.time;
  if (b.notes) {
    const match = b.notes.match(/Time:\s*([^|]+)/i);
    if (match && match[1]) return match[1].trim();
  }
  return '09:00 AM - 01:00 PM';
}

export default function Dashboard() {
  const { settings } = useSettings();
  const statusMap = useMemo(
    () => getBookingStatusMap(settings?.booking_statuses),
    [settings?.booking_statuses]
  );
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [todayDispatch, setTodayDispatch] = useState([]);
  const [demandData, setDemandData] = useState([]);
  const [pendingAlerts, setPendingAlerts] = useState({ unpaidCount: 0, unconfirmedCount: 0 });
  const [weekTrend, setWeekTrend] = useState([]);
  const [emirateCoverage, setEmirateCoverage] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, payRes, bookRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/payments', { params: { per_page: 100 } }).catch(() => ({ data: { data: [] } })),
        api.get('/bookings', { params: { per_page: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);

      const dashData = dashRes.data || {};
      setStats(dashData.stats || null);
      setRecent(dashData.recent_bookings || []);
      setTodayDispatch(dashData.today_dispatch || []);

      setDemandData(
        Array.isArray(dashData.demand_distribution) ? dashData.demand_distribution : []
      );
      if (dashData.emirate_coverage?.length) {
        setEmirateCoverage(dashData.emirate_coverage);
      }

      // ── Pending alerts from live data ──
      const allPayments = payRes.data?.data || payRes.data || [];
      const allBookings = bookRes.data?.data || bookRes.data || [];
      const unpaidCount = Array.isArray(allPayments)
        ? allPayments.filter((p) => p.status === 'unpaid' || p.payment_status === 'unpaid').length
        : 0;
      const unconfirmedCount = Array.isArray(allBookings)
        ? allBookings.filter((b) => b.status === 'pending').length
        : 0;
      setPendingAlerts({ unpaidCount, unconfirmedCount });

      // ── 7-Day booking & revenue trend ──
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const today = new Date();
      const trend = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() - (6 - i));
        const dateStr = d.toISOString().split('T')[0];
        const isToday = i === 6;
        const matchingBookings = Array.isArray(allBookings)
          ? allBookings.filter((b) => b.created_at?.startsWith(dateStr))
          : [];
        const count = matchingBookings.length;
        const revenue = matchingBookings.reduce(
          (sum, b) => sum + Number(b.total_amount || b.service?.base_price || 0),
          0
        );
        return {
          label: days[d.getDay()],
          value: count,
          revenue: `AED ${revenue.toLocaleString()}`,
          today: isToday,
          date: dateStr,
        };
      });
      setWeekTrend(trend);

      // ── Emirate coverage fallback if not from backend ──
      if (
        (!dashData.emirate_coverage || dashData.emirate_coverage.length === 0) &&
        Array.isArray(allBookings) &&
        allBookings.length > 0
      ) {
        const emirateCounts = { Dubai: 0, 'Abu Dhabi': 0, Sharjah: 0 };
        allBookings.forEach((b) => {
          const addr = (b.address || '').toLowerCase();
          if (
            addr.includes('dubai') ||
            addr.includes('marina') ||
            addr.includes('jbr') ||
            addr.includes('downtown')
          ) {
            emirateCounts['Dubai']++;
          } else if (addr.includes('sharjah') || addr.includes('nahda')) {
            emirateCounts['Sharjah']++;
          } else {
            emirateCounts['Abu Dhabi']++;
          }
        });
        const total = allBookings.length;
        const coverage = [
          {
            name: 'Dubai',
            count: emirateCounts['Dubai'],
            pct: total > 0 ? Math.round((emirateCounts['Dubai'] / total) * 100) : 0,
            color: '#2563eb',
          },
          {
            name: 'Abu Dhabi',
            count: emirateCounts['Abu Dhabi'],
            pct: total > 0 ? Math.round((emirateCounts['Abu Dhabi'] / total) * 100) : 0,
            color: '#059669',
          },
          {
            name: 'Sharjah',
            count: emirateCounts['Sharjah'],
            pct: total > 0 ? Math.round((emirateCounts['Sharjah'] / total) * 100) : 0,
            color: '#d97706',
          },
        ];
        setEmirateCoverage(coverage);
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err);
      setError(
        err.response?.data?.message ||
          'Unable to load dashboard metrics right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const todayFormatted = formatSystemDate(new Date(), settings, { includeWeekday: true });

  if (loading) {
    return (
      <div
        style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: brand.navy,
            fontSize: 15,
            fontWeight: 700,
            fontFamily: fonts.heading,
          }}
        >
          <div
            style={{
              width: 18,
              height: 18,
              border: `3px solid ${brand.royal}`,
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
            }}
          />
          Loading CitiMaids Operations Hub...
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        style={{
          ...card,
          padding: '40px 28px',
          textAlign: 'center',
          maxWidth: 520,
          margin: '48px auto',
        }}
      >
        <h2
          style={{
            margin: '0 0 8px',
            fontSize: 18,
            fontWeight: 800,
            color: brand.navy,
            fontFamily: fonts.heading,
          }}
        >
          Dashboard Unavailable
        </h2>
        <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#475569' }}>{error}</p>
        <HoverBtn
          onClick={fetchDashboard}
          base={solidBtn}
          hoverStyle={{
            opacity: 0.9,
            transform: 'translateY(-1px)',
          }}
        >
          Retry
        </HoverBtn>
      </div>
    );
  }

  const totalBookings = stats?.total_bookings ?? stats?.total ?? 0;
  const pendingCount = stats?.pending || 0;
  const confirmedCount = stats?.confirmed || 0;
  const dispatchedCount = stats?.dispatched || 0;
  const completedCount = stats?.completed || 0;
  const totalClients = stats?.total_clients ?? 0;
  const realRevenue = Number(stats?.total_revenue ?? 0);
  const pipelineRevenue = Number(stats?.pipeline_revenue ?? 0);

  const statCards = [
    {
      label: 'TOTAL BOOKINGS',
      value: totalBookings,
      color: '#2563eb',
      iconBg: '#dbeafe',
      subtitle: `${confirmedCount} confirmed · ${pendingCount} pending`,
      icon: (
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      ),
    },
    {
      label: 'ACTIVE SERVICES',
      value: stats?.active_services ?? 0,
      color: '#059669',
      iconBg: '#d1fae5',
      subtitle: 'Live on customer booking',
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
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
    {
      label: 'TOTAL CLIENTS',
      value: totalClients,
      color: '#64748b',
      iconBg: '#f1f5f9',
      subtitle: stats?.repeat_client_rate
        ? `${stats.repeat_client_rate}% repeat client rate`
        : 'Registered CRM clients',
      icon: (
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
        </svg>
      ),
    },
    {
      label: 'COLLECTED REVENUE',
      value: formatCurrency(realRevenue, settings, { decimals: 0 }),
      color: '#7c3aed',
      iconBg: '#ede9fe',
      subtitle:
        pipelineRevenue > 0
          ? `${formatCurrency(pipelineRevenue, settings, { decimals: 0 })} in pipeline`
          : 'From completed services',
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
            d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
  ];

  const demandDistribution = demandData.map((item) => ({
    ...item,
    displayRevenue: item.revenue || item.rate || 'AED 0',
  }));

  // Jobs for "Today's Dispatch & Crew Schedule"
  const dispatchList =
    todayDispatch.length > 0
      ? todayDispatch
      : recent.filter((b) => b.status === 'confirmed').length > 0
        ? recent.filter((b) => b.status === 'confirmed')
        : recent.slice(0, 3);

  // Pending action alerts
  const alerts = [
    pendingAlerts.unconfirmedCount > 0 && {
      icon: (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: '#fef3c7',
            color: '#d97706',
            flexShrink: 0,
          }}
        >
          <svg
            width="15"
            height="15"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
            />
          </svg>
        </span>
      ),
      text: `${pendingAlerts.unconfirmedCount} unconfirmed booking${pendingAlerts.unconfirmedCount > 1 ? 's' : ''} need dispatch`,
      color: '#d97706',
      bg: '#fffbeb',
      border: '#fde68a',
      link: '/admin/bookings',
    },
    pendingAlerts.unpaidCount > 0 && {
      icon: (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: '#fee2e2',
            color: '#dc2626',
            flexShrink: 0,
          }}
        >
          <svg
            width="15"
            height="15"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
        </span>
      ),
      text: `${pendingAlerts.unpaidCount} unpaid invoice${pendingAlerts.unpaidCount > 1 ? 's' : ''} awaiting cash collection`,
      color: '#dc2626',
      bg: '#fef2f2',
      border: '#fecaca',
      link: '/admin/billing',
    },
  ].filter(Boolean);

  return (
    <div style={{ fontFamily: fonts.body }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .dashboard-header-card { padding: 30px 36px; }
        .dashboard-header-title { font-size: 30px; }
        .dashboard-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 18px;
          margin-bottom: 24px;
        }
        .dashboard-twocol-grid {
          display: grid;
          grid-template-columns: 1.8fr 1fr;
          gap: 24px;
          align-items: start;
        }
        @media (max-width: 1200px) {
          .dashboard-kpi-grid { grid-template-columns: repeat(2, 1fr); gap: 14px; }
        }
        @media (max-width: 1024px) {
          .dashboard-header-card { padding: 22px 20px !important; }
          .dashboard-header-title { font-size: 24px !important; }
          .dashboard-twocol-grid { grid-template-columns: 1fr; gap: 20px; }
        }
        @media (max-width: 600px) {
          .dashboard-header-card { padding: 18px 16px !important; }
          .dashboard-header-title { font-size: 20px !important; }
          .dashboard-kpi-grid { grid-template-columns: 1fr; gap: 12px; }
          .dashboard-recent-row { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
          .dashboard-dispatch-row { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
        }
      `}</style>

      {/* ═══ Executive Operations Command Header ═══ */}
      <div
        className="dashboard-header-card"
        style={{
          background: 'linear-gradient(135deg, #061429 0%, #0A2342 55%, #1E3A8A 100%)',
          borderRadius: 22,
          color: '#fff',
          marginBottom: 28,
          boxShadow: '0 12px 36px rgba(10,35,66,0.18)',
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -60,
            right: -40,
            width: 240,
            height: 240,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(96,165,250,0.18) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 20,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 12px',
                borderRadius: 20,
                background: 'rgba(255,255,255,0.1)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.14)',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 1,
                color: '#93c5fd',
                marginBottom: 10,
                textTransform: 'uppercase',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: '#34d399',
                  boxShadow: '0 0 10px #34d399',
                }}
              />
              UAE Operations Hub · Dubai · Abu Dhabi · Sharjah
            </div>
            <h1
              className="dashboard-header-title"
              style={{
                fontWeight: 800,
                margin: '0 0 6px',
                fontFamily: fonts.heading,
                letterSpacing: '-0.5px',
                color: '#fff',
              }}
            >
              Operations Command Center
            </h1>
            <p
              style={{
                color: '#bfdbfe',
                fontSize: 14,
                margin: 0,
                fontWeight: 500,
                maxWidth: 520,
                lineHeight: 1.5,
              }}
            >
              Real-time booking dispatch, field crew monitoring, and regional revenue metrics across
              Dubai, Abu Dhabi & Sharjah.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 16px',
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 12,
                color: '#fff',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              <svg
                width="15"
                height="15"
                fill="none"
                viewBox="0 0 24 24"
                stroke="#60a5fa"
                strokeWidth="2"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              {todayFormatted}
            </div>
            <HoverBtn
              onClick={() => navigate('/admin/bookings', { state: { openNewBooking: true } })}
              base={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 18px',
                background: '#fff',
                color: brand.navy,
                border: 'none',
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
              }}
              hoverStyle={{
                opacity: 0.92,
                transform: 'translateY(-1px)',
                boxShadow: '0 8px 22px rgba(0,0,0,0.25)',
              }}
            >
              <svg
                width="14"
                height="14"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              New Booking
            </HoverBtn>
            <HoverBtn
              onClick={() => window.open('/', '_blank', 'noopener,noreferrer')}
              base={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '10px 16px',
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 12,
                color: '#fff',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
              hoverStyle={{
                background: 'rgba(255,255,255,0.22)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 14px rgba(0,0,0,0.20)',
              }}
            >
              <span>Live Site</span>
              <svg
                width="13"
                height="13"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
            </HoverBtn>
          </div>
        </div>
      </div>

      {/* ═══ Primary Executive KPI Row (Matching Services.jsx clean card styling) ═══ */}
      <div className="dashboard-kpi-grid">
        {statCards.map((c, i) => (
          <div
            key={i}
            style={{
              ...card,
              padding: '18px 20px',
              borderLeft: `4px solid ${c.color}`,
              transition: 'transform 0.15s, box-shadow 0.15s',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                }}
              >
                {c.label}
              </span>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: c.iconBg,
                  color: c.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {c.icon}
              </span>
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: brand.navy,
                fontFamily: fonts.heading,
              }}
            >
              {c.value}
            </div>
            {c.subtitle && (
              <div
                style={{
                  fontSize: 12,
                  color: c.color,
                  fontWeight: 600,
                  marginTop: 4,
                }}
              >
                {c.subtitle}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ═══ Two-Column Operations Layout ═══ */}
      <div className="dashboard-twocol-grid">
        {/* ── LEFT COLUMN ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* 1. Recent Booking Inquiries (with direct WhatsApp & View actions) */}
          <div style={{ ...card, padding: '26px 28px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 20,
                paddingBottom: 16,
                borderBottom: `1px solid ${brand.border}`,
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: 0,
                    fontFamily: fonts.heading,
                  }}
                >
                  Recent Booking Inquiries
                </h2>
                <p style={{ color: '#64748b', fontSize: 13, margin: '3px 0 0' }}>
                  Customer appointments received through the online booking system
                </p>
              </div>
              <HoverBtn
                onClick={() => navigate('/admin/bookings')}
                base={{
                  ...outlineBtn,
                  padding: '8px 16px',
                  fontSize: 12.5,
                  color: brand.royal,
                  borderColor: '#bfdbfe',
                  background: '#eff6ff',
                }}
                hoverStyle={{
                  background: '#dbeafe',
                  borderColor: '#93c5fd',
                  transform: 'translateY(-1px)',
                  boxShadow: '0 4px 14px rgba(37,99,235,0.18)',
                }}
              >
                View All →
              </HoverBtn>
            </div>

            {recent.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    background: '#eff6ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px',
                    color: brand.royal,
                  }}
                >
                  <svg
                    width="26"
                    height="26"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </div>
                <h3
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: '0 0 6px',
                    fontFamily: fonts.heading,
                  }}
                >
                  Operations Ready for Bookings
                </h3>
                <p
                  style={{
                    color: '#64748b',
                    fontSize: 13,
                    maxWidth: 380,
                    margin: '0 auto 20px',
                    lineHeight: 1.5,
                  }}
                >
                  When clients submit appointments, they appear here instantly.
                </p>
                <HoverBtn
                  onClick={() => window.open('/book', '_blank', 'noopener,noreferrer')}
                  base={{ ...solidBtn, padding: '9px 20px', fontSize: 12.5 }}
                  hoverStyle={{
                    opacity: 0.88,
                    transform: 'translateY(-1px)',
                    boxShadow: '0 6px 20px rgba(10,35,66,0.30)',
                  }}
                >
                  Test Public Booking Flow →
                </HoverBtn>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {recent.map((b) => {
                  const initials = b.client?.name
                    ? b.client.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)
                    : 'CM';
                  const avatarColor = getClientAvatarColor(b.client);
                  const phone = b.client?.contact_number || b.client?.phone || '';

                  return (
                    <div
                      key={b.id}
                      className="dashboard-recent-row"
                      onClick={() => navigate(`/admin/bookings/${b.id}`)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '14px 10px',
                        borderBottom: '1px solid #f1f5f9',
                        borderRadius: 12,
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                        gap: 10,
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      {/* Left: avatar + info */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <div style={avatar(avatarColor, 40)}>{initials}</div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: brand.navy,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {b.client?.name || 'Client'}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: '#64748b',
                              marginTop: 2,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <span style={{ fontWeight: 600, color: brand.royal }}>
                              {b.service?.name || 'Service'}
                            </span>
                            <span>•</span>
                            <span>
                              {b.preferred_date
                                ? formatSystemDate(b.preferred_date, settings)
                                : '—'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: amount + status + 22px gap + borderless ghost action buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: brand.navy }}>
                          {b.total_amount
                            ? formatCurrency(b.total_amount, settings, { compact: true })
                            : b.service?.base_price
                              ? formatCurrency(b.service.base_price, settings, { compact: true })
                              : '—'}
                        </span>
                        <span
                          style={{
                            ...statusBadge(b.status, settings?.booking_statuses),
                            marginLeft: 8,
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: 'currentColor',
                            }}
                          />
                          {statusMap[b.status]?.label ||
                            b.status?.charAt(0).toUpperCase() + b.status?.slice(1)}
                        </span>
                        <span style={{ ...idBadge, marginLeft: 8 }}>
                          #{String(b.id).padStart(4, '0')}
                        </span>
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 22 }}
                        >
                          {phone && <WhatsAppIcon phone={phone} />}
                          <ViewIcon onClick={() => navigate(`/admin/bookings/${b.id}`)} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Today's Dispatch & Crew Schedule (Fills empty bottom-left space) */}
          <div style={{ ...card, padding: '24px 26px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 18,
                paddingBottom: 14,
                borderBottom: `1px solid ${brand.border}`,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h3
                    style={{
                      fontSize: 16,
                      fontWeight: 800,
                      color: brand.navy,
                      margin: 0,
                      fontFamily: fonts.heading,
                    }}
                  >
                    Today's Dispatch Schedule
                  </h3>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '2px 8px',
                      borderRadius: 12,
                      background: '#ecfdf5',
                      color: '#059669',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    <span
                      style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }}
                    />
                    Today's Appointments
                  </span>
                </div>
                <p style={{ color: '#64748b', fontSize: 12.5, margin: '3px 0 0' }}>
                  Real-time scheduled appointments, time slots, and community dispatch
                </p>
              </div>
              <HoverBtn
                onClick={() => navigate('/admin/bookings')}
                base={{
                  ...outlineBtn,
                  padding: '7px 14px',
                  fontSize: 12,
                  color: brand.royal,
                  borderColor: '#bfdbfe',
                  background: '#eff6ff',
                }}
                hoverStyle={{
                  background: '#dbeafe',
                  borderColor: '#93c5fd',
                  transform: 'translateY(-1px)',
                  boxShadow: '0 4px 14px rgba(37,99,235,0.18)',
                }}
              >
                Dispatch Hub →
              </HoverBtn>
            </div>

            {dispatchList.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '28px 16px',
                  color: '#64748b',
                  fontSize: 13,
                }}
              >
                No active jobs dispatched for today. Field specialists are on standby.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {dispatchList.map((job) => {
                  const community = extractCommunity(job.address || job.client?.address);
                  const timeSlot = extractTimeSlot(job);
                  const phone = job.client?.contact_number || job.client?.phone || '';

                  return (
                    <div
                      key={job.id}
                      className="dashboard-dispatch-row"
                      onClick={() => navigate(`/admin/bookings/${job.id}`)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '14px 10px',
                        borderBottom: '1px solid #f1f5f9',
                        borderRadius: 10,
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                        gap: 12,
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      {/* Left: Time & Community with Service in clean secondary text */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            padding: '6px 10px',
                            borderRadius: 8,
                            background: '#eff6ff',
                            color: brand.royal,
                            fontSize: 11.5,
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                            flexShrink: 0,
                          }}
                        >
                          <svg
                            width="12"
                            height="12"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="2.5"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <path d="M12 6v6l4 2" />
                          </svg>
                          {timeSlot}
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13.5,
                              fontWeight: 700,
                              color: brand.navy,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {community}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: '#64748b',
                              marginTop: 2,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <span style={{ fontWeight: 600, color: '#0f172a' }}>
                              {job.client?.name || 'Client'}
                            </span>
                            <span>•</span>
                            <span>{job.service?.name || 'Service'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Status pill + 22px gap + borderless ghost action buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        <span style={statusBadge(job.status, settings?.booking_statuses)}>
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: 'currentColor',
                            }}
                          />
                          {statusMap[job.status]?.label ||
                            job.status?.charAt(0).toUpperCase() + job.status?.slice(1)}
                        </span>
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 22 }}
                        >
                          {phone && <WhatsAppIcon phone={phone} />}
                          <ViewIcon onClick={() => navigate(`/admin/bookings/${job.id}`)} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. 7-Day Booking & Revenue Trend */}
          <div style={{ ...card, padding: '24px 26px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 18,
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: 0,
                    fontFamily: fonts.heading,
                  }}
                >
                  7-Day Booking & Revenue Trend
                </h3>
                <p style={{ fontSize: 12, color: '#64748b', margin: '3px 0 0' }}>
                  Daily reservation volume across the week
                </p>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: brand.royal,
                  background: '#eff6ff',
                  padding: '3px 10px',
                  borderRadius: 6,
                }}
              >
                Live Weekly Trend
              </span>
            </div>
            {weekTrend.length > 0 ? (
              <MiniBarChart bars={weekTrend} settings={settings} />
            ) : (
              <div
                style={{
                  height: 80,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  fontSize: 13,
                }}
              >
                No reservation data this week
              </div>
            )}
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid #f1f5f9',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12,
                color: '#64748b',
              }}
            >
              <span>
                Total this week:{' '}
                <strong style={{ color: brand.navy }}>
                  {weekTrend.reduce((s, b) => s + b.value, 0)} bookings
                </strong>
              </span>
              <button
                onClick={() => navigate('/admin/bookings')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: brand.royal,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                View Full Timeline →
              </button>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* 1. Demand by Service (Real Booked Revenue & 100% distribution) */}
          <div style={{ ...card, padding: '24px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 18,
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: 0,
                    fontFamily: fonts.heading,
                  }}
                >
                  Demand by Service
                </h3>
                <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
                  Actual booked revenue by catalog service
                </p>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                }}
              >
                UAE Mix
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {demandDistribution.length === 0 ? (
                <div
                  style={{ fontSize: 13, color: '#64748b', textAlign: 'center', padding: '16px 0' }}
                >
                  No service bookings recorded yet.
                </div>
              ) : (
                demandDistribution.map((item) => (
                  <div key={item.name}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                        fontSize: 12.5,
                      }}
                    >
                      <span style={{ fontWeight: 600, color: brand.navy }}>{item.name}</span>
                      <span style={{ fontWeight: 700, color: '#64748b' }}>
                        {item.count
                          ? `${item.count} job${item.count !== 1 ? 's' : ''} (${item.pct}%) · `
                          : `${item.pct}% · `}
                        <strong style={{ color: brand.navy }}>{item.displayRevenue}</strong>
                      </span>
                    </div>
                    <div
                      style={{
                        height: 6,
                        background: '#f1f5f9',
                        borderRadius: 4,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${item.pct}%`,
                          background: item.color,
                          borderRadius: 4,
                          transition: 'width 0.4s ease',
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 2. Emirate Coverage (Dubai, Abu Dhabi, Sharjah scope) */}
          <div style={{ ...card, padding: '24px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: 0,
                    fontFamily: fonts.heading,
                  }}
                >
                  Emirate Coverage
                </h3>
                <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
                  Dubai · Abu Dhabi · Sharjah Distribution
                </p>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#059669',
                  background: '#ecfdf5',
                  padding: '2px 8px',
                  borderRadius: 6,
                }}
              >
                Active Hubs
              </span>
            </div>
            {emirateCoverage.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {emirateCoverage.map((e) => (
                  <div key={e.name}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div
                          style={{ width: 8, height: 8, borderRadius: '50%', background: e.color }}
                        />
                        <span style={{ fontSize: 13, fontWeight: 600, color: brand.navy }}>
                          {e.name}
                        </span>
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>
                        {e.count} booking{e.count !== 1 ? 's' : ''} ·{' '}
                        <strong style={{ color: brand.navy }}>{e.pct}%</strong>
                      </span>
                    </div>
                    <div
                      style={{
                        height: 6,
                        background: '#f1f5f9',
                        borderRadius: 4,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${e.pct}%`,
                          background: e.color,
                          borderRadius: 4,
                          transition: 'width 0.5s ease',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { name: 'Dubai', color: '#2563eb', bg: '#eff6ff' },
                  { name: 'Abu Dhabi', color: '#059669', bg: '#ecfdf5' },
                  { name: 'Sharjah', color: '#d97706', bg: '#fffbeb' },
                ].map((e) => (
                  <div
                    key={e.name}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: e.bg,
                      border: `1px solid ${brand.border}`,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#64748b',
                        textTransform: 'uppercase',
                      }}
                    >
                      {e.name}
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: e.color, marginTop: 4 }}>
                      Active
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Operational Action Alerts & Live Quality (Replaces static SLA marketing) */}
          <div style={{ ...card, padding: '22px' }}>
            <div style={{ marginBottom: 14 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: 0.8,
                  marginBottom: 4,
                }}
              >
                Operations Action Center
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  color: brand.navy,
                  fontFamily: fonts.heading,
                }}
              >
                Pending Dispatch & Billing Alerts
              </div>
            </div>

            {alerts.length === 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#ecfdf5',
                  border: '1px solid #bbf7d0',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: '#dcfce7',
                    color: '#059669',
                    flexShrink: 0,
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#059669' }}>
                  All clear — all bookings dispatched & verified
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {alerts.map((a, i) => (
                  <div
                    key={i}
                    onClick={() => navigate(a.link)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: a.bg,
                      border: `1px solid ${a.border}`,
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '0.9';
                      e.currentTarget.style.transform = 'translateY(-1px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '1';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    <span style={{ flexShrink: 0 }}>{a.icon}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: a.color, flex: 1 }}>
                      {a.text}
                    </span>
                    <svg
                      width="14"
                      height="14"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke={a.color}
                      strokeWidth="2.5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                ))}
              </div>
            )}

            {/* Live Quality Metric from Approved Reviews */}
            <div
              style={{
                marginTop: 14,
                padding: '12px 14px',
                borderRadius: 10,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#64748b',
                    textTransform: 'uppercase',
                  }}
                >
                  Live Client Satisfaction
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 14,
                    fontWeight: 800,
                    color: brand.navy,
                    marginTop: 2,
                  }}
                >
                  <svg width="16" height="16" fill="#f59e0b" viewBox="0 0 24 24">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                  <span>
                    {stats?.customer_satisfaction
                      ? `${stats.customer_satisfaction} Verified`
                      : 'No approved reviews yet'}
                  </span>
                </div>
              </div>
              <HoverBtn
                onClick={() => navigate('/admin/reviews')}
                base={{
                  background: 'none',
                  border: 'none',
                  color: brand.royal,
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: 6,
                }}
                hoverStyle={{
                  background: '#eff6ff',
                  transform: 'translateY(-1px)',
                }}
              >
                Reviews →
              </HoverBtn>
            </div>

            <div
              style={{
                marginTop: 14,
                paddingTop: 14,
                borderTop: '1px solid #f1f5f9',
                display: 'flex',
                gap: 8,
              }}
            >
              <HoverBtn
                onClick={() => navigate('/admin/bookings')}
                base={{
                  ...outlineBtn,
                  flex: 1,
                  justifyContent: 'center',
                  fontSize: 12,
                  padding: '8px 12px',
                }}
                hoverStyle={{
                  background: '#f1f5f9',
                  borderColor: '#cbd5e1',
                  color: brand.navy,
                  transform: 'translateY(-1px)',
                  boxShadow: '0 4px 12px rgba(10,35,66,0.08)',
                }}
              >
                All Bookings
              </HoverBtn>
              <HoverBtn
                onClick={() => navigate('/admin/billing')}
                base={{
                  ...outlineBtn,
                  flex: 1,
                  justifyContent: 'center',
                  fontSize: 12,
                  padding: '8px 12px',
                }}
                hoverStyle={{
                  background: '#f1f5f9',
                  borderColor: '#cbd5e1',
                  color: brand.navy,
                  transform: 'translateY(-1px)',
                  boxShadow: '0 4px 12px rgba(10,35,66,0.08)',
                }}
              >
                Billing Hub
              </HoverBtn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
