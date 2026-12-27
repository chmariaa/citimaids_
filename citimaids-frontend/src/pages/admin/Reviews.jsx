import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import InquiriesPanel from './InquiriesPanel';
import { useSettings } from '../../hooks/useSettings';
import { formatSystemDateTime, getItemsPerPage } from '../../utils/formatters';
import {
  brand,
  fonts,
  pageTitle,
  pageSubtitle,
  card,
  solidBtn as solidBtnToken,
  outlineBtn as outlineBtnToken,
  inputStyle as inputStyleToken,
  searchBar as searchBarToken,
  searchInput as searchInputToken,
  avatar,
  getClientAvatarColor,
} from './adminStyles';

// ── Sub-navigation tabs (Horizontal tabs matching Payments.jsx) ──────────────
const SUB_TABS = [
  { id: 'reviews', label: 'Client Reviews', desc: 'Ratings & testimonials' },
  { id: 'inquiries', label: 'Customer Inquiries', desc: 'Visitor & client queries' },
];

function StarRow({ stars }) {
  return (
    <span style={{ color: '#f59e0b', fontSize: 14, letterSpacing: 2 }}>
      {'★'.repeat(stars)}
      {'☆'.repeat(5 - stars)}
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

// ── Broadcast update helper for instant cross-component / cross-tab sync ─────
export const broadcastReviewsUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('citimaids-reviews-updated'));
    try {
      localStorage.setItem('citimaids_reviews_updated_at', String(Date.now()));
    } catch {
      /* ignore storage access errors */
    }
  }
};

// ── Add New Review Modal ──────────────────────────────────────────────────────
function AddReviewModal({ onClose, onSaved }) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('Abu Dhabi, UAE');
  const [whatsapp, setWhatsapp] = useState('');
  const [stars, setStars] = useState(5);
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide reviewer client name.');
      return;
    }
    if (!body.trim() || body.trim().length < 2) {
      setError('Review body must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post('/admin/reviews', {
        name: name.trim(),
        location: location.trim() || null,
        whatsapp: whatsapp.trim() || null,
        stars: Number(stars),
        body: body.trim(),
        status: 'approved',
      });
      broadcastReviewsUpdated();
      onSaved();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to create review. Please try again.');
    } finally {
      setSaving(false);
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
    background: '#fff',
    borderRadius: 20,
    padding: 32,
    maxWidth: 540,
    width: '100%',
    boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
    position: 'relative',
    maxHeight: '90vh',
    overflowY: 'auto',
    fontFamily: fonts.body,
  };

  return (
    <div style={overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={modal}>
        <button
          onClick={onClose}
          type="button"
          style={{
            position: 'absolute',
            top: 16,
            right: 16,
            width: 32,
            height: 32,
            borderRadius: '50%',
            border: 'none',
            background: '#f1f5f9',
            color: '#64748b',
            fontSize: 18,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ✕
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: `linear-gradient(135deg, ${brand.navy} 0%, ${brand.midBlue} 100%)`,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 20,
            }}
          >
            ★
          </div>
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
              Add Client Review
            </h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0 0' }}>
              Add a verified testimonial directly into the system.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Client Name & Location */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  display: 'block',
                  marginBottom: 4,
                  letterSpacing: 0.5,
                }}
              >
                Client Name *
              </label>
              <input
                style={inputStyleToken}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fatima Al Mansoori"
                required
              />
            </div>
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  display: 'block',
                  marginBottom: 4,
                  letterSpacing: 0.5,
                }}
              >
                District / Location
              </label>
              <input
                style={inputStyleToken}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Al Khalidiyah, Abu Dhabi"
              />
            </div>
          </div>

          {/* WhatsApp & Rating */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  display: 'block',
                  marginBottom: 4,
                  letterSpacing: 0.5,
                }}
              >
                WhatsApp Number (Optional)
              </label>
              <input
                style={inputStyleToken}
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+971 50 123 4567"
              />
            </div>
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  display: 'block',
                  marginBottom: 4,
                  letterSpacing: 0.5,
                }}
              >
                Rating (1–5 Stars)
              </label>
              <select
                style={{ ...inputStyleToken, cursor: 'pointer', fontWeight: 700, color: '#b45309' }}
                value={stars}
                onChange={(e) => setStars(Number(e.target.value))}
              >
                <option value={5}>★★★★★ (5 Stars - Excellent)</option>
                <option value={4}>★★★★☆ (4 Stars - Very Good)</option>
                <option value={3}>★★★☆☆ (3 Stars - Good)</option>
                <option value={2}>★★☆☆☆ (2 Stars - Fair)</option>
                <option value={1}>★☆☆☆☆ (1 Star - Poor)</option>
              </select>
            </div>
          </div>

          {/* Review Body */}
          <div>
            <label
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: '#64748b',
                textTransform: 'uppercase',
                display: 'block',
                marginBottom: 4,
                letterSpacing: 0.5,
              }}
            >
              Testimonial / Feedback Text *
            </label>
            <textarea
              style={{ ...inputStyleToken, minHeight: 90, resize: 'vertical' }}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the customer's verified review here..."
              required
            />
          </div>

          {error && (
            <p style={{ color: '#dc2626', fontSize: 13, textAlign: 'center', margin: 0 }}>
              {error}
            </p>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ ...outlineBtnToken, flex: 1, justifyContent: 'center' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                ...solidBtnToken,
                flex: 1,
                justifyContent: 'center',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? 'Creating…' : 'Publish Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Page Component ───────────────────────────────────────────────────────
export default function Reviews() {
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSubTab = searchParams.get('tab') === 'inquiries' ? 'inquiries' : 'reviews';
  const setSubTab = (id) => setSearchParams(id === 'reviews' ? {} : { tab: id });

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [expandedIds, setExpandedIds] = useState(new Set());
  const [inquiriesPendingCount, setInquiriesPendingCount] = useState(0);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const fetchReviews = () => {
    setLoading(true);
    api
      .get('/admin/reviews')
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : data?.data || [];
        setReviews(list);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  const fetchInquiriesCount = () => {
    api
      .get('/admin/inquiries')
      .then(({ data }) => {
        const count = (data || []).filter((inq) => inq.status === 'pending').length;
        setInquiriesPendingCount(count);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchReviews();
    fetchInquiriesCount();

    const handleUpdate = () => {
      fetchReviews();
      fetchInquiriesCount();
    };

    const handleStorage = (e) => {
      if (e.key === 'citimaids_reviews_updated_at') {
        fetchReviews();
      }
    };

    window.addEventListener('citimaids-reviews-updated', handleUpdate);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleUpdate);

    return () => {
      window.removeEventListener('citimaids-reviews-updated', handleUpdate);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleUpdate);
    };
  }, []);

  const handleModerate = async (reviewId, nextStatus) => {
    try {
      await api.patch(`/reviews/${reviewId}/status`, { status: nextStatus });
      broadcastReviewsUpdated();
      fetchReviews();
    } catch {
      // keep silent or rely on existing list state
    }
  };

  // ── Average rating across all approved reviews ─────────────────────────────
  const avgRating = useMemo(() => {
    if (!reviews.length) return '—';
    const sum = reviews.reduce((acc, r) => acc + (Number(r.stars) || 5), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  // ── Filtered reviews list ─────────────────────────────────────────────────
  const filtered = useMemo(() => {
    if (!search.trim()) return reviews;
    const q = search.toLowerCase();
    return reviews.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.location ?? '').toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q)
    );
  }, [reviews, search]);

  const itemsPerPage = getItemsPerPage(settings, 10);
  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const currentPage = Math.min(reviewPage, totalPages);
  const paginatedReviews = useMemo(
    () => filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filtered, currentPage, itemsPerPage]
  );

  return (
    <div style={{ fontFamily: fonts.body, width: '100%', boxSizing: 'border-box' }}>
      {/* ── Top Page Header ─────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <h1 style={pageTitle}>
            {activeSubTab === 'reviews' ? 'Client Reviews' : 'Customer Inquiries'}
          </h1>
          <p style={pageSubtitle}>
            {activeSubTab === 'reviews'
              ? 'View published customer testimonials, ratings, and feedback.'
              : 'Review visitor inquiries, answer client queries, and manage quote requests.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Rating & Total Published Summary (shown on reviews tab) */}
          {activeSubTab === 'reviews' && reviews.length > 0 && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 12,
                background: '#ecfdf5',
                color: '#047857',
                border: '1px solid #a7f3d0',
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              <span style={{ color: '#f59e0b', fontSize: 15 }}>★</span>
              <span>{avgRating} / 5.0</span>
              <span style={{ color: '#a7f3d0' }}>•</span>
              <span style={{ color: '#065f46', fontWeight: 600 }}>{reviews.length} Published</span>
            </div>
          )}

          {/* Pending Inquiries Pill (shown ONLY on inquiries tab) */}
          {activeSubTab === 'inquiries' && inquiriesPendingCount > 0 && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 700,
                background: '#fef3c7',
                color: '#b45309',
                border: '1px solid #fcd34d',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: '#d97706',
                  display: 'inline-block',
                }}
              />
              {`${inquiriesPendingCount} Pending Inquir${inquiriesPendingCount === 1 ? 'y' : 'ies'}`}
            </div>
          )}

          {/* Add Review Button */}
          {activeSubTab === 'reviews' && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              style={{
                ...solidBtnToken,
                padding: '10px 20px',
                cursor: 'pointer',
                fontFamily: fonts.heading,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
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
              <span>Add Review</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Sub-Navigation Tabs Header (Matching Payments.jsx design) ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          borderBottom: `2px solid ${brand.border}`,
          marginBottom: 22,
        }}
      >
        {SUB_TABS.map((t) => {
          const act = t.id === activeSubTab;
          const badgeCount = t.id === 'inquiries' ? inquiriesPendingCount : 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                padding: '12px 18px',
                background: 'transparent',
                border: 'none',
                borderBottom: act ? `3px solid ${brand.royal}` : '3px solid transparent',
                color: act ? brand.navy : '#64748b',
                fontSize: 14,
                fontWeight: act ? 800 : 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: -2,
                transition: 'all 0.15s',
                fontFamily: fonts.heading,
              }}
            >
              <span>{t.label}</span>
              {t.id === 'reviews' && (
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 10,
                    fontSize: 11,
                    fontWeight: 700,
                    background: act ? '#dbeafe' : '#f1f5f9',
                    color: act ? '#1e40af' : '#64748b',
                    transition: 'background 0.15s, color 0.15s',
                  }}
                >
                  {reviews.length}
                </span>
              )}
              {badgeCount > 0 && (
                <span
                  style={{
                    padding: '2px 7px',
                    borderRadius: 10,
                    fontSize: 10,
                    fontWeight: 800,
                    background: '#fef3c7',
                    color: '#b45309',
                    border: '1px solid #fcd34d',
                  }}
                >
                  {badgeCount} pending
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Tab Content Area ────────────────────────────────────────────── */}
      {activeSubTab === 'inquiries' ? (
        <InquiriesPanel onPendingCountChange={setInquiriesPendingCount} />
      ) : (
        <>
          {/* Filter Toolbar (Search bar) */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: 12,
              marginBottom: 20,
              flexWrap: 'wrap',
            }}
          >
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
                fill="none"
                viewBox="0 0 24 24"
                stroke="#94a3b8"
                strokeWidth="2.2"
              >
                <circle cx="11" cy="11" r="8" />
                <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
              </svg>
              <input
                style={searchInputToken}
                placeholder="Search by reviewer, location, or quote…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setReviewPage(1);
                }}
              />
              {search && (
                <button
                  onClick={() => {
                    setSearch('');
                    setReviewPage(1);
                  }}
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

          {/* Reviews Table Card Container */}
          <div data-card-container="true" style={{ ...card, overflow: 'hidden', width: '100%' }}>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <div style={{ minWidth: 680 }}>
                {/* Column Headers Row */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 1.5fr) 120px',
                    gap: 12,
                    padding: '14px 20px',
                    background: brand.softBg,
                    borderBottom: `1px solid ${brand.border}`,
                    borderTopLeftRadius: 18,
                    borderTopRightRadius: 18,
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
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
                    REVIEWER & REVIEW
                  </span>
                  <span
                    style={{
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    LOCATION
                  </span>
                  <span
                    style={{
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    RATING
                  </span>
                </div>

                {/* Table Body */}
                {loading ? (
                  <div style={{ padding: 60, textAlign: 'center', color: '#94a3b8', fontSize: 14 }}>
                    Loading reviews…
                  </div>
                ) : filtered.length === 0 ? (
                  <div style={{ padding: 60, textAlign: 'center', color: '#94a3b8', fontSize: 14 }}>
                    {search
                      ? 'No reviews match your search query.'
                      : 'No client reviews published yet.'}
                  </div>
                ) : (
                  paginatedReviews.map((r, index) => {
                    const isExpanded = expandedIds.has(r.id);
                    const isLast = index === paginatedReviews.length - 1;
                    const rAvatarColor = getClientAvatarColor(r.name || r.id);

                    return (
                      <div
                        key={r.id}
                        style={{
                          borderBottom: isLast && !isExpanded ? 'none' : '1px solid #f1f5f9',
                          borderBottomLeftRadius: isLast && !isExpanded ? 18 : 0,
                          borderBottomRightRadius: isLast && !isExpanded ? 18 : 0,
                          position: 'relative',
                        }}
                      >
                        {/* Row Header / Summary */}
                        <div
                          onClick={() => toggleExpand(r.id)}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 1.5fr) 120px',
                            gap: 12,
                            padding: '16px 20px',
                            alignItems: 'center',
                            background: isExpanded ? '#f8fafc' : '#fff',
                            cursor: 'pointer',
                            transition: 'background 0.15s',
                          }}
                        >
                          {/* Reviewer Name, WhatsApp & Body Preview */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 12,
                              minWidth: 0,
                            }}
                          >
                            <span
                              style={{
                                color: '#94a3b8',
                                fontSize: 11,
                                userSelect: 'none',
                                transform: isExpanded ? 'rotate(90deg)' : 'none',
                                transition: 'transform 0.15s',
                                display: 'inline-block',
                                flexShrink: 0,
                              }}
                            >
                              ▶
                            </span>
                            <div
                              style={{
                                ...avatar(rAvatarColor, 38),
                                fontFamily: fonts.heading,
                              }}
                            >
                              {initials(r.name)}
                            </div>
                            <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <span
                                  style={{
                                    fontWeight: 700,
                                    color: brand.navy,
                                    fontSize: 13.5,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    maxWidth: '100%',
                                    fontFamily: fonts.heading,
                                  }}
                                >
                                  {r.name}
                                </span>
                                {r.status && r.status !== 'approved' && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      fontSize: 11,
                                      fontWeight: 700,
                                      padding: '2px 8px',
                                      borderRadius: 6,
                                      textTransform: 'capitalize',
                                      color: r.status === 'pending' ? '#b45309' : '#b91c1c',
                                      background: r.status === 'pending' ? '#fef3c7' : '#fee2e2',
                                    }}
                                  >
                                    {r.status}
                                  </span>
                                )}
                                {r.whatsapp && (
                                  <a
                                    href={`https://wa.me/${r.whatsapp.replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    title="WhatsApp reviewer"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      fontSize: 11,
                                      fontWeight: 700,
                                      color: '#15803d',
                                      background: '#dcfce7',
                                      padding: '2px 8px',
                                      borderRadius: 6,
                                      textDecoration: 'none',
                                      maxWidth: '100%',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {r.whatsapp}
                                  </a>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: '#64748b',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  marginTop: 2,
                                  fontStyle: 'italic',
                                }}
                              >
                                "{r.body}"
                              </div>
                            </div>
                          </div>

                          {/* Location */}
                          <div
                            style={{
                              fontSize: 13,
                              color: '#475569',
                              minWidth: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {r.location || <span style={{ color: '#cbd5e1' }}>—</span>}
                          </div>

                          {/* Rating Stars */}
                          <div style={{ minWidth: 0, flexShrink: 0 }}>
                            <StarRow stars={r.stars} />
                          </div>
                        </div>

                        {/* Expanded Full Review Text Drawer */}
                        {isExpanded && (
                          <div
                            style={{
                              padding: '0 20px 20px 48px',
                              background: '#f8fafc',
                              borderTop: '1px dashed #e2e8f0',
                              borderBottomLeftRadius: isLast ? 18 : 0,
                              borderBottomRightRadius: isLast ? 18 : 0,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '12px 0 8px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 700,
                                    color: '#64748b',
                                    textTransform: 'uppercase',
                                    letterSpacing: 0.8,
                                    fontFamily: fonts.heading,
                                  }}
                                >
                                  Complete Verified Testimonial
                                </span>
                                {r.created_at && (
                                  <>
                                    <span style={{ color: '#cbd5e1' }}>•</span>
                                    <span style={{ fontSize: 12, color: '#94a3b8' }}>
                                      Submitted on {formatSystemDateTime(r.created_at, settings)}
                                    </span>
                                  </>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleExpand(r.id)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#64748b',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  padding: '4px 8px',
                                  borderRadius: 6,
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.color = brand.navy)}
                                onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}
                              >
                                Collapse ▲
                              </button>
                            </div>

                            {/* Full Review Text Box */}
                            <div
                              style={{
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: 12,
                                padding: '16px 20px',
                                fontSize: 14,
                                lineHeight: 1.7,
                                color: '#1e293b',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                overflowWrap: 'anywhere',
                                fontFamily: fonts.body,
                                boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                              }}
                            >
                              "{r.body}"
                            </div>

                            {/* Footer Meta Details & Quick Actions */}
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginTop: 14,
                                flexWrap: 'wrap',
                                gap: 12,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  gap: 16,
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  fontSize: 12,
                                  color: '#64748b',
                                }}
                              >
                                {r.location && (
                                  <span>
                                    <strong>Location:</strong> {r.location}
                                  </span>
                                )}
                                {r.whatsapp && (
                                  <span>
                                    <strong>WhatsApp:</strong>{' '}
                                    <a
                                      href={`https://wa.me/${r.whatsapp.replace(/\D/g, '')}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      style={{
                                        color: '#16a34a',
                                        textDecoration: 'none',
                                        fontWeight: 700,
                                      }}
                                    >
                                      {r.whatsapp}
                                    </a>
                                  </span>
                                )}
                              </div>

                              <div
                                style={{
                                  display: 'flex',
                                  gap: 8,
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                }}
                              >
                                {r.status !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() => handleModerate(r.id, 'approved')}
                                    style={{
                                      padding: '6px 14px',
                                      borderRadius: 8,
                                      background: '#ecfdf5',
                                      color: '#059669',
                                      fontSize: 12,
                                      fontWeight: 700,
                                      border: '1px solid #a7f3d0',
                                      cursor: 'pointer',
                                      fontFamily: fonts.heading,
                                    }}
                                  >
                                    Approve
                                  </button>
                                )}
                                {r.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => handleModerate(r.id, 'rejected')}
                                    style={{
                                      padding: '6px 14px',
                                      borderRadius: 8,
                                      background: '#fef2f2',
                                      color: '#dc2626',
                                      fontSize: 12,
                                      fontWeight: 700,
                                      border: '1px solid #fecaca',
                                      cursor: 'pointer',
                                      fontFamily: fonts.heading,
                                    }}
                                  >
                                    Reject
                                  </button>
                                )}
                                {r.whatsapp && (
                                  <a
                                    href={`https://wa.me/${r.whatsapp.replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 5,
                                      padding: '6px 14px',
                                      borderRadius: 8,
                                      background: '#dcfce7',
                                      color: '#15803d',
                                      fontSize: 12,
                                      fontWeight: 700,
                                      textDecoration: 'none',
                                      border: '1px solid #bbf7d0',
                                      fontFamily: fonts.heading,
                                    }}
                                  >
                                    Chat on WhatsApp
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            {filtered.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 20px',
                  borderTop: `1px solid ${brand.border}`,
                  fontSize: 12,
                  color: '#64748b',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <span>
                  Showing {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(currentPage * itemsPerPage, filtered.length)} of {filtered.length}{' '}
                  reviews ({itemsPerPage} per page)
                </span>
                {totalPages > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                      style={{
                        ...outlineBtnToken,
                        padding: '6px 12px',
                        fontSize: 12,
                        opacity: currentPage <= 1 ? 0.5 : 1,
                        cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Previous
                    </button>
                    <span style={{ fontWeight: 700, color: brand.navy }}>
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setReviewPage((p) => Math.min(totalPages, p + 1))}
                      style={{
                        ...outlineBtnToken,
                        padding: '6px 12px',
                        fontSize: 12,
                        opacity: currentPage >= totalPages ? 0.5 : 1,
                        cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Add Review Modal */}
      {showAddModal && (
        <AddReviewModal onClose={() => setShowAddModal(false)} onSaved={fetchReviews} />
      )}
    </div>
  );
}
