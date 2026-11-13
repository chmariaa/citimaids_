import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import {
  brand,
  fonts,
  pageTitle,
  pageSubtitle,
  card,
  solidBtn,
  outlineBtn,
  statusBadge,
  idBadge,
  avatar,
  getClientAvatarColor,
  inputStyle,
  selectStyle,
} from './adminStyles';
import { getAdminDispatchWALink } from '../../utils/whatsapp';
import PrintManifestModal from './PrintManifestModal';

const statusFlow = ['pending', 'confirmed', 'completed', 'cancelled'];

const TIME_SLOTS = [
  'Morning (08:00 - 12:00)',
  'Afternoon (13:00 - 17:00)',
  'Evening (17:00 - 21:00)',
  'Custom Time',
];

const BOOKING_STATUS_CONFIG = {
  pending: {
    color: '#b45309',
    bg: '#fef3c7',
    border: '#fde68a',
    dot: '#d97706',
    label: 'Pending',
  },
  confirmed: {
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    dot: '#2563eb',
    label: 'Confirmed',
  },
  completed: {
    color: '#166534',
    bg: '#f0fdf4',
    border: '#dcfce7',
    dot: '#16a34a',
    label: 'Completed',
  },
  cancelled: {
    color: '#991b1b',
    bg: '#fef2f2',
    border: '#fecaca',
    dot: '#dc2626',
    label: 'Cancelled',
  },
};

const STATUS_THEMES = {
  pending: {
    label: 'Pending',
    subtitle: 'Awaiting dispatch assignment',
    dot: '#d97706',
    // Chosen: Warm vibrant amber/orange gradient
    activeBg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    activeBorder: '#d97706',
    shadow: 'rgba(217, 119, 6, 0.35)',
    shadowHover: 'rgba(217, 119, 6, 0.45)',
    // When hovered (unchosen):
    hoverBg: '#fffbeb',
    hoverBorder: '#f59e0b',
    hoverText: '#92400e',
    hoverSubText: '#b45309',
    hoverDot: '#d97706',
  },
  confirmed: {
    label: 'Confirmed',
    subtitle: 'Cleaning team scheduled',
    dot: '#2563eb',
    // Chosen: Royal blue gradient
    activeBg: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
    activeBorder: '#1d4ed8',
    shadow: 'rgba(37, 99, 235, 0.35)',
    shadowHover: 'rgba(37, 99, 235, 0.45)',
    // When hovered (unchosen):
    hoverBg: '#eff6ff',
    hoverBorder: '#3b82f6',
    hoverText: '#1e40af',
    hoverSubText: '#2563eb',
    hoverDot: '#2563eb',
  },
  completed: {
    label: 'Completed',
    subtitle: 'Service finished & inspected',
    dot: '#059669',
    // Chosen: Emerald green gradient
    activeBg: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    activeBorder: '#047857',
    shadow: 'rgba(5, 150, 105, 0.35)',
    shadowHover: 'rgba(5, 150, 105, 0.45)',
    // When hovered (unchosen):
    hoverBg: '#ecfdf5',
    hoverBorder: '#10b981',
    hoverText: '#065f46',
    hoverSubText: '#059669',
    hoverDot: '#059669',
  },
  cancelled: {
    label: 'Cancelled',
    subtitle: 'Order voided or aborted',
    dot: '#dc2626',
    // Chosen: Crimson red gradient
    activeBg: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    activeBorder: '#b91c1c',
    shadow: 'rgba(220, 38, 38, 0.35)',
    shadowHover: 'rgba(220, 38, 38, 0.45)',
    // When hovered (unchosen):
    hoverBg: '#fef2f2',
    hoverBorder: '#ef4444',
    hoverText: '#991b1b',
    hoverSubText: '#dc2626',
    hoverDot: '#dc2626',
  },
};

export default function BookingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [hoveredStatus, setHoveredStatus] = useState(null);
  const [hoverSaveBtn, setHoverSaveBtn] = useState(false);
  const [toast, setToast] = useState(null);
  const [showManifest, setShowManifest] = useState(false);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  // Quick Status change confirmation state
  const [statusModal, setStatusModal] = useState(null); // { newStatus }
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Edit Booking Modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    contactNumber: '',
    email: '',
    serviceId: '',
    preferredDate: '',
    timeSlot: 'Morning (08:00 - 12:00)',
    customTime: '',
    address: '',
    totalAmount: '',
    notes: '',
  });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');
  const [services, setServices] = useState([]);
  const [isScrolled, setIsScrolled] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleCreateInvoice = async () => {
    setInvoiceLoading(true);
    try {
      const amount = Number(booking?.total_amount) || Number(booking?.service?.base_price) || 350;
      const res = await api.post(`/bookings/${id}/payment`, {
        amount,
        payment_method: 'cash',
        notes: `Invoice generated from Booking #${id}`,
      });
      const newPayment = res.data?.payment;
      if (newPayment) {
        setBooking((prev) => ({
          ...prev,
          payment: newPayment,
          payment_status: newPayment.status || 'unpaid',
        }));
        showToast(`Invoice ${newPayment.reference_number} created successfully!`, 'success');
      }
    } catch (err) {
      console.error('Invoice creation error:', err);
      const msg = err.response?.data?.message || 'Failed to create invoice.';
      showToast(msg, 'error');
    } finally {
      setInvoiceLoading(false);
    }
  };

  const handleMarkPaid = async (paymentId) => {
    setInvoiceLoading(true);
    try {
      const res = await api.patch(`/payments/${paymentId}/status`, { status: 'paid' });
      const updatedPayment = res.data?.payment;
      setBooking((prev) => ({
        ...prev,
        payment_status: 'paid',
        payment: prev.payment
          ? { ...prev.payment, status: 'paid', paid_at: new Date().toISOString() }
          : updatedPayment,
      }));
      showToast('Invoice marked as paid!', 'success');
    } catch (err) {
      console.error('Mark paid error:', err);
      const msg = err.response?.data?.message || 'Failed to update payment status.';
      showToast(msg, 'error');
    } finally {
      setInvoiceLoading(false);
    }
  };

  useEffect(() => {
    fetchBooking();
  }, [id]);

  const fetchBooking = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/bookings/${id}`);
      const b = res.data.data || res.data;
      setBooking(b);
      setSelectedStatus(b.status);
    } catch (err) {
      console.error('Booking fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const executeStatusChange = async (newStatus) => {
    setStatusUpdating(true);
    setSaving(true);
    try {
      const res = await api.patch(`/bookings/${id}/status`, { status: newStatus });
      const updated = res.data?.booking;
      if (updated) {
        setBooking((prev) => ({
          ...prev,
          ...updated,
          status: newStatus,
        }));
      } else {
        setBooking((prev) => ({ ...prev, status: newStatus }));
      }
      setSelectedStatus(newStatus);
      setStatusModal(null);
      const newLabel = BOOKING_STATUS_CONFIG[newStatus]?.label || newStatus;
      showToast(`Booking ${bookingIdStr} status updated to ${newLabel}.`, 'success');
    } catch (err) {
      console.error('Status update error:', err);
      const msg = err.response?.data?.message || 'Failed to update status.';
      showToast(msg, 'error');
    } finally {
      setStatusUpdating(false);
      setSaving(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedStatus || selectedStatus === booking?.status) return;
    if (selectedStatus === 'completed' || selectedStatus === 'cancelled') {
      setStatusModal({ newStatus: selectedStatus });
      return;
    }
    await executeStatusChange(selectedStatus);
  };

  const openEditModal = async () => {
    if (!booking) return;
    if (services.length === 0) {
      try {
        const res = await api.get('/services');
        setServices(res.data?.data || res.data || []);
      } catch (err) {
        console.error('Failed to load services:', err);
      }
    }

    let initialSlot = 'Morning (08:00 - 12:00)';
    let initialCustomTime = '';
    let cleanedNotes = booking.notes || '';

    if (cleanedNotes.startsWith('Slot: ')) {
      const parts = cleanedNotes.split(' | ');
      const slotPart = parts[0].replace('Slot: ', '').trim();
      if (TIME_SLOTS.includes(slotPart)) {
        initialSlot = slotPart;
      } else {
        initialSlot = 'Custom Time';
        initialCustomTime = slotPart;
      }
      cleanedNotes = parts.slice(1).join(' | ');
    } else if (cleanedNotes.startsWith('Time: ')) {
      const parts = cleanedNotes.split(' | ');
      initialSlot = 'Custom Time';
      initialCustomTime = parts[0].replace('Time: ', '').trim();
      cleanedNotes = parts.slice(1).join(' | ');
    }

    setEditForm({
      name: booking.client?.name || '',
      contactNumber: booking.client?.contact_number || '',
      email: booking.client?.email || '',
      serviceId: booking.service_id || booking.service?.id || '',
      preferredDate: booking.preferred_date
        ? booking.preferred_date.slice(0, 10)
        : new Date().toISOString().split('T')[0],
      timeSlot: initialSlot,
      customTime: initialCustomTime,
      address: booking.address || booking.client?.address || '',
      totalAmount: booking.total_amount ? String(booking.total_amount) : '',
      notes: cleanedNotes,
    });
    setEditError('');
    setEditModalOpen(true);
  };

  const handleUpdateBooking = async (e) => {
    e.preventDefault();
    setEditSubmitting(true);
    setEditError('');

    try {
      let fullNotes = editForm.notes.trim();
      if (editForm.timeSlot === 'Custom Time' && editForm.customTime.trim()) {
        fullNotes = `Time: ${editForm.customTime.trim()}${fullNotes ? ` | ${fullNotes}` : ''}`;
      } else if (editForm.timeSlot && editForm.timeSlot !== 'Custom Time') {
        fullNotes = `Slot: ${editForm.timeSlot}${fullNotes ? ` | ${fullNotes}` : ''}`;
      }

      const payload = {
        name: editForm.name.trim(),
        contact_number: editForm.contactNumber.trim(),
        service_id: Number(editForm.serviceId),
        preferred_date: editForm.preferredDate,
        address: editForm.address.trim(),
        total_amount: editForm.totalAmount ? Number(editForm.totalAmount) : undefined,
        notes: fullNotes,
      };

      if (editForm.email.trim()) {
        payload.email = editForm.email.trim();
      }

      const res = await api.put(`/bookings/${id}`, payload);
      const updated = res.data?.booking;
      if (updated) {
        setBooking((prev) => ({
          ...prev,
          ...updated,
          client: updated.client || {
            ...prev.client,
            name: editForm.name,
            contact_number: editForm.contactNumber,
            email: editForm.email,
            address: editForm.address,
          },
          service:
            updated.service ||
            services.find((s) => s.id === Number(editForm.serviceId)) ||
            prev.service,
        }));
      } else {
        fetchBooking();
      }

      showToast(`Booking ${bookingIdStr} updated successfully!`, 'success');
      setEditModalOpen(false);
    } catch (err) {
      console.error('Error updating booking:', err);
      const errData = err.response?.data;
      let errMsg = 'Failed to update booking. Please check the inputs and try again.';
      if (errData?.errors) {
        errMsg = Object.values(errData.errors).flat().join(' ');
      } else if (errData?.message) {
        errMsg = errData.message;
      }
      setEditError(errMsg);
    } finally {
      setEditSubmitting(false);
    }
  };

  const showToast = (msg, type) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  if (loading) {
    return (
      <div
        style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}
      >
        <div
          style={{ color: brand.navy, fontSize: 15, fontWeight: 700, fontFamily: fonts.heading }}
        >
          Loading Booking Details...
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <h2 style={{ color: brand.navy, fontFamily: fonts.heading }}>Booking not found</h2>
        <button onClick={() => navigate('/admin/bookings')} style={outlineBtn}>
          ← Back to Bookings
        </button>
      </div>
    );
  }

  const initials = booking.client?.name
    ? booking.client.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'CM';
  const avatarColor = getClientAvatarColor(booking.client);
  const bookingIdStr = `#${String(booking.id).padStart(4, '0')}`;
  const preferredDate = booking.preferred_date
    ? new Date(booking.preferred_date).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';
  const createdAt = booking.created_at
    ? new Date(booking.created_at).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return (
    <div style={{ fontFamily: fonts.body }}>
      <style>{`
                @media (max-width: 1024px) {
                    .booking-detail-grid {
                        grid-template-columns: 1fr !important;
                    }
                    .booking-detail-right-col {
                        position: static !important;
                        top: auto !important;
                    }
                }
                @media (max-width: 640px) {
                    .booking-detail-sticky-header {
                        margin-left: -16px !important;
                        margin-right: -16px !important;
                        margin-top: -18px !important;
                        padding-left: 16px !important;
                        padding-right: 16px !important;
                    }
                    .booking-detail-subgrid {
                        grid-template-columns: 1fr !important;
                    }
                    .booking-detail-subgrid > div {
                        grid-column: span 1 !important;
                    }
                    .booking-detail-card {
                        padding: 20px 16px !important;
                    }
                }
            `}</style>
      {/* Toast */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 24,
            right: 24,
            zIndex: 99999,
            padding: '13px 20px',
            borderRadius: 16,
            fontSize: 14,
            fontWeight: 600,
            background:
              toast.type === 'success' ? 'rgba(5, 150, 105, 0.18)' : 'rgba(220, 38, 38, 0.18)',
            color: toast.type === 'success' ? '#065f46' : '#991b1b',
            border: `1px solid ${toast.type === 'success' ? 'rgba(5,150,105,0.35)' : 'rgba(220,38,38,0.35)'}`,
            backdropFilter: 'blur(16px) saturate(180%)',
            WebkitBackdropFilter: 'blur(16px) saturate(180%)',
            boxShadow:
              toast.type === 'success'
                ? '0 8px 32px rgba(5,150,105,0.18), 0 2px 8px rgba(0,0,0,0.06)'
                : '0 8px 32px rgba(220,38,38,0.18), 0 2px 8px rgba(0,0,0,0.06)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            animation: 'fadeIn 0.2s ease-out',
            minWidth: 260,
          }}
        >
          <svg
            width="18"
            height="18"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            {toast.type === 'success' ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            )}
          </svg>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Sticky Top Header */}
      <div
        className="booking-detail-sticky-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: isScrolled ? 'rgba(248, 250, 252, 0.95)' : '#f8fafc',
          backdropFilter: isScrolled ? 'blur(10px) saturate(180%)' : 'none',
          WebkitBackdropFilter: isScrolled ? 'blur(10px) saturate(180%)' : 'none',
          borderBottom: isScrolled ? '1px solid #e2e8f0' : '1px solid transparent',
          boxShadow: isScrolled ? '0 4px 20px -2px rgba(10, 35, 66, 0.06)' : 'none',
          marginLeft: -36,
          marginRight: -36,
          marginTop: -32,
          paddingLeft: 36,
          paddingRight: 36,
          paddingTop: isScrolled ? 14 : 26,
          paddingBottom: isScrolled ? 14 : 20,
          marginBottom: 20,
          transition:
            'padding 0.18s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          {!isScrolled && (
            <button
              onClick={() => navigate('/admin/bookings')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: '#64748b',
                background: 'none',
                border: 'none',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                padding: 0,
                marginBottom: 6,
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
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              Back to Bookings
            </button>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isScrolled && (
              <button
                onClick={() => navigate('/admin/bookings')}
                title="Back to Bookings"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: '#fff',
                  border: `1px solid ${brand.border}`,
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: 0,
                  transition: 'all 0.15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#f1f5f9';
                  e.currentTarget.style.color = brand.navy;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#fff';
                  e.currentTarget.style.color = '#64748b';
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
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}

            <h1
              style={{
                ...pageTitle,
                fontSize: isScrolled ? 20 : 26,
                margin: 0,
                transition: 'font-size 0.15s ease',
              }}
            >
              Booking {bookingIdStr}
            </h1>

            {/* Live status badge */}
            {(() => {
              const cfg =
                BOOKING_STATUS_CONFIG[booking?.status] || BOOKING_STATUS_CONFIG.pending;
              return (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: isScrolled ? '3px 10px' : '4px 12px',
                    borderRadius: 9999,
                    fontSize: 12,
                    fontWeight: 700,
                    border: `1px solid ${cfg.border}`,
                    background: cfg.bg,
                    color: cfg.color,
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s',
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: cfg.dot,
                      flexShrink: 0,
                    }}
                  />
                  {cfg.label}
                </span>
              );
            })()}
          </div>

          {!isScrolled && (
            <p style={{ ...pageSubtitle, margin: '4px 0 0' }}>Submitted on {createdAt}</p>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', position: 'relative' }}>
          {/* Primary: Edit Booking */}
          <button
            type="button"
            onClick={openEditModal}
            style={{
              ...solidBtn,
              transition: 'all 0.18s ease-in-out',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = '0 6px 18px rgba(10, 35, 66, 0.28)';
              e.currentTarget.style.opacity = '0.9';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
              e.currentTarget.style.opacity = '1';
            }}
          >
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Edit Booking
          </button>

          {/* Overflow ⋮ menu */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setOverflowOpen((v) => !v)}
              title="More actions"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 36,
                height: 36,
                borderRadius: 10,
                background: '#fff',
                border: `1.5px solid ${brand.border}`,
                color: '#64748b',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: 1,
                lineHeight: 1,
                padding: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f1f5f9';
                e.currentTarget.style.color = brand.navy;
                e.currentTarget.style.borderColor = '#cbd5e1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fff';
                e.currentTarget.style.color = '#64748b';
                e.currentTarget.style.borderColor = brand.border;
              }}
            >
              ⋮
            </button>

            {overflowOpen && (
              <>
                {/* Backdrop to close on outside click */}
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 39 }}
                  onClick={() => setOverflowOpen(false)}
                />
                {/* Dropdown panel */}
                <div
                  style={{
                    position: 'absolute',
                    top: '110%',
                    right: 0,
                    zIndex: 40,
                    background: '#fff',
                    border: `1px solid ${brand.border}`,
                    borderRadius: 14,
                    boxShadow: '0 8px 30px rgba(10,35,66,0.12), 0 2px 8px rgba(10,35,66,0.06)',
                    minWidth: 210,
                    padding: '6px',
                    animation: 'fadeIn 0.12s ease-out',
                  }}
                >
                  {/* WhatsApp Customer */}
                  <a
                    href={getAdminDispatchWALink(
                      booking,
                      booking.status === 'completed' ? 'completed' : 'confirmed'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOverflowOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '9px 12px',
                      borderRadius: 9,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#15803d',
                      textDecoration: 'none',
                      transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f0fdf4')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
                    </svg>
                    WhatsApp Customer
                  </a>

                  {/* Divider */}
                  <div style={{ height: 1, background: '#f1f5f9', margin: '4px 6px' }} />

                  {/* Print Manifest */}
                  <button
                    type="button"
                    onClick={() => { setShowManifest(true); setOverflowOpen(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: 9,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#334155',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background 0.12s ease',
                      fontFamily: 'inherit',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    Print Manifest
                  </button>

                  {/* Copy Tracking Link */}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${window.location.origin}/track-booking?ref=CM-${String(booking.id).padStart(5, '0')}`
                      );
                      showToast('Tracking link copied!', 'success');
                      setOverflowOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: 9,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#334155',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background 0.12s ease',
                      fontFamily: 'inherit',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828a4 4 0 015.656 0l4-4a4 4 0 01-5.656-5.656l-1.102 1.101" />
                    </svg>
                    Copy Tracking Link
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div
        className="booking-detail-grid"
        style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: 24, alignItems: 'start' }}
      >
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Client Information */}
          <div className="booking-detail-card" style={{ ...card, padding: '26px 28px' }}>
            <h3
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: brand.navy,
                margin: '0 0 20px',
                fontFamily: fonts.heading,
              }}
            >
              Client Information
            </h3>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                marginBottom: 24,
                paddingBottom: 18,
                borderBottom: `1px solid ${brand.border}`,
              }}
            >
              <div style={avatar(avatarColor, 52)}>{initials}</div>
              <div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: brand.navy,
                    fontFamily: fonts.heading,
                  }}
                >
                  {booking.client?.name || 'Client Name'}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2, fontWeight: 500 }}>
                  Registered Client Account · Abu Dhabi
                </div>
              </div>
            </div>

            <div
              className="booking-detail-subgrid"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}
            >
              <FieldItem
                icon={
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
                      d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                    />
                  </svg>
                }
                label="Contact Number"
                value={booking.client?.contact_number || '—'}
              />
              <FieldItem
                icon={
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
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                }
                label="Email Address"
                value={booking.client?.email || '—'}
              />
              <div style={{ gridColumn: 'span 2' }}>
                <FieldItem
                  icon={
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
                        d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                      />
                      <circle cx="12" cy="11" r="3" />
                    </svg>
                  }
                  label="Service Address"
                  value={booking.client?.address || '—'}
                />
              </div>
            </div>
          </div>

          {/* Booking Details */}
          <div className="booking-detail-card" style={{ ...card, padding: '26px 28px' }}>
            <h3
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: brand.navy,
                margin: '0 0 20px',
                fontFamily: fonts.heading,
              }}
            >
              Service & Schedule
            </h3>
            <div
              className="booking-detail-subgrid"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}
            >
              <FieldItem
                icon={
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
                      d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
                    />
                  </svg>
                }
                label="Selected Service"
                value={booking.service?.name || 'Home Cleaning'}
              />
              <FieldItem
                icon={
                  <svg
                    width="15"
                    height="15"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                }
                label="Preferred Schedule"
                value={preferredDate}
              />
              <FieldItem
                icon={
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
                      d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                    />
                  </svg>
                }
                label="Booking Reference"
                value={bookingIdStr}
              />
              <FieldItem
                icon={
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
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                }
                label="Assigned Specialist"
                value={booking.processed_by?.name || 'Operations Dispatch Queue'}
              />
            </div>

            {booking.notes && (
              <div
                style={{ marginTop: 22, paddingTop: 18, borderTop: `1px solid ${brand.border}` }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: '#64748b',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    marginBottom: 8,
                  }}
                >
                  Access & Instructions
                </div>
                <div
                  style={{
                    background: brand.softBg,
                    border: `1px solid ${brand.border}`,
                    borderRadius: 12,
                    padding: '14px 16px',
                    fontSize: 13.5,
                    color: brand.navy,
                    lineHeight: 1.6,
                  }}
                >
                  {booking.notes}
                </div>
              </div>
            )}
          </div>

          {/* Client Tracking & Dispatch Card */}
          <div className="booking-detail-card" style={{ ...card, padding: '26px 28px' }}>
            <h3
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: brand.navy,
                margin: '0 0 16px',
                fontFamily: fonts.heading,
              }}
            >
              Client Tracking & Dispatch
            </h3>

            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 12 }}>
              Clients can track their status live on our portal with their reference code:
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                background: '#f8fafc',
                border: `1px solid ${brand.border}`,
                borderRadius: 12,
                marginBottom: 20,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  color: brand.navy,
                  flex: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {`${window.location.origin}/track-booking?ref=CM-${String(booking.id).padStart(5, '0')}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `${window.location.origin}/track-booking?ref=CM-${String(booking.id).padStart(5, '0')}`
                  );
                  showToast('Tracking link copied to clipboard!', 'success');
                }}
                title="Copy tracking link"
                style={{
                  border: 'none',
                  background: '#e2e8f0',
                  color: brand.navy,
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: fonts.heading,
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#cbd5e1')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#e2e8f0')}
              >
                Copy
              </button>
              <a
                href={`/track-booking?ref=CM-${String(booking.id).padStart(5, '0')}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Open tracking portal"
                style={{
                  border: 'none',
                  background: '#dbeafe',
                  color: '#1d4ed8',
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: fonts.heading,
                  cursor: 'pointer',
                  textDecoration: 'none',
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#bfdbfe')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#dbeafe')}
              >
                Open
              </a>
            </div>

            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: 0.6,
                marginBottom: 10,
              }}
            >
              Quick WhatsApp Message Templates
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <WhatsAppTemplateButton
                href={getAdminDispatchWALink(booking, 'confirmed')}
                label='Send "Confirmed & Scheduled"'
              />
              <WhatsAppTemplateButton
                href={getAdminDispatchWALink(booking, 'en_route')}
                label='Send "Crew En Route" Alert'
              />
              <WhatsAppTemplateButton
                href={getAdminDispatchWALink(booking, 'completed')}
                label='Send "Service Completed & Review"'
              />
            </div>
          </div>
        </div>

        {/* Right Column (Sticky) */}
        <div
          className="booking-detail-right-col"
          style={{
            position: 'sticky',
            top: 86,
            alignSelf: 'start',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          {/* Status Management Card */}
          <div style={{ ...card, padding: '26px' }}>
            <h3
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: brand.navy,
                margin: '0 0 12px',
                fontFamily: fonts.heading,
              }}
            >
              Workflow & Status
            </h3>
            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 18px', lineHeight: 1.5 }}>
              Update the dispatch stage to notify customer and field team.
            </p>

            {/* Status flow tracker */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
              {statusFlow.map((s) => {
                const isSelected = selectedStatus === s;
                const isHovered = hoveredStatus === s;
                const theme = STATUS_THEMES[s] || STATUS_THEMES.pending;

                // Fully declarative styling based on chosen & hover states:
                // If chosen: rich vibrant status gradient, white text, glowing white indicator, badge
                // If unchosen & hovered: soft status tint, status border, status text, glowing status dot
                // If unchosen & unhovered (including PREVIOUS button): 100% NO COLOR (pure white, neutral border, slate text, gray dot, NO badge)
                let itemBg = '#ffffff';
                let itemBorder = '1.5px solid #e2e8f0';
                let itemColor = '#334155';
                let itemSubColor = '#94a3b8';
                let itemDotBg = '#cbd5e1';
                let itemDotGlow = 'none';
                let itemShadow = 'none';
                let itemTransform = 'translateY(0)';

                if (isSelected) {
                  itemBg = theme.activeBg;
                  itemBorder = `2px solid ${theme.activeBorder}`;
                  itemColor = '#ffffff';
                  itemSubColor = 'rgba(255, 255, 255, 0.9)';
                  itemDotBg = '#ffffff';
                  itemDotGlow = '0 0 10px rgba(255, 255, 255, 0.95)';
                  itemShadow = isHovered
                    ? `0 8px 24px ${theme.shadowHover}`
                    : `0 4px 16px ${theme.shadow}`;
                  itemTransform = isHovered ? 'translateY(-2px)' : 'translateY(0)';
                } else if (isHovered) {
                  itemBg = theme.hoverBg;
                  itemBorder = `1.5px solid ${theme.hoverBorder}`;
                  itemColor = theme.hoverText;
                  itemSubColor = theme.hoverSubText;
                  itemDotBg = theme.hoverDot;
                  itemDotGlow = `0 0 8px ${theme.hoverDot}80`;
                  itemShadow = '0 4px 14px rgba(0, 0, 0, 0.08)';
                  itemTransform = 'translateY(-2px)';
                }

                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedStatus(s)}
                    onMouseEnter={() => setHoveredStatus(s)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onFocus={() => setHoveredStatus(s)}
                    onBlur={() => setHoveredStatus(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '12px 16px',
                      borderRadius: 14,
                      width: '100%',
                      textAlign: 'left',
                      background: itemBg,
                      border: itemBorder,
                      color: itemColor,
                      cursor: 'pointer',
                      transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                      transform: itemTransform,
                      boxShadow: itemShadow,
                      fontFamily: 'inherit',
                      outline: 'none',
                    }}
                  >
                    {/* Status Dot */}
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        backgroundColor: itemDotBg,
                        boxShadow: itemDotGlow,
                        transition: 'all 0.18s ease-in-out',
                        flexShrink: 0,
                      }}
                    />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: isSelected ? 800 : 600,
                          color: itemColor,
                          textTransform: 'capitalize',
                          lineHeight: 1.2,
                        }}
                      >
                        {theme.label}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: itemSubColor,
                          marginTop: 2,
                        }}
                      >
                        {theme.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleStatusUpdate}
              disabled={saving || !selectedStatus || selectedStatus === booking?.status}
              onMouseEnter={() => setHoverSaveBtn(true)}
              onMouseLeave={() => setHoverSaveBtn(false)}
              style={{
                ...solidBtn,
                width: '100%',
                justifyContent: 'center',
                padding: '12px 18px',
                fontSize: 13,
                fontWeight: 700,
                borderRadius: 12,
                transition: 'all 0.18s ease-in-out',
                background:
                  selectedStatus && selectedStatus !== booking?.status
                    ? 'linear-gradient(135deg, #0A2342 0%, #1d4ed8 100%)'
                    : '#f1f5f9',
                border:
                  selectedStatus && selectedStatus !== booking?.status
                    ? 'none'
                    : '1.5px solid #e2e8f0',
                color: selectedStatus && selectedStatus !== booking?.status ? '#ffffff' : '#94a3b8',
                boxShadow:
                  selectedStatus && selectedStatus !== booking?.status
                    ? hoverSaveBtn
                      ? '0 8px 22px rgba(10, 35, 66, 0.35)'
                      : '0 4px 14px rgba(10, 35, 66, 0.25)'
                    : 'none',
                transform:
                  selectedStatus && selectedStatus !== booking?.status && hoverSaveBtn
                    ? 'translateY(-2px)'
                    : 'translateY(0)',
                cursor:
                  selectedStatus && selectedStatus !== booking?.status && !saving
                    ? 'pointer'
                    : 'not-allowed',
                opacity: saving ? 0.75 : 1,
              }}
            >
              {saving ? (
                <>
                  <svg
                    style={{ animation: 'spin 1s linear infinite' }}
                    width="14"
                    height="14"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      style={{ opacity: 0.25 }}
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      style={{ opacity: 0.75 }}
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  Updating Status...
                </>
              ) : selectedStatus && selectedStatus !== booking?.status ? (
                <>
                  <svg
                    width="14"
                    height="14"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  Save Status as {STATUS_THEMES[selectedStatus]?.label || selectedStatus}
                </>
              ) : (
                'Status Unchanged'
              )}
            </button>
          </div>

          {/* Billing & Invoicing Card */}
          <div style={{ ...card, padding: '24px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <h3
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: brand.navy,
                  margin: 0,
                  fontFamily: fonts.heading,
                }}
              >
                Billing & Invoicing
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {booking.payment || booking.payments?.[0] ? (
                  <>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 8,
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        background:
                          (booking.payment || booking.payments[0]).status === 'paid'
                            ? '#ecfdf5'
                            : (booking.payment || booking.payments[0]).status === 'unpaid'
                              ? '#fffbeb'
                              : '#eff6ff',
                        color:
                          (booking.payment || booking.payments[0]).status === 'paid'
                            ? '#059669'
                            : (booking.payment || booking.payments[0]).status === 'unpaid'
                              ? '#d97706'
                              : '#2563eb',
                        border: `1px solid ${(booking.payment || booking.payments[0]).status === 'paid' ? '#a7f3d0' : (booking.payment || booking.payments[0]).status === 'unpaid' ? '#fde68a' : '#bfdbfe'}`,
                      }}
                    >
                      {(booking.payment || booking.payments[0]).status?.toUpperCase() || 'UNPAID'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/admin/payments?tab=payments&search=${encodeURIComponent((booking.payment || booking.payments[0]).reference_number)}`
                        )
                      }
                      style={{
                        border: 'none',
                        background: brand.softBg,
                        color: brand.royal,
                        fontSize: 12,
                        fontWeight: 700,
                        padding: '4px 10px',
                        borderRadius: 20,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontFamily: fonts.heading,
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#dbeafe';
                        e.currentTarget.style.color = '#1d4ed8';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = brand.softBg;
                        e.currentTarget.style.color = brand.royal;
                      }}
                    >
                      View in Ledger
                      <span style={{ fontSize: 12 }}>→</span>
                    </button>
                  </>
                ) : (
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      background: '#fef2f2',
                      color: '#dc2626',
                      border: '1px solid #fecaca',
                    }}
                  >
                    NO INVOICE
                  </span>
                )}
              </div>
            </div>

            {booking.payment || booking.payments?.[0] ? (
              (() => {
                const p = booking.payment || booking.payments[0];
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div
                      style={{
                        background: '#f8fafc',
                        border: `1px solid ${brand.border}`,
                        borderRadius: 12,
                        padding: '14px 16px',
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
                            color: '#64748b',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                          }}
                        >
                          Invoice Reference
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            fontFamily: 'monospace',
                            fontWeight: 800,
                            color: brand.navy,
                          }}
                        >
                          {p.reference_number}
                        </span>
                      </div>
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
                            color: '#64748b',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                          }}
                        >
                          Payment Method
                        </span>
                        <span
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: brand.navy,
                            textTransform: 'capitalize',
                          }}
                        >
                          {p.payment_method?.replace(/_/g, ' ') || 'Cash on Completion'}
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingTop: 8,
                          borderTop: '1px solid #e2e8f0',
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}>
                          Total Amount
                        </span>
                        <span
                          style={{
                            fontSize: 17,
                            fontWeight: 800,
                            color: brand.navy,
                            fontFamily: fonts.heading,
                          }}
                        >
                          AED {Number(p.amount || booking.total_amount || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {p.status !== 'paid' ? (
                      <button
                        type="button"
                        disabled={invoiceLoading}
                        onClick={() => handleMarkPaid(p.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          width: '100%',
                          padding: '11px 16px',
                          borderRadius: 12,
                          fontSize: 13,
                          fontWeight: 700,
                          fontFamily: fonts.heading,
                          background: '#f0fdf4',
                          border: '1px solid #bbf7d0',
                          color: '#15803d',
                          cursor: invoiceLoading ? 'not-allowed' : 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          if (!invoiceLoading) {
                            e.currentTarget.style.background = '#dcfce7';
                            e.currentTarget.style.borderColor = '#86efac';
                            e.currentTarget.style.color = '#166534';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                            e.currentTarget.style.boxShadow = '0 4px 14px rgba(22, 101, 52, 0.12)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = '#f0fdf4';
                          e.currentTarget.style.borderColor = '#bbf7d0';
                          e.currentTarget.style.color = '#15803d';
                          e.currentTarget.style.transform = 'none';
                          e.currentTarget.style.boxShadow = 'none';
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
                        {invoiceLoading ? 'Updating Payment...' : 'Mark Invoice as Paid'}
                      </button>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          padding: '10px 16px',
                          borderRadius: 12,
                          background: '#f0fdf4',
                          border: '1px solid #bbf7d0',
                          color: '#166534',
                          fontSize: 12.5,
                          fontWeight: 700,
                          fontFamily: fonts.heading,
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
                        Payment Settled in Full
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: 10,
                    padding: '12px 14px',
                    fontSize: 12.5,
                    color: '#92400e',
                    lineHeight: 1.5,
                  }}
                >
                  No invoice record has been generated for this booking yet. Create one now to
                  manage payment collection and ledger reconciliation.
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 13,
                    padding: '4px 2px',
                  }}
                >
                  <span style={{ color: '#64748b' }}>Rate Due:</span>
                  <span
                    style={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: brand.navy,
                      fontFamily: fonts.heading,
                    }}
                  >
                    AED{' '}
                    {Number(
                      booking.total_amount || booking.service?.base_price || 350
                    ).toLocaleString()}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={invoiceLoading}
                  onClick={handleCreateInvoice}
                  style={{
                    ...solidBtn,
                    width: '100%',
                    justifyContent: 'center',
                    padding: '11px 16px',
                    fontSize: 13,
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                    color: '#fff',
                    boxShadow: '0 4px 14px rgba(5, 150, 105, 0.25)',
                  }}
                >
                  {invoiceLoading ? (
                    <>
                      <svg
                        style={{ animation: 'spin 1s linear infinite' }}
                        width="14"
                        height="14"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          style={{ opacity: 0.25 }}
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          style={{ opacity: 0.75 }}
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v8H4z"
                        />
                      </svg>
                      Creating Invoice...
                    </>
                  ) : (
                    <>
                      <svg
                        width="15"
                        height="15"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                      </svg>
                      Create Invoice Now
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Redesigned Print Manifest Modal */}
      {showManifest && (
        <PrintManifestModal booking={booking} onClose={() => setShowManifest(false)} />
      )}

      {/* ── QUICK STATUS CHANGE CONFIRMATION MODAL ── */}
      {statusModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99998,
            background: 'rgba(10,35,66,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
          onClick={() => !statusUpdating && setStatusModal(null)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              padding: '32px 28px',
              maxWidth: 400,
              width: '100%',
              boxShadow: '0 20px 60px rgba(10,35,66,0.25)',
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const cfg =
                BOOKING_STATUS_CONFIG[statusModal.newStatus] || BOOKING_STATUS_CONFIG.pending;
              return (
                <>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: '50%',
                      background: cfg.bg,
                      border: `2px solid ${cfg.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 16px',
                    }}
                  >
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        background: cfg.dot,
                        display: 'block',
                      }}
                    />
                  </div>

                  <h3
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: brand.navy,
                      margin: '0 0 8px',
                      fontFamily: fonts.heading,
                    }}
                  >
                    Update Booking Status?
                  </h3>
                  <p style={{ color: '#64748b', fontSize: 14, margin: '0 0 10px' }}>
                    Change booking <strong>{bookingIdStr}</strong> status to:
                  </p>

                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 14px',
                      borderRadius: 9999,
                      fontSize: 13,
                      fontWeight: 700,
                      border: `1.5px solid ${cfg.border}`,
                      background: cfg.bg,
                      color: cfg.color,
                      marginBottom: 24,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: cfg.dot,
                        display: 'inline-block',
                      }}
                    />
                    {cfg.label}
                  </span>

                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setStatusModal(null)}
                      disabled={statusUpdating}
                      style={{
                        ...outlineBtn,
                        padding: '10px 22px',
                        fontSize: 13,
                        cursor: statusUpdating ? 'not-allowed' : 'pointer',
                        opacity: statusUpdating ? 0.6 : 1,
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => executeStatusChange(statusModal.newStatus)}
                      disabled={statusUpdating}
                      style={{
                        ...solidBtn,
                        padding: '10px 22px',
                        fontSize: 13,
                        background: `linear-gradient(135deg, ${cfg.dot} 0%, ${cfg.color} 100%)`,
                        cursor: statusUpdating ? 'not-allowed' : 'pointer',
                        opacity: statusUpdating ? 0.7 : 1,
                      }}
                    >
                      {statusUpdating ? 'Updating…' : `Set to ${cfg.label}`}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── EDIT BOOKING MODAL ── */}
      {editModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99997,
            background: 'rgba(10,35,66,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSubmitting) setEditModalOpen(false);
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              maxWidth: 580,
              width: '100%',
              maxHeight: '90vh',
              overflow: 'hidden',
              boxShadow: '0 24px 70px rgba(10,35,66,0.28)',
              display: 'flex',
              flexDirection: 'column',
              animation: 'fadeIn 0.2s ease-out',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 26px',
                borderBottom: `1px solid ${brand.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#fff',
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: '0 0 2px',
                    fontFamily: fonts.heading,
                  }}
                >
                  Edit Booking {bookingIdStr}
                </h3>
                <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                  Update appointment details and client assignment
                </p>
              </div>
              <button
                type="button"
                onClick={() => !editSubmitting && setEditModalOpen(false)}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748b',
                  transition: 'all 0.15s',
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={handleUpdateBooking}
              style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}
            >
              <div
                style={{
                  padding: '24px 26px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                {editError && (
                  <div
                    style={{
                      padding: '12px 16px',
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: 12,
                      color: '#b91c1c',
                      fontSize: 13,
                      fontWeight: 500,
                    }}
                  >
                    {editError}
                  </div>
                )}

                {/* Client Name & Phone */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <FormLabel required>Client Full Name</FormLabel>
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="E.g., Sarah Al Mansoori"
                      style={inputStyle}
                      required
                    />
                  </div>
                  <div>
                    <FormLabel required>Contact Number</FormLabel>
                    <input
                      type="text"
                      value={editForm.contactNumber}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, contactNumber: e.target.value }))
                      }
                      placeholder="+971 50 123 4567"
                      style={inputStyle}
                      required
                    />
                  </div>
                </div>

                {/* Email & Service */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <FormLabel>Client Email</FormLabel>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="client@example.com"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <FormLabel required>Service Type</FormLabel>
                    <select
                      value={editForm.serviceId}
                      onChange={(e) => {
                        const svcId = e.target.value;
                        const svc = services.find((s) => String(s.id) === String(svcId));
                        setEditForm((prev) => ({
                          ...prev,
                          serviceId: svcId,
                          totalAmount: svc?.base_price ? String(svc.base_price) : prev.totalAmount,
                        }));
                      }}
                      style={selectStyle}
                      required
                    >
                      <option value="">Select a service...</option>
                      {services.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.name} {svc.base_price ? `(AED ${svc.base_price})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Date & Time Slot */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <FormLabel required>Preferred Date</FormLabel>
                    <input
                      type="date"
                      value={editForm.preferredDate}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, preferredDate: e.target.value }))
                      }
                      style={inputStyle}
                      required
                    />
                  </div>
                  <div>
                    <FormLabel required>Time Slot</FormLabel>
                    <select
                      value={editForm.timeSlot}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, timeSlot: e.target.value }))
                      }
                      style={selectStyle}
                      required
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Custom Time if chosen */}
                {editForm.timeSlot === 'Custom Time' && (
                  <div>
                    <FormLabel required>Specific Time</FormLabel>
                    <input
                      type="text"
                      value={editForm.customTime}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, customTime: e.target.value }))
                      }
                      placeholder="E.g., 10:30 AM"
                      style={inputStyle}
                      required
                    />
                  </div>
                )}

                {/* Service Address */}
                <div>
                  <FormLabel required>Service Address</FormLabel>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="Apartment, building, street, area, city"
                    style={inputStyle}
                    required
                  />
                </div>

                {/* Total Amount */}
                <div>
                  <FormLabel>Total Amount (AED)</FormLabel>
                  <input
                    type="number"
                    value={editForm.totalAmount}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, totalAmount: e.target.value }))
                    }
                    placeholder="350"
                    style={inputStyle}
                  />
                </div>

                {/* Notes */}
                <div>
                  <FormLabel>Special Instructions / Notes</FormLabel>
                  <textarea
                    rows={2}
                    value={editForm.notes}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                    placeholder="Any specific instructions for cleaning crew..."
                    style={{ ...inputStyle, minHeight: 65, resize: 'vertical' }}
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: '16px 26px',
                  borderTop: `1px solid ${brand.border}`,
                  background: '#f8fafc',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  disabled={editSubmitting}
                  style={outlineBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  style={{
                    ...solidBtn,
                    background: 'linear-gradient(135deg, #0A2342 0%, #1d4ed8 100%)',
                    cursor: editSubmitting ? 'not-allowed' : 'pointer',
                    opacity: editSubmitting ? 0.7 : 1,
                  }}
                >
                  {editSubmitting ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function FormLabel({ children, required }) {
  return (
    <label
      style={{
        display: 'block',
        fontSize: 11.5,
        fontWeight: 700,
        color: '#475569',
        marginBottom: 6,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        fontFamily: fonts.heading,
      }}
    >
      {children}
      {required && <span style={{ color: '#dc2626', marginLeft: 4 }}>*</span>}
    </label>
  );
}

function FieldItem({ icon, label, value }) {
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 11,
          color: '#64748b',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: 0.6,
          marginBottom: 6,
        }}
      >
        <span style={{ color: brand.royal }}>{icon}</span>
        {label}
      </div>
      <div style={{ fontSize: 14, color: brand.navy, fontWeight: 600 }}>{value}</div>
    </div>
  );
}

function WhatsAppTemplateButton({ href, label }) {
  const [hovered, setHovered] = useState(false);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderRadius: 12,
        background: hovered ? '#dcfce7' : '#f0fdf4',
        border: `1px solid ${hovered ? '#86efac' : '#bbf7d0'}`,
        color: hovered ? '#166534' : '#15803d',
        fontSize: 13,
        fontWeight: 700,
        fontFamily: fonts.heading,
        textDecoration: 'none',
        transition: 'all 0.15s ease',
        transform: hovered ? 'translateY(-1px)' : 'none',
        boxShadow: hovered ? '0 4px 14px rgba(22, 101, 52, 0.12)' : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <svg width="17" height="17" fill="currentColor" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
          <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
        </svg>
        <span>{label}</span>
      </div>
      <span style={{ fontSize: 13, opacity: 0.75 }}>➔</span>
    </a>
  );
}
