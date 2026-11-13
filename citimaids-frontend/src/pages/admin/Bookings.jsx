import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../api/axios';
import {
  brand,
  fonts,
  pageTitle,
  pageSubtitle,
  card,
  solidBtn as solidBtnBase,
  outlineBtn as outlineBtnBase,
  tabBtn,
  searchBar,
  searchInput,
  idBadge,
  statusBadge,
  avatar,
  inputStyle as inputStyleBase,
  selectStyle as selectStyleBase,
  getClientAvatarColor,
} from './adminStyles';
import { getAdminDispatchWALink } from '../../utils/whatsapp';
import PrintManifestModal from './PrintManifestModal';
import { useSettings } from '../../hooks/useSettings';

/* Status tabs matching Services tab layout with counts (Blue brand palette only, matching Services section) */
const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

const serviceColors = {
  'Home Cleaning': '#059669',
  'Office Cleaning': '#2563eb',
  'Villa Cleaning': '#7c3aed',
  'Deep Cleaning': '#d97706',
  'Carpet & Sofa Cleaning': '#ec4899',
  'Window & Glass Cleaning': '#0891b2',
  'Move-in / Move-out Cleaning': '#dc2626',
};

// Category color config — mirrors Services.jsx CATEGORY_CONFIG exactly
const BOOKING_CATEGORY_CONFIG = {
  residential: { label: 'Residential', dot: '#059669', color: '#065f46', bg: '#ecfdf5', border: '#a7f3d0' },
  commercial:  { label: 'Commercial',  dot: '#2563eb', color: '#1e40af', bg: '#eff6ff', border: '#bfdbfe' },
  specialized: { label: 'Specialized', dot: '#7c3aed', color: '#5b21b6', bg: '#f5f3ff', border: '#ddd6fe' },
  maintenance: { label: 'Maintenance', dot: '#d97706', color: '#92400e', bg: '#fffbeb', border: '#fde68a' },
};
// Fallback for unknown category
const DEFAULT_CATEGORY_CFG = { dot: '#6366f1', color: '#3730a3', bg: '#eef2ff', border: '#c7d2fe' };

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

const TIME_SLOTS = [
  'Morning (08:00 - 12:00)',
  'Afternoon (13:00 - 17:00)',
  'Evening (17:00 - 21:00)',
  'Custom Time',
];

// Smart phone number auto-formatter (UAE & International)
const formatPhoneNumber = (value) => {
  if (!value) return '';
  const hasPlus = value.startsWith('+');
  let digits = value.replace(/\D/g, '');

  if (digits.length === 0) {
    return hasPlus ? '+' : '';
  }

  // If user starts with 05... or 971...
  if (digits.startsWith('05')) {
    digits = digits.slice(1);
  } else if (digits.startsWith('971')) {
    digits = digits.slice(3);
  }

  // UAE mobile format: +971 50 000 0000
  if (digits.startsWith('5') || (!hasPlus && digits.length <= 9)) {
    if (digits.length <= 2) return `+971 ${digits}`;
    if (digits.length <= 5) return `+971 ${digits.slice(0, 2)} ${digits.slice(2)}`;
    return `+971 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 9)}`;
  }

  // Generic international format
  if (digits.length <= 3) return `+${digits}`;
  if (digits.length <= 6) return `+${digits.slice(0, 3)} ${digits.slice(3)}`;
  if (digits.length <= 9) return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9, 13)}`;
};

// Assemble time string from hour, minute, and period
const formatTimeBox = (hour, minute, period, is12H) => {
  if (!hour && !minute) return '';
  const h = hour ? hour.padStart(2, '0') : '12';
  const m = minute ? minute.padStart(2, '0') : '00';
  if (is12H) {
    return `${h}:${m} ${period || 'AM'}`;
  }
  return `${h}:${m}`;
};

export default function Bookings() {
  const navigate = useNavigate();
  const location = useLocation();

  // Settings for time format (12h vs 24h)
  const { settings } = useSettings();
  const is12Hour = (settings?.time_format || '12h') !== '24h';

  // Table state
  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState({});
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const searchTimerRef = useRef(null);

  // Toast notification
  const [toast, setToast] = useState(null);

  // New Booking Modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [services, setServices] = useState([]);
  const [loadingModalData, setLoadingModalData] = useState(false);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const defaultForm = {
    name: '',
    contactNumber: '',
    email: '',
    serviceId: '',
    preferredDate: new Date().toISOString().split('T')[0],
    fromHour: '',
    fromMinute: '',
    fromPeriod: 'AM',
    toHour: '',
    toMinute: '',
    toPeriod: 'PM',
    address: '',
    status: 'pending',
    totalAmount: '',
    paymentStatus: 'unpaid',
    paymentMethod: 'Cash on Completion',
    notes: '',
  };

  const [form, setForm] = useState(defaultForm);

  // Edit Booking Modal state
  const [editBooking, setEditBooking] = useState(null);
  const [editForm, setEditForm] = useState(defaultForm);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  // Delete Booking Modal state
  const [deleteBooking, setDeleteBooking] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Print Manifest Modal state
  const [printManifestBooking, setPrintManifestBooking] = useState(null);

  // Refresh button hover state
  const [refreshHovered, setRefreshHovered] = useState(false);

  // Contextual dropdown menu anchor state (for Portal-based positioning outside table)
  const [menuAnchor, setMenuAnchor] = useState(null); // { id, booking, rect }

  // Quick Status change state
  const [statusMenuAnchor, setStatusMenuAnchor] = useState(null); // { id, booking, rect }
  const [statusModal, setStatusModal] = useState(null); // { booking, newStatus }
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Sort & Filters Dropdown state (inline dropdown like Billing & Transactions)
  const [filterBoxOpen, setFilterBoxOpen] = useState(false);
  const filterBoxRef = useRef(null);
  const [filters, setFilters] = useState({
    sort_by: 'created_at',
    sort_dir: 'desc',
    payment_status: 'all',
    service_id: 'all',
  });
  // Draft filter values inside dropdown
  const [draftSortBy, setDraftSortBy] = useState('created_at');
  const [draftSortDir, setDraftSortDir] = useState('desc');
  const [draftPaymentStatus, setDraftPaymentStatus] = useState('all');
  const [draftServiceId, setDraftServiceId] = useState('all');

  // Close filter dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterBoxRef.current && !filterBoxRef.current.contains(e.target)) {
        setFilterBoxOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  /**
   * Debounce search input changes by 350ms so user typing doesn't trigger
   * rapid, redundant requests to the backend server.
   */
  useEffect(() => {
    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(searchTimerRef.current);
  }, [search]);

  /**
   * Fetch bookings whenever:
   * - Status filter tab changes ('all', 'pending', 'confirmed', 'completed', 'cancelled')
   * - Debounced search keyword changes (matches client name, service name, or booking ID)
   * - Current pagination page changes
   */
  useEffect(() => {
    fetchBookings();
  }, [activeTab, debouncedSearch, page, filters]);

  // Handle incoming navigation with openNewBooking flag (e.g. from Dashboard)
  useEffect(() => {
    if (location.state?.openNewBooking) {
      setShowNewModal(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]);

  // Load services whenever the modal is opened
  useEffect(() => {
    if (showNewModal) {
      loadModalData();
    }
  }, [showNewModal]);

  // Load services on mount for the filter dropdown
  useEffect(() => {
    const loadServicesForFilter = async () => {
      try {
        const svcRes = await api.get('/services').catch(() => ({ data: [] }));
        const svcData = Array.isArray(svcRes.data) ? svcRes.data : svcRes.data.data || [];
        if (svcData.length > 0 && services.length === 0) setServices(svcData);
      } catch {}
    };
    loadServicesForFilter();
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  /**
   * Fetch bookings from API with pagination, status filtering, and multi-field search parameters.
   * The backend queries across:
   * - Client name, email, and contact number
   * - Service name (e.g., Home Cleaning, Deep Cleaning)
   * - Booking ID (e.g., #0001, 1, 0001)
   */
  const fetchBookings = async () => {
    setLoading(true);
    try {
      const params = { page };
      if (activeTab !== 'all') params.status = activeTab;
      if (debouncedSearch) params.search = debouncedSearch;
      // Sort & Filter params
      if (filters.sort_by !== 'created_at') params.sort_by = filters.sort_by;
      if (filters.sort_dir !== 'desc') params.sort_dir = filters.sort_dir;
      if (filters.payment_status !== 'all') params.payment_status = filters.payment_status;
      if (filters.service_id !== 'all') params.service_id = filters.service_id;
      const res = await api.get('/bookings', { params });
      setBookings(res.data.data || []);
      setMeta(res.data);
    } catch (err) {
      console.error('Bookings fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadModalData = async () => {
    setLoadingModalData(true);
    setFormError('');
    try {
      const svcRes = await api.get('/services').catch(() => ({ data: [] }));
      const svcData = Array.isArray(svcRes.data) ? svcRes.data : svcRes.data.data || [];
      setServices(svcData);

      // Pre-select first service if none selected
      if (svcData.length > 0 && !form.serviceId) {
        setForm((prev) => ({
          ...prev,
          serviceId: svcData[0].id,
          totalAmount: svcData[0].base_price ? String(svcData[0].base_price) : prev.totalAmount,
        }));
      }
    } catch (err) {
      console.error('Failed to load services:', err);
    } finally {
      setLoadingModalData(false);
    }
  };

  const handleServiceChange = (svcId) => {
    const found = services.find((s) => String(s.id) === String(svcId));
    setForm((prev) => ({
      ...prev,
      serviceId: svcId,
      totalAmount: found?.base_price ? String(found.base_price) : prev.totalAmount,
    }));
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.name.trim()) {
      setFormError('Client name is required.');
      return;
    }

    if (!form.contactNumber.trim()) {
      setFormError('Contact phone number is required.');
      return;
    }

    if (form.email.trim() && !form.email.includes('@')) {
      setFormError('Please enter a valid email address containing an "@" symbol.');
      return;
    }

    if (!form.serviceId) {
      setFormError('Please choose a service.');
      return;
    }

    if (!form.preferredDate) {
      setFormError('Preferred booking date is required.');
      return;
    }

    if (!form.address.trim()) {
      setFormError('Service address is required.');
      return;
    }

    setFormSubmitting(true);
    try {
      const timeFrom = formatTimeBox(form.fromHour, form.fromMinute, form.fromPeriod, is12Hour);
      const timeTo = formatTimeBox(form.toHour, form.toMinute, form.toPeriod, is12Hour);
      const timeDesc = timeFrom && timeTo ? `${timeFrom} - ${timeTo}` : (timeFrom || timeTo || '');

      const fullNotes = [
        timeDesc ? `Time: ${timeDesc}` : '',
        form.notes.trim(),
      ].filter(Boolean).join(' | ') || null;

      const payload = {
        name: form.name.trim(),
        contact_number: form.contactNumber.trim(),
        service_id: Number(form.serviceId),
        preferred_date: form.preferredDate,
        preferred_time: timeDesc || undefined,
        time: timeDesc || undefined,
        address: form.address.trim(),
        status: form.status,
        total_amount: form.totalAmount ? Number(form.totalAmount) : undefined,
        payment_status: 'unpaid',
        payment_method: 'Cash on Completion',
        notes: fullNotes,
      };

      if (form.email.trim()) {
        payload.email = form.email.trim();
      }

      const res = await api.post('/bookings', payload);
      const refStr =
        res.data?.reference ||
        (res.data?.booking_id ? `#${String(res.data.booking_id).padStart(4, '0')}` : 'New');

      showToast(`Booking ${refStr} created successfully!`, 'success');
      setShowNewModal(false);
      setForm(defaultForm);
      fetchBookings();
    } catch (err) {
      console.error('Error creating booking:', err);
      const errData = err.response?.data;
      let errMsg = 'Failed to create booking. Please check the inputs and try again.';
      if (errData?.errors) {
        errMsg = Object.values(errData.errors).flat().join(' ');
      } else if (errData?.message) {
        errMsg = errData.message;
      }
      setFormError(errMsg);
    } finally {
      setFormSubmitting(false);
    }
  };

  /**
   * Open Edit Modal with booking data pre-filled.
   */
  const openEditModal = (b) => {
    if (services.length === 0) {
      loadModalData();
    }

    // Parse time slot / custom time from notes if stored as "Slot: ... | notes" or "Time: ... | notes"
    let initialSlot = 'Morning (08:00 - 12:00)';
    let initialCustomTime = '';
    let cleanedNotes = b.notes || '';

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
      name: b.client?.name || '',
      contactNumber: b.client?.contact_number || '',
      email: b.client?.email || '',
      serviceId: b.service_id || b.service?.id || '',
      preferredDate: b.preferred_date
        ? b.preferred_date.slice(0, 10)
        : new Date().toISOString().split('T')[0],
      timeSlot: initialSlot,
      customTime: initialCustomTime,
      address: b.address || b.client?.address || '',
      status: b.status || 'pending',
      totalAmount: b.total_amount
        ? String(b.total_amount)
        : b.service?.base_price
          ? String(b.service.base_price)
          : '',
      paymentStatus: b.payment_status || 'unpaid',
      paymentMethod: b.payment_method || 'Cash on Completion',
      notes: cleanedNotes,
    });
    setEditError('');
    setEditBooking(b);
  };

  const handleEditServiceChange = (svcId) => {
    const found = services.find((s) => String(s.id) === String(svcId));
    setEditForm((prev) => ({
      ...prev,
      serviceId: svcId,
      totalAmount: found?.base_price ? String(found.base_price) : prev.totalAmount,
    }));
  };

  const handleUpdateBooking = async (e) => {
    e.preventDefault();
    setEditError('');

    if (!editForm.name.trim()) {
      setEditError('Client name is required.');
      return;
    }
    if (!editForm.contactNumber.trim()) {
      setEditError('Contact phone number is required.');
      return;
    }
    if (!editForm.serviceId) {
      setEditError('Please select a service.');
      return;
    }
    if (!editForm.preferredDate) {
      setEditError('Preferred booking date is required.');
      return;
    }
    if (!editForm.address.trim()) {
      setEditError('Service address is required.');
      return;
    }

    setEditSubmitting(true);
    try {
      const timeDesc =
        editForm.timeSlot === 'Custom Time'
          ? editForm.customTime.trim()
            ? `Time: ${editForm.customTime.trim()}`
            : ''
          : editForm.timeSlot
            ? `Slot: ${editForm.timeSlot}`
            : '';

      const fullNotes = [timeDesc, editForm.notes.trim()].filter(Boolean).join(' | ') || null;

      const payload = {
        name: editForm.name.trim(),
        contact_number: editForm.contactNumber.trim(),
        service_id: Number(editForm.serviceId),
        preferred_date: editForm.preferredDate,
        address: editForm.address.trim(),
        status: editForm.status,
        total_amount: editForm.totalAmount ? Number(editForm.totalAmount) : undefined,
        payment_status: editForm.paymentStatus,
        payment_method: editForm.paymentMethod,
        notes: fullNotes,
      };

      if (editForm.email.trim()) {
        payload.email = editForm.email.trim();
      }

      const res = await api.put(`/bookings/${editBooking.id}`, payload);
      const refStr = `#${String(editBooking.id).padStart(4, '0')}`;

      showToast(`Booking ${refStr} updated successfully!`, 'success');
      setEditBooking(null);
      fetchBookings();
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

  const handleDeleteBooking = async () => {
    if (!deleteBooking) return;
    setDeleting(true);
    try {
      await api.delete(`/bookings/${deleteBooking.id}`);
      const refStr = `#${String(deleteBooking.id).padStart(4, '0')}`;
      showToast(`Booking ${refStr} deleted successfully!`, 'success');
      setDeleteBooking(null);
      fetchBookings();
    } catch (err) {
      console.error('Error deleting booking:', err);
      showToast('Failed to delete booking. Please try again.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Direct (no-modal) status update — used for low-risk transitions (pending ↔ confirmed)
  const applyStatusChange = async (booking, newStatus) => {
    try {
      await api.patch(`/bookings/${booking.id}/status`, { status: newStatus });
      const refStr = `#${String(booking.id).padStart(4, '0')}`;
      const newLabel = BOOKING_STATUS_CONFIG[newStatus]?.label || newStatus;
      showToast(`Booking ${refStr} status updated to ${newLabel}.`, 'success');
      fetchBookings();
    } catch (err) {
      console.error('Failed to update status:', err);
      showToast('Failed to update booking status. Please try again.', 'error');
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusModal) return;
    setStatusUpdating(true);
    try {
      await api.patch(`/bookings/${statusModal.booking.id}/status`, {
        status: statusModal.newStatus,
      });
      const refStr = `#${String(statusModal.booking.id).padStart(4, '0')}`;
      const newLabel =
        BOOKING_STATUS_CONFIG[statusModal.newStatus]?.label || statusModal.newStatus;
      showToast(`Booking ${refStr} status updated to ${newLabel}.`, 'success');
      setStatusModal(null);
      fetchBookings();
    } catch (err) {
      console.error('Failed to update status:', err);
      showToast('Failed to update booking status. Please try again.', 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  /**
   * Tab badge counts:
   * Uses backend status_counts calculated by the API to ensure accurate counts
   * even when a specific status filter is active. Falls back to client-filtered list or meta.total.
   */
  const tabCounts = {
    all: meta.status_counts?.all ?? meta.total ?? bookings.length,
    pending: meta.status_counts?.pending ?? bookings.filter((b) => b.status === 'pending').length,
    confirmed:
      meta.status_counts?.confirmed ?? bookings.filter((b) => b.status === 'confirmed').length,
    completed:
      meta.status_counts?.completed ?? bookings.filter((b) => b.status === 'completed').length,
    cancelled:
      meta.status_counts?.cancelled ?? bookings.filter((b) => b.status === 'cancelled').length,
  };

  const hasActiveFilters =
    filters.sort_by !== 'created_at' ||
    filters.sort_dir !== 'desc' ||
    filters.payment_status !== 'all' ||
    filters.service_id !== 'all';

  return (
    <div style={{ fontFamily: fonts.body }}>
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 24,
            right: 24,
            zIndex: 9999,
            padding: '14px 22px',
            borderRadius: 14,
            fontSize: 14,
            fontWeight: 600,
            background: toast.type === 'success' ? '#059669' : '#dc2626',
            color: '#fff',
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            animation: 'fadeIn 0.2s ease-out',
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

      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 28,
        }}
      >
        <div>
          <h1 style={pageTitle}>Bookings</h1>
          <p style={pageSubtitle}>Manage all customer booking requests</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* Refresh Button */}
          <button
            onClick={() => fetchBookings()}
            onMouseEnter={() => setRefreshHovered(true)}
            onMouseLeave={() => setRefreshHovered(false)}
            disabled={loading}
            style={{
              ...outlineBtnBase,
              background: refreshHovered ? '#eff6ff' : '#fff',
              borderColor: refreshHovered ? '#93c5fd' : '#e2e8f0',
              color: refreshHovered ? '#1d4ed8' : '#334155',
              boxShadow: refreshHovered
                ? '0 4px 12px rgba(37, 99, 235, 0.12)'
                : '0 1px 2px rgba(0, 0, 0, 0.04)',
              transform: refreshHovered ? 'translateY(-1px)' : 'translateY(0)',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
              padding: '11px 20px',
            }}
          >
            <svg
              width="14"
              height="14"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              style={{
                transition: 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
                transform: loading
                  ? 'rotate(360deg)'
                  : refreshHovered
                    ? 'rotate(180deg)'
                    : 'rotate(0deg)',
                animation: loading ? 'spin 0.8s linear infinite' : 'none',
              }}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>

          {/* New Booking Button */}
          <button
            onClick={() => setShowNewModal(true)}
            style={{
              ...solidBtnBase,
              padding: '11px 24px',
              cursor: 'pointer',
              transform: 'translateY(0)',
              transition: 'all 0.15s ease-in-out',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
          >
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
            New Booking
          </button>
        </div>
      </div>

      {/* ── Search Toolbar ──
       * Search box functional for:
       * 1. Client Name (e.g., "Sarah")
       * 2. Service Name (e.g., "Deep Cleaning", "Home Cleaning")
       * 3. Booking ID (e.g., "#0001", "0001", or "1")
       */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            ...searchBar,
            maxWidth: 500,
            position: 'relative',
            borderColor: search ? brand.royal : brand.border,
            boxShadow: search ? '0 0 0 3px rgba(37,99,235,0.1)' : '0 2px 6px rgba(10,35,66,0.02)',
            transition: 'border-color 0.2s, box-shadow 0.2s',
          }}
        >
          <svg
            width="16"
            height="16"
            fill="none"
            viewBox="0 0 24 24"
            stroke={search ? brand.royal : '#94a3b8'}
            strokeWidth="2.2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="Search by client name, service, booking ID (#0010), or status (e.g. Confirmed)..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1); // Reset page to 1 on each search stroke
            }}
            style={searchInput}
          />
          {/* Clear button when search text is active */}
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDebouncedSearch('');
                setPage(1);
              }}
              title="Clear search"
              style={{
                background: '#f1f5f9',
                border: 'none',
                borderRadius: '50%',
                width: 22,
                height: 22,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#64748b',
                transition: 'all 0.15s',
                padding: 0,
                flexShrink: 0,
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
              <svg
                width="12"
                height="12"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* ── Single Unified Filter Dropdown Box (Exact match with Billing & Transactions) ── */}
        <div ref={filterBoxRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => {
              if (!filterBoxOpen) {
                setDraftSortBy(filters.sort_by);
                setDraftSortDir(filters.sort_dir);
                setDraftPaymentStatus(filters.payment_status);
                setDraftServiceId(filters.service_id);
              }
              setFilterBoxOpen(!filterBoxOpen);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 18px',
              borderRadius: 12,
              border:
                hasActiveFilters
                  ? `1.5px solid ${brand.royal}`
                  : `1.5px solid ${brand.border}`,
              background: filterBoxOpen ? '#f1f5f9' : '#fff',
              color:
                hasActiveFilters
                  ? brand.royal
                  : '#334155',
              fontSize: 13,
              fontWeight: 700,
              fontFamily: fonts.heading,
              cursor: 'pointer',
              transition: 'all 0.15s',
              boxShadow: filterBoxOpen
                ? '0 4px 12px rgba(10,35,66,0.1)'
                : '0 2px 6px rgba(10,35,66,0.02)',
            }}
            onMouseEnter={(e) => {
              if (!filterBoxOpen) {
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.borderColor = '#cbd5e1';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }
            }}
            onMouseLeave={(e) => {
              if (!filterBoxOpen) {
                e.currentTarget.style.background = '#fff';
                e.currentTarget.style.borderColor = hasActiveFilters ? brand.royal : brand.border;
                e.currentTarget.style.transform = 'translateY(0)';
              }
            }}
          >
            <svg
              width="14"
              height="14"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M3 4h18M7 8h10M10 12h4" />
            </svg>
            Sort & Filters
            <svg
              width="12"
              height="12"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2.5"
              style={{
                transform: filterBoxOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s ease',
              }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
            {hasActiveFilters && (
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: brand.royal,
                }}
              />
            )}
          </button>

          {/* Unified Filter Dropdown Box Popup (Matches Billing & Transactions) */}
          {filterBoxOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                zIndex: 1050,
                background: '#fff',
                borderRadius: 18,
                padding: '22px 24px',
                width: 350,
                maxWidth: '92vw',
                boxShadow: '0 20px 50px rgba(10,35,66,0.22)',
                border: `1.5px solid ${brand.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                animation: 'fadeIn 0.15s ease-out',
                fontFamily: fonts.body,
              }}
            >
              {/* Filter Box Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: '1px solid #f1f5f9',
                  paddingBottom: 12,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#64748b',
                      textTransform: 'uppercase',
                      letterSpacing: 0.5,
                    }}
                  >
                    Filters & Sorting
                  </div>
                  <h4
                    style={{
                      margin: '2px 0 0',
                      fontSize: 16,
                      fontWeight: 800,
                      color: brand.navy,
                      fontFamily: fonts.heading,
                    }}
                  >
                    Filter Options
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setFilterBoxOpen(false)}
                  title="Close"
                  style={{
                    border: 'none',
                    background: '#f1f5f9',
                    borderRadius: '50%',
                    width: 28,
                    height: 28,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#64748b',
                    fontSize: 13,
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
              </div>

              {/* 1. Sort by Order */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: 6,
                    letterSpacing: 0.5,
                  }}
                >
                  Sort by Order
                </label>
                <select
                  value={draftSortDir}
                  onChange={(e) => setDraftSortDir(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: `1.5px solid ${brand.border}`,
                    background: '#f8fafc',
                    color: brand.navy,
                    fontSize: 13,
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                    fontFamily: fonts.body,
                  }}
                >
                  <option value="desc">Newest First</option>
                  <option value="asc">Oldest First</option>
                </select>
              </div>

              {/* 2. Sort by Field */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: 6,
                    letterSpacing: 0.5,
                  }}
                >
                  Sort by Field
                </label>
                <select
                  value={draftSortBy}
                  onChange={(e) => setDraftSortBy(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: `1.5px solid ${brand.border}`,
                    background: '#f8fafc',
                    color: brand.navy,
                    fontSize: 13,
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                    fontFamily: fonts.body,
                  }}
                >
                  <option value="created_at">Date Created (Default)</option>
                  <option value="id">Booking ID</option>
                  <option value="preferred_date">Preferred Date</option>
                  <option value="client_name">Client Name</option>
                  <option value="service_name">Service Name</option>
                  <option value="total_amount">Total Amount</option>
                  <option value="status">Status</option>
                </select>
              </div>

              {/* 3. Filter by Payment Status */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: 6,
                    letterSpacing: 0.5,
                  }}
                >
                  Filter by Payment Status
                </label>
                <select
                  value={draftPaymentStatus}
                  onChange={(e) => setDraftPaymentStatus(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: `1.5px solid ${brand.border}`,
                    background: '#f8fafc',
                    color: brand.navy,
                    fontSize: 13,
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                    fontFamily: fonts.body,
                  }}
                >
                  <option value="all">All Statuses</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>

              {/* 4. Filter by Service Type */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: 6,
                    letterSpacing: 0.5,
                  }}
                >
                  Filter by Service Type
                </label>
                <select
                  value={draftServiceId}
                  onChange={(e) => setDraftServiceId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: `1.5px solid ${brand.border}`,
                    background: '#f8fafc',
                    color: brand.navy,
                    fontSize: 13,
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                    fontFamily: fonts.body,
                  }}
                >
                  <option value="all">All Services</option>
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Box Action Buttons */}
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  marginTop: 4,
                  paddingTop: 12,
                  borderTop: '1px solid #f1f5f9',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setDraftSortBy('created_at');
                    setDraftSortDir('desc');
                    setDraftPaymentStatus('all');
                    setDraftServiceId('all');
                    setFilters({
                      sort_by: 'created_at',
                      sort_dir: 'desc',
                      payment_status: 'all',
                      service_id: 'all',
                    });
                    setPage(1);
                    setFilterBoxOpen(false);
                  }}
                  style={{
                    ...outlineBtnBase,
                    flex: 1,
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    padding: '10px 14px',
                    cursor: 'pointer',
                    fontFamily: fonts.heading,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#fee2e2';
                    e.currentTarget.style.color = '#dc2626';
                    e.currentTarget.style.borderColor = '#fca5a5';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#fff';
                    e.currentTarget.style.color = '#334155';
                    e.currentTarget.style.borderColor = brand.border;
                  }}
                >
                  Reset All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilters({
                      sort_by: draftSortBy,
                      sort_dir: draftSortDir,
                      payment_status: draftPaymentStatus,
                      service_id: draftServiceId,
                    });
                    setPage(1);
                    setFilterBoxOpen(false);
                  }}
                  style={{
                    ...solidBtnBase,
                    flex: 1,
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    padding: '10px 14px',
                    cursor: 'pointer',
                    fontFamily: fonts.heading,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.opacity = '0.88';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(10,35,66,0.30)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = '1';
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(10,35,66,0.2)';
                  }}
                >
                  Apply Filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Active Filter Indicators Badge Pill */}
        {hasActiveFilters && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 600,
              color: '#1d4ed8',
            }}
          >
            <span>
              Filters Active:{' '}
              {[
                filters.sort_dir !== 'desc' || filters.sort_by !== 'created_at' ? 'Sorted' : null,
                filters.payment_status !== 'all' ? filters.payment_status.toUpperCase() : null,
                filters.service_id !== 'all' ? 'Service Filtered' : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftSortBy('created_at');
                setDraftSortDir('desc');
                setDraftPaymentStatus('all');
                setDraftServiceId('all');
                setFilters({
                  sort_by: 'created_at',
                  sort_dir: 'desc',
                  payment_status: 'all',
                  service_id: 'all',
                });
                setPage(1);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#1d4ed8',
                display: 'flex',
                alignItems: 'center',
                padding: 0,
              }}
              title="Clear all filters"
            >
              <svg
                width="13"
                height="13"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* ── Status Tab Filter Buttons — Services-style (blue brand palette, tabBtn token) ── */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 22, flexWrap: 'wrap' }}>
        {STATUS_TABS.map((tab) => {
          const isSelected = activeTab === tab.key;
          const count = tabCounts[tab.key] ?? 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
              }}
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
              onMouseEnter={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 3px 8px rgba(10,35,66,0.1)';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                  e.currentTarget.style.background = '#f8fafc';
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                  e.currentTarget.style.borderColor = brand.border;
                  e.currentTarget.style.background = '#fff';
                }
              }}
            >
              {tab.label}
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  marginLeft: 2,
                  opacity: isSelected ? 0.85 : 0.5,
                }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bookings Table */}
      <div style={{ ...card, overflow: 'visible', position: 'relative' }}>
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', borderRadius: 18 }}>
          <div style={{ minWidth: 880 }}>
            {/* Table Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  '95px minmax(180px, 1.4fr) minmax(160px, 1.2fr) minmax(130px, 1fr) 115px 110px',
                padding: '14px 24px',
                borderBottom: `1px solid ${brand.border}`,
                background: brand.softBg,
                alignItems: 'center',
                gap: 16,
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
              }}
            >
              {['BOOKING ID', 'CLIENT', 'SERVICE', 'PREFERRED DATE', 'STATUS', 'ACTIONS'].map(
                (h) => (
                  <span
                    key={h}
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: '#64748b',
                      letterSpacing: 0.8,
                      textTransform: 'uppercase',
                      textAlign: h === 'ACTIONS' ? 'right' : 'left',
                      paddingRight: h === 'ACTIONS' ? 6 : 0,
                    }}
                  >
                    {h}
                  </span>
                )
              )}
            </div>

            {/* Table Body */}
            {loading ? (
              <div style={{ textAlign: 'center', padding: 60, color: '#94a3b8', fontSize: 14 }}>
                Loading bookings...
              </div>
            ) : bookings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    background: '#eff6ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 12px',
                    color: '#2563eb',
                  }}
                >
                  <svg
                    width="22"
                    height="22"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </div>
                <div style={{ fontWeight: 700, color: brand.navy, fontSize: 15, marginBottom: 4 }}>
                  {debouncedSearch
                    ? `No bookings matching "${debouncedSearch}"`
                    : 'No bookings found'}
                </div>
                <div style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>
                  {debouncedSearch
                    ? 'Try searching with another client name, service title, or booking ID.'
                    : 'Click "New Booking" to create your first booking dispatch.'}
                </div>
                {debouncedSearch ? (
                  <button
                    onClick={() => {
                      setSearch('');
                      setDebouncedSearch('');
                      setPage(1);
                    }}
                    style={{ ...outlineBtnBase, fontSize: 12, padding: '8px 18px', gap: 6 }}
                  >
                    <svg
                      width="13"
                      height="13"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Clear Search Filter
                  </button>
                ) : (
                  <button
                    onClick={() => setShowNewModal(true)}
                    style={{ ...solidBtnBase, fontSize: 12, padding: '8px 18px' }}
                  >
                    <svg
                      width="13"
                      height="13"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    Create Booking Now
                  </button>
                )}
              </div>
            ) : (
              bookings.map((booking, idx) => {
                const initials = booking.client?.name
                  ? booking.client.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2)
                  : 'CM';
                const avatarColor = getClientAvatarColor(booking.client);
                const catCfg = BOOKING_CATEGORY_CONFIG[booking.service?.category] || DEFAULT_CATEGORY_CFG;
                const svcColor = serviceColors[booking.service?.name] || '#6366f1';
                const bookingIdStr = `#${String(booking.id).padStart(4, '0')}`;

                return (
                  <div
                    key={booking.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        '95px minmax(180px, 1.4fr) minmax(160px, 1.2fr) minmax(130px, 1fr) 115px 110px',
                      padding: '16px 24px',
                      borderBottom: '1px solid #f1f5f9',
                      alignItems: 'center',
                      gap: 16,
                      transition: 'background 0.15s',
                      background: '#fff',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
                  >
                    {/* Booking ID */}
                    <div>
                      <span style={idBadge}>{bookingIdStr}</span>
                    </div>

                    {/* Client */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <div style={avatar(avatarColor, 38)}>{initials}</div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: 600,
                            color: brand.navy,
                            display: 'block',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {booking.client?.name || '—'}
                        </span>
                        {booking.client?.contact_number && (
                          <span
                            style={{
                              fontSize: 11,
                              color: '#94a3b8',
                              fontWeight: 600,
                              display: 'block',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {booking.client.contact_number}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Service */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: catCfg.dot,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: catCfg.color,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {booking.service?.name || '—'}
                      </span>
                    </div>

                    {/* Date */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: '#64748b',
                        fontSize: 13,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <svg
                        width="14"
                        height="14"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="#94a3b8"
                        strokeWidth="2"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      {booking.preferred_date
                        ? new Date(booking.preferred_date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : '—'}
                    </div>

                    {/* Status (Clickable Dropdown Pill) */}
                    <div onClick={(e) => e.stopPropagation()}>
                      {(() => {
                        const cfg =
                          BOOKING_STATUS_CONFIG[booking.status] || BOOKING_STATUS_CONFIG.pending;
                        const isMenuOpen = statusMenuAnchor?.id === booking.id;
                        return (
                          <button
                            type="button"
                            data-status-trigger={booking.id}
                            title="Click to change booking status"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isMenuOpen) {
                                setStatusMenuAnchor(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setStatusMenuAnchor({ id: booking.id, booking, rect });
                              }
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '3px 8px',
                              borderRadius: 9999,
                              fontSize: 11,
                              fontWeight: 600,
                              border: `1px solid ${cfg.border}`,
                              background: cfg.bg,
                              color: cfg.color,
                              lineHeight: 1.2,
                              whiteSpace: 'nowrap',
                              userSelect: 'none',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                              boxShadow: isMenuOpen ? '0 0 0 2px rgba(10,35,66,0.1)' : 'none',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = 'translateY(-1px)';
                              e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = 'none';
                              e.currentTarget.style.boxShadow = isMenuOpen
                                ? '0 0 0 2px rgba(10,35,66,0.1)'
                                : 'none';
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
                            {/* Little chevron */}
                            <svg
                              width="9"
                              height="9"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              style={{
                                transform: isMenuOpen ? 'rotate(180deg)' : 'none',
                                transition: 'transform 0.2s ease',
                                opacity: 0.7,
                                marginLeft: 1,
                              }}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                          </button>
                        );
                      })()}
                    </div>

                    {/* Actions */}
                    <div
                      style={{
                        display: 'flex',
                        gap: 6,
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        position: 'relative',
                      }}
                      onClick={(e) => e.stopPropagation()}
                      data-menu-container
                    >
                      {/* WhatsApp Client — Always Visible */}
                      <a
                        href={getAdminDispatchWALink(
                          booking,
                          booking.status === 'completed' ? 'completed' : 'confirmed'
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="WhatsApp Client"
                        style={{
                          ...actionBtn,
                          textDecoration: 'none',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.background = '#f0fdf4';
                          e.currentTarget.style.borderColor = '#bbf7d0';
                          e.currentTarget.style.color = '#16a34a';
                          e.currentTarget.style.boxShadow = '0 4px 10px rgba(22, 163, 74, 0.12)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'none';
                          e.currentTarget.style.background = '#fff';
                          e.currentTarget.style.borderColor = brand.border;
                          e.currentTarget.style.color = '#64748b';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
                        </svg>
                      </a>

                      {/* View Details — Always Visible */}
                      <button
                        type="button"
                        title="View Details"
                        onClick={() => navigate(`/admin/bookings/${booking.id}`)}
                        style={actionBtn}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.background = '#eff6ff';
                          e.currentTarget.style.borderColor = '#bfdbfe';
                          e.currentTarget.style.color = '#2563eb';
                          e.currentTarget.style.boxShadow = '0 4px 10px rgba(37, 99, 235, 0.12)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'none';
                          e.currentTarget.style.background = '#fff';
                          e.currentTarget.style.borderColor = brand.border;
                          e.currentTarget.style.color = '#64748b';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        <svg
                          width="14"
                          height="14"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>

                      {/* Dropdown Overflow (⋮) Menu Button (Portal-triggered) */}
                      <button
                        type="button"
                        data-action-trigger={booking.id}
                        title="More options"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (menuAnchor?.id === booking.id) {
                            setMenuAnchor(null);
                          } else {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenuAnchor({ id: booking.id, booking, rect });
                          }
                        }}
                        style={{
                          ...actionBtn,
                          background: menuAnchor?.id === booking.id ? '#f1f5f9' : '#fff',
                          borderColor: menuAnchor?.id === booking.id ? '#cbd5e1' : brand.border,
                          color: menuAnchor?.id === booking.id ? brand.navy : '#64748b',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-1px)';
                          e.currentTarget.style.background = '#f1f5f9';
                          e.currentTarget.style.borderColor = '#cbd5e1';
                          e.currentTarget.style.color = brand.navy;
                          e.currentTarget.style.boxShadow = '0 4px 10px rgba(10, 35, 66, 0.08)';
                        }}
                        onMouseLeave={(e) => {
                          if (menuAnchor?.id !== booking.id) {
                            e.currentTarget.style.transform = 'none';
                            e.currentTarget.style.background = '#fff';
                            e.currentTarget.style.borderColor = brand.border;
                            e.currentTarget.style.color = '#64748b';
                            e.currentTarget.style.boxShadow = 'none';
                          }
                        }}
                      >
                        <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24">
                          <circle cx="12" cy="5" r="2" />
                          <circle cx="12" cy="12" r="2" />
                          <circle cx="12" cy="19" r="2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Pagination */}
        {meta.last_page > 1 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderTop: `1px solid ${brand.border}`,
              borderBottomLeftRadius: 18,
              borderBottomRightRadius: 18,
              background: '#fff',
            }}
          >
            <span style={{ fontSize: 13, color: '#64748b' }}>
              Showing {meta.from}–{meta.to} of {meta.total} entries
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <PaginationBtn
                label="‹"
                active={false}
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              />
              {Array.from({ length: Math.min(meta.last_page, 5) }, (_, i) => i + 1).map((p) => (
                <PaginationBtn key={p} label={p} active={p === page} onClick={() => setPage(p)} />
              ))}
              {meta.last_page > 5 && <span style={{ padding: '0 4px', color: '#94a3b8' }}>…</span>}
              {meta.last_page > 5 && (
                <PaginationBtn
                  label={meta.last_page}
                  active={page === meta.last_page}
                  onClick={() => setPage(meta.last_page)}
                />
              )}
              <PaginationBtn
                label="›"
                active={false}
                disabled={page >= meta.last_page}
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── CREATE NEW BOOKING MODAL ───────────────────────── */}
      {showNewModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(6, 20, 41, 0.65)',
            backdropFilter: 'blur(5px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !formSubmitting) {
              setShowNewModal(false);
            }
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              width: '100%',
              maxWidth: 680,
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 60px rgba(10, 35, 66, 0.25)',
              border: `1px solid ${brand.border}`,
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 26px',
                borderBottom: `1px solid ${brand.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#fff',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                    color: brand.royal,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 18,
                      fontWeight: 800,
                      color: brand.navy,
                      fontFamily: fonts.heading,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    Create New Booking
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748b' }}>
                    Schedule cleaning service & assign customer dispatch details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !formSubmitting && setShowNewModal(false)}
                disabled={formSubmitting}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: `1px solid ${brand.border}`,
                  background: '#f8fafc',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  transition: 'all 0.15s',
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
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={handleCreateBooking}
              style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}
            >
              <div
                style={{
                  padding: '22px 26px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                {formError && (
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius: 12,
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      fontSize: 13,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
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
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 8v4m0 4h.01" />
                    </svg>
                    <span>{formError}</span>
                  </div>
                )}

                {/* SECTION 1: Client Information */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: `1px solid ${brand.border}`,
                    borderRadius: 14,
                    padding: '16px 18px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                    <svg
                      width="15"
                      height="15"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke={brand.royal}
                      strokeWidth="2.2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: brand.navy,
                        textTransform: 'uppercase',
                        letterSpacing: 0.5,
                        fontFamily: fonts.heading,
                      }}
                    >
                      Client Information
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 12 }}>
                    <div>
                      <FormLabel required>Full Name</FormLabel>
                      <input
                        type="text"
                        placeholder="e.g. Sarah Jenkins"
                        value={form.name}
                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        required
                        style={{ ...inputStyleBase, background: '#fff' }}
                      />
                    </div>
                    <div>
                      <FormLabel required>Contact Number</FormLabel>
                      <input
                        type="text"
                        placeholder="+971 50 000 0000"
                        value={form.contactNumber}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            contactNumber: formatPhoneNumber(e.target.value),
                          }))
                        }
                        required
                        style={{ ...inputStyleBase, background: '#fff' }}
                      />
                    </div>
                    <div>
                      <FormLabel>Email (Optional)</FormLabel>
                      <input
                        type="email"
                        placeholder="client@mail.com"
                        value={form.email}
                        onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                        style={{
                          ...inputStyleBase,
                          background: '#fff',
                          borderColor:
                            form.email.trim() && !form.email.includes('@')
                              ? '#fca5a5'
                              : undefined,
                        }}
                      />
                      {form.email.trim() && !form.email.includes('@') && (
                        <div
                          style={{
                            marginTop: 5,
                            padding: '4px 8px',
                            borderRadius: 6,
                            background: 'rgba(239, 68, 68, 0.08)',
                            border: '1px solid rgba(239, 68, 68, 0.22)',
                            color: '#dc2626',
                            fontSize: 11,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                            fontWeight: 600,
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
                            <path d="M12 8v4m0 4h.01" />
                          </svg>
                          <span>Email must include an @ symbol</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* SECTION 2: Service & Custom Time Scheduling */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: `1px solid ${brand.border}`,
                    borderRadius: 14,
                    padding: '16px 18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <svg
                        width="15"
                        height="15"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke={brand.royal}
                        strokeWidth="2.2"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2" strokeLinecap="round" strokeLinejoin="round" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 800,
                          color: brand.navy,
                          textTransform: 'uppercase',
                          letterSpacing: 0.5,
                          fontFamily: fonts.heading,
                        }}
                      >
                        Service & Timing
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        color: brand.royal,
                        background: '#eff6ff',
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontWeight: 600,
                        fontFamily: fonts.heading,
                      }}
                    >
                      Format: {is12Hour ? '12-Hour (AM/PM)' : '24-Hour'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12 }}>
                    <div>
                      <FormLabel required>Service Type</FormLabel>
                      <select
                        value={form.serviceId}
                        onChange={(e) => handleServiceChange(e.target.value)}
                        required
                        style={{ ...selectStyleBase, background: '#fff' }}
                      >
                        <option value="">-- Choose Service --</option>
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} {s.base_price ? `(AED ${s.base_price})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <FormLabel required>Preferred Date</FormLabel>
                      <input
                        type="date"
                        value={form.preferredDate}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, preferredDate: e.target.value }))
                        }
                        required
                        style={{ ...inputStyleBase, background: '#fff' }}
                      />
                    </div>
                  </div>

                  {/* Custom Time: Image 2 style Hour : Minute [AM/PM] */}
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                      <ClockTimeInput
                        label="Set From"
                        hour={form.fromHour}
                        minute={form.fromMinute}
                        period={form.fromPeriod}
                        is12Hour={is12Hour}
                        onHourChange={(val) => setForm((prev) => ({ ...prev, fromHour: val }))}
                        onMinuteChange={(val) => setForm((prev) => ({ ...prev, fromMinute: val }))}
                        onPeriodChange={(val) => setForm((prev) => ({ ...prev, fromPeriod: val }))}
                        onClear={() => setForm((prev) => ({ ...prev, fromHour: '', fromMinute: '' }))}
                      />
                      <ClockTimeInput
                        label="Set To"
                        hour={form.toHour}
                        minute={form.toMinute}
                        period={form.toPeriod}
                        is12Hour={is12Hour}
                        onHourChange={(val) => setForm((prev) => ({ ...prev, toHour: val }))}
                        onMinuteChange={(val) => setForm((prev) => ({ ...prev, toMinute: val }))}
                        onPeriodChange={(val) => setForm((prev) => ({ ...prev, toPeriod: val }))}
                        onClear={() => setForm((prev) => ({ ...prev, toHour: '', toMinute: '' }))}
                      />
                    </div>

                    {(form.fromHour || form.toHour) && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: '6px 12px',
                          borderRadius: 8,
                          background: '#eff6ff',
                          border: '1px solid #dbeafe',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12,
                          color: brand.royal,
                          fontWeight: 600,
                          fontFamily: fonts.heading,
                        }}
                      >
                        <svg
                          width="13"
                          height="13"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.5"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
                        </svg>
                        <span>
                          Time Window:{' '}
                          {formatTimeBox(
                            form.fromHour,
                            form.fromMinute,
                            form.fromPeriod,
                            is12Hour
                          ) || '—'}{' '}
                          →{' '}
                          {formatTimeBox(
                            form.toHour,
                            form.toMinute,
                            form.toPeriod,
                            is12Hour
                          ) || '—'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* SECTION 3: Service Address */}
                <div>
                  <FormLabel required>Service Address</FormLabel>
                  <textarea
                    rows={2}
                    placeholder="Apartment/Villa #, Street, District/Area, Abu Dhabi/Dubai"
                    value={form.address}
                    onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                    required
                    style={{ ...inputStyleBase, resize: 'vertical' }}
                  />
                </div>

                {/* SECTION 4: Status & Total Amount (Payment Status & Payment Method REMOVED) */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: `1px solid ${brand.border}`,
                    borderRadius: 14,
                    padding: '16px 18px',
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr',
                    gap: 16,
                    alignItems: 'end',
                  }}
                >
                  <div>
                    <FormLabel>Initial Status</FormLabel>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {['pending', 'confirmed'].map((st) => {
                        const active = form.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, status: st }))}
                            style={{
                              flex: 1,
                              padding: '9px 10px',
                              borderRadius: 10,
                              border: `1.5px solid ${active ? brand.royal : brand.border}`,
                              background: active ? '#eff6ff' : '#fff',
                              color: active ? brand.royal : '#64748b',
                              fontSize: 12,
                              fontWeight: active ? 700 : 500,
                              fontFamily: fonts.heading,
                              textTransform: 'capitalize',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <FormLabel>Total Rate (AED)</FormLabel>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="60.00"
                      value={form.totalAmount}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, totalAmount: e.target.value }))
                      }
                      style={{ ...inputStyleBase, background: '#fff' }}
                    />
                  </div>
                </div>

                {/* SECTION 5: Special Notes & Dispatch Instructions */}
                <div>
                  <FormLabel>Special Notes & Dispatch Instructions</FormLabel>
                  <textarea
                    rows={2}
                    placeholder="E.g., Gate entry code, key with reception, focus on master bathroom & balcony..."
                    value={form.notes}
                    onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                    style={{ ...inputStyleBase, resize: 'vertical' }}
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: '16px 26px',
                  borderTop: `1px solid ${brand.border}`,
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 12,
                  background: '#fff',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  disabled={formSubmitting}
                  style={{
                    ...outlineBtnBase,
                    padding: '10px 20px',
                    fontSize: 13,
                    fontFamily: fonts.heading,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting || loadingModalData}
                  style={{
                    ...solidBtnBase,
                    padding: '10px 24px',
                    fontSize: 13,
                    fontFamily: fonts.heading,
                    opacity: formSubmitting ? 0.7 : 1,
                    cursor: formSubmitting ? 'not-allowed' : 'pointer',
                  }}
                >
                  {formSubmitting ? (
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
                      Creating Booking...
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
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Create Booking
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT BOOKING MODAL ──────────────────────────────── */}
      {editBooking && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(6, 20, 41, 0.65)',
            backdropFilter: 'blur(5px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSubmitting) setEditBooking(null);
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 22,
              width: '100%',
              maxWidth: 680,
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 60px rgba(10, 35, 66, 0.25)',
              border: `1px solid ${brand.border}`,
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '22px 28px',
                borderBottom: `1px solid ${brand.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: brand.softBg,
              }}
            >
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: brand.navy, margin: 0 }}>
                  Edit Booking #{String(editBooking.id).padStart(4, '0')}
                </h2>
                <p style={{ fontSize: 13, color: '#64748b', margin: '3px 0 0' }}>
                  Update dispatch schedule, client contact, or booking status
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditBooking(null)}
                disabled={editSubmitting}
                style={{
                  background: '#fff',
                  border: `1px solid ${brand.border}`,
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
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.background = '#f1f5f9';
                  e.currentTarget.style.color = '#0f172a';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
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
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form */}
            <form
              onSubmit={handleUpdateBooking}
              style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}
            >
              <div
                style={{
                  padding: '24px 28px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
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
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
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
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span>{editError}</span>
                  </div>
                )}

                {/* Row 1: Client Name & Contact */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <FormLabel required>Client Full Name</FormLabel>
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="E.g., Sarah Al Mansoori"
                      style={inputStyleBase}
                      required
                    />
                  </div>
                  <div>
                    <FormLabel required>Contact Phone Number</FormLabel>
                    <input
                      type="text"
                      value={editForm.contactNumber}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, contactNumber: e.target.value }))
                      }
                      placeholder="+971 50 123 4567"
                      style={inputStyleBase}
                      required
                    />
                  </div>
                </div>

                {/* Row 2: Email & Service */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <FormLabel>Client Email</FormLabel>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="client@example.com"
                      style={inputStyleBase}
                    />
                  </div>
                  <div>
                    <FormLabel required>Service Type</FormLabel>
                    <select
                      value={editForm.serviceId}
                      onChange={(e) => handleEditServiceChange(e.target.value)}
                      style={selectStyleBase}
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

                {/* Row 3: Preferred Date & Time Slot */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <FormLabel required>Preferred Date</FormLabel>
                    <input
                      type="date"
                      value={editForm.preferredDate}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, preferredDate: e.target.value }))
                      }
                      style={inputStyleBase}
                      required
                    />
                  </div>
                  <div>
                    <FormLabel>Preferred Time Slot</FormLabel>
                    <select
                      value={editForm.timeSlot}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, timeSlot: e.target.value }))
                      }
                      style={selectStyleBase}
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {editForm.timeSlot === 'Custom Time' && (
                  <div>
                    <FormLabel>Specify Custom Dispatch Time</FormLabel>
                    <input
                      type="text"
                      placeholder="E.g., 10:30 AM or 02:15 PM sharp"
                      value={editForm.customTime}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, customTime: e.target.value }))
                      }
                      style={inputStyleBase}
                    />
                  </div>
                )}

                {/* Row 4: Service Address */}
                <div>
                  <FormLabel required>Service Location / Address</FormLabel>
                  <input
                    type="text"
                    placeholder="Apartment/Villa No., Building, Street, Area, Dubai"
                    value={editForm.address}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, address: e.target.value }))}
                    style={inputStyleBase}
                    required
                  />
                </div>

                {/* Row 5: Status (with color preview badge) & Total Amount */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr',
                    gap: 16,
                    alignItems: 'flex-start',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <FormLabel>Booking Status</FormLabel>
                      {(() => {
                        const cfg =
                          BOOKING_STATUS_CONFIG[editForm.status] || BOOKING_STATUS_CONFIG.pending;
                        return (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '3px 8px',
                              borderRadius: 9999,
                              fontSize: 11,
                              fontWeight: 600,
                              border: `1px solid ${cfg.border}`,
                              background: cfg.bg,
                              color: cfg.color,
                              lineHeight: 1.2,
                              whiteSpace: 'nowrap',
                              userSelect: 'none',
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
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                      style={selectStyleBase}
                    >
                      <option value="pending">Pending (Awaiting Dispatch)</option>
                      <option value="confirmed">Confirmed (Scheduled)</option>
                      <option value="completed">Completed (Finished)</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div>
                    <FormLabel>Total Due (AED)</FormLabel>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="35.00"
                      value={editForm.totalAmount}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, totalAmount: e.target.value }))
                      }
                      style={inputStyleBase}
                    />
                  </div>
                </div>

                {/* Row 6: Payment Status & Method */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <FormLabel>Payment Status</FormLabel>
                    <select
                      value={editForm.paymentStatus}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, paymentStatus: e.target.value }))
                      }
                      style={selectStyleBase}
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="partial">Partial</option>
                      <option value="paid">Paid</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </div>
                  <div>
                    <FormLabel>Payment Method</FormLabel>
                    <select
                      value={editForm.paymentMethod}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, paymentMethod: e.target.value }))
                      }
                      style={selectStyleBase}
                    >
                      <option value="Cash on Completion">Cash on Completion</option>
                      <option value="Credit / Debit Card">Credit / Debit Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Online Payment Link">Online Payment Link</option>
                    </select>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <FormLabel>Special Notes & Dispatch Instructions</FormLabel>
                  <textarea
                    rows={2}
                    placeholder="E.g., Gate code, key with reception, focus on living room..."
                    value={editForm.notes}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                    style={{ ...inputStyleBase, resize: 'vertical' }}
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: '16px 28px',
                  borderTop: `1px solid ${brand.border}`,
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 12,
                  background: '#fff',
                }}
              >
                <button
                  type="button"
                  onClick={() => setEditBooking(null)}
                  disabled={editSubmitting}
                  style={{
                    ...outlineBtnBase,
                    padding: '11px 22px',
                    fontSize: 13,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  style={{
                    ...solidBtnBase,
                    padding: '11px 26px',
                    fontSize: 13,
                    opacity: editSubmitting ? 0.7 : 1,
                    cursor: editSubmitting ? 'not-allowed' : 'pointer',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) =>
                    !editSubmitting && (e.currentTarget.style.transform = 'translateY(-2px)')
                  }
                  onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
                >
                  {editSubmitting ? (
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
                      Saving Changes...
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
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DELETE BOOKING CONFIRMATION MODAL ──────────────── */}
      {deleteBooking && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(6, 20, 41, 0.65)',
            backdropFilter: 'blur(5px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteBooking(null);
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 22,
              width: '100%',
              maxWidth: 480,
              padding: '30px',
              boxShadow: '0 25px 60px rgba(10, 35, 66, 0.25)',
              border: `1px solid ${brand.border}`,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 18px',
                color: '#dc2626',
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
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>

            <h3 style={{ fontSize: 20, fontWeight: 800, color: brand.navy, margin: '0 0 8px' }}>
              Delete Booking #{String(deleteBooking.id).padStart(4, '0')}?
            </h3>

            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 24px', lineHeight: 1.6 }}>
              Are you sure you want to permanently delete this booking for{' '}
              <strong style={{ color: brand.navy }}>
                {deleteBooking.client?.name || 'this client'}
              </strong>
              ? This will remove the dispatch record and cannot be undone.
            </p>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setDeleteBooking(null)}
                disabled={deleting}
                style={{
                  ...outlineBtnBase,
                  padding: '11px 24px',
                  fontSize: 13,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteBooking}
                disabled={deleting}
                style={{
                  ...solidBtnBase,
                  background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                  padding: '11px 26px',
                  fontSize: 13,
                  boxShadow: '0 4px 14px rgba(220, 38, 38, 0.3)',
                  opacity: deleting ? 0.7 : 1,
                  cursor: deleting ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
                onMouseEnter={(e) =>
                  !deleting && (e.currentTarget.style.transform = 'translateY(-2px)')
                }
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
              >
                {deleting ? (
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
                    Deleting...
                  </>
                ) : (
                  <>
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
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    Delete Booking
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PRINT MANIFEST MODAL ───────────────────────────── */}
      {printManifestBooking && (
        <PrintManifestModal
          booking={printManifestBooking}
          onClose={() => setPrintManifestBooking(null)}
        />
      )}

      {/* ── CONTEXTUAL ACTION MENU PORTAL (escapes all table & card overflow containers) ── */}
      {menuAnchor &&
        createPortal(
          <BookingActionMenu
            booking={menuAnchor.booking}
            rect={menuAnchor.rect}
            onClose={() => setMenuAnchor(null)}
            onEdit={() => {
              openEditModal(menuAnchor.booking);
              setMenuAnchor(null);
            }}
            onPrintManifest={() => {
              setPrintManifestBooking(menuAnchor.booking);
              setMenuAnchor(null);
            }}
            onDelete={() => {
              setDeleteBooking(menuAnchor.booking);
              setMenuAnchor(null);
            }}
          />,
          document.body
        )}

      {/* ── STATUS DROPDOWN PORTAL ── */}
      {statusMenuAnchor &&
        createPortal(
          <BookingStatusMenu
            booking={statusMenuAnchor.booking}
            rect={statusMenuAnchor.rect}
            onClose={() => setStatusMenuAnchor(null)}
            onSelect={(newStatus) => {
              const booking = statusMenuAnchor.booking;
              setStatusMenuAnchor(null);
              // Only show confirmation modal for irreversible/high-impact transitions
              if (newStatus === 'completed' || newStatus === 'cancelled') {
                setStatusModal({ booking, newStatus });
              } else {
                // pending ↔ confirmed: apply instantly, no modal
                applyStatusChange(booking, newStatus);
              }
            }}
          />,
          document.body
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
              const cfg = BOOKING_STATUS_CONFIG[statusModal.newStatus] || BOOKING_STATUS_CONFIG.pending;
              const refStr = `#${String(statusModal.booking.id).padStart(4, '0')}`;
              return (
                <>
                  {/* Status color icon */}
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
                    Change booking <strong>{refStr}</strong> status to:
                  </p>

                  {/* New status pill preview */}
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
                        ...outlineBtnBase,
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
                      onClick={handleConfirmStatusChange}
                      disabled={statusUpdating}
                      style={{
                        ...solidBtnBase,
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
    </div>
  );
}

/**
 * ClockTimeInput component matching Material Design time-picker box:
 * [ Hour ] : [ Minute ] [ AM/PM stacked ]
 */
function ClockTimeInput({
  label,
  hour,
  minute,
  period,
  is12Hour,
  onHourChange,
  onMinuteChange,
  onPeriodChange,
  onClear,
}) {
  const minuteRef = useRef(null);

  const handleHour = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    const num = parseInt(val, 10);
    if (!isNaN(num)) {
      if (is12Hour) {
        if (num > 12) val = '12';
        if (num === 0 && val.length === 2) val = '12';
      } else {
        if (num > 23) val = '23';
      }
    }
    onHourChange(val);
    if (val.length === 2 || (is12Hour && !isNaN(num) && num > 1)) {
      minuteRef.current?.focus();
      minuteRef.current?.select();
    }
  };

  const handleHourBlur = () => {
    if (hour && hour.length === 1) {
      onHourChange(hour.padStart(2, '0'));
    }
  };

  const handleMinute = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    const num = parseInt(val, 10);
    if (!isNaN(num) && num > 59) val = '59';
    onMinuteChange(val);
  };

  const handleMinuteBlur = () => {
    if (minute && minute.length === 1) {
      onMinuteChange(minute.padStart(2, '0'));
    }
  };

  const hasValue = Boolean(hour || minute);

  return (
    <div style={{ flex: 1 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: '#475569',
            textTransform: 'uppercase',
            letterSpacing: 0.6,
            fontFamily: fonts.heading,
          }}
        >
          {label}
        </span>
        {hasValue && (
          <button
            type="button"
            onClick={onClear}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: '#94a3b8',
              fontSize: 11,
              cursor: 'pointer',
              fontFamily: fonts.heading,
            }}
          >
            Clear
          </button>
        )}
      </div>

      <div
        style={{
          background: '#fff',
          border: `1.5px solid ${hasValue ? brand.royal : '#cbd5e1'}`,
          borderRadius: 12,
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          transition: 'all 0.15s ease',
          boxShadow: hasValue ? '0 0 0 3px rgba(37, 99, 235, 0.08)' : 'none',
        }}
      >
        {/* Hour Input Box */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <input
            type="text"
            inputMode="numeric"
            placeholder="--"
            value={hour}
            onChange={handleHour}
            onBlur={handleHourBlur}
            style={{
              width: 52,
              height: 46,
              borderRadius: 8,
              border: `1.5px solid ${hour ? brand.royal : '#e2e8f0'}`,
              background: hour ? '#eff6ff' : '#f8fafc',
              fontSize: 22,
              fontWeight: 800,
              textAlign: 'center',
              color: brand.navy,
              outline: 'none',
              fontFamily: fonts.heading,
              transition: 'all 0.15s',
            }}
          />
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: '#94a3b8',
              marginTop: 4,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            Hour
          </span>
        </div>

        {/* Colon */}
        <span
          style={{
            fontSize: 24,
            fontWeight: 800,
            color: brand.navy,
            marginBottom: 16,
            lineHeight: 1,
          }}
        >
          :
        </span>

        {/* Minute Input Box */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <input
            ref={minuteRef}
            type="text"
            inputMode="numeric"
            placeholder="--"
            value={minute}
            onChange={handleMinute}
            onBlur={handleMinuteBlur}
            style={{
              width: 52,
              height: 46,
              borderRadius: 8,
              border: `1.5px solid ${minute ? brand.royal : '#e2e8f0'}`,
              background: minute ? '#eff6ff' : '#f8fafc',
              fontSize: 22,
              fontWeight: 800,
              textAlign: 'center',
              color: brand.navy,
              outline: 'none',
              fontFamily: fonts.heading,
              transition: 'all 0.15s',
            }}
          />
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: '#94a3b8',
              marginTop: 4,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            Minute
          </span>
        </div>

        {/* AM / PM Stacked Selector inside the box */}
        {is12Hour && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 8,
              border: '1.5px solid #cbd5e1',
              overflow: 'hidden',
              marginLeft: 4,
              marginBottom: 16,
            }}
          >
            <button
              type="button"
              onClick={() => onPeriodChange('AM')}
              style={{
                padding: '4px 10px',
                border: 'none',
                borderBottom: '1px solid #cbd5e1',
                background: period === 'AM' ? '#eff6ff' : '#fff',
                color: period === 'AM' ? brand.royal : '#64748b',
                fontSize: 11,
                fontWeight: period === 'AM' ? 800 : 600,
                cursor: 'pointer',
                transition: 'all 0.15s',
                fontFamily: fonts.heading,
              }}
            >
              AM
            </button>
            <button
              type="button"
              onClick={() => onPeriodChange('PM')}
              style={{
                padding: '4px 10px',
                border: 'none',
                background: period === 'PM' ? '#eff6ff' : '#fff',
                color: period === 'PM' ? brand.royal : '#64748b',
                fontSize: 11,
                fontWeight: period === 'PM' ? 800 : 600,
                cursor: 'pointer',
                transition: 'all 0.15s',
                fontFamily: fonts.heading,
              }}
            >
              PM
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function FormLabel({ children, required }) {
  return (
    <label
      style={{
        display: 'block',
        fontSize: 11,
        fontWeight: 700,
        color: '#475569',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
        marginBottom: 6,
      }}
    >
      {children}
      {required && <span style={{ color: '#dc2626', marginLeft: 2 }}>*</span>}
    </label>
  );
}

const actionBtn = {
  width: 32,
  height: 32,
  borderRadius: 10,
  border: `1.5px solid ${brand.border}`,
  background: '#fff',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#64748b',
  transition: 'all 0.15s',
};

const dropdownItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  padding: '8px 12px',
  borderRadius: 8,
  border: 'none',
  background: 'transparent',
  fontSize: 13,
  fontWeight: 600,
  color: '#334155',
  cursor: 'pointer',
  fontFamily: fonts.heading,
  textAlign: 'left',
  transition: 'all 0.12s ease',
};

function PaginationBtn({ label, active, disabled, onClick }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        minWidth: 34,
        height: 34,
        borderRadius: 10,
        border: active ? 'none' : `1.5px solid ${brand.border}`,
        background: active
          ? `linear-gradient(135deg, ${brand.navy} 0%, ${brand.midBlue} 100%)`
          : '#fff',
        color: active ? '#fff' : disabled ? '#cbd5e1' : '#374151',
        fontSize: 13,
        fontWeight: active ? 700 : 500,
        cursor: disabled ? 'default' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: active ? '0 2px 8px rgba(10,35,66,0.2)' : 'none',
      }}
    >
      {label}
    </button>
  );
}

/**
 * BookingStatusMenu — portal dropdown listing all 4 statuses.
 * Current status is highlighted and non-actionable; others call onSelect.
 */
function BookingStatusMenu({ booking, rect, onClose, onSelect }) {
  const menuRef = useRef(null);
  const statuses = ['pending', 'confirmed', 'completed', 'cancelled'];
  const menuHeight = statuses.length * 42 + 16;
  const menuWidth = 168;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUp = spaceBelow < menuHeight + 10 && rect.top > menuHeight;
  const top = openUp ? rect.top - menuHeight - 4 : rect.bottom + 4;
  let left = rect.left;
  if (left + menuWidth > window.innerWidth - 10) left = window.innerWidth - menuWidth - 10;
  if (left < 10) left = 10;

  useEffect(() => {
    const handleDown = (e) => {
      if (e.target.closest('[data-status-trigger]')) return;
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    const handleScroll = () => onClose();
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', handleDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        top: Math.max(10, top),
        left,
        width: menuWidth,
        zIndex: 99999,
        background: '#fff',
        border: `1px solid ${brand.border}`,
        borderRadius: 12,
        boxShadow: '0 12px 32px -4px rgba(10,35,66,0.18), 0 4px 10px -2px rgba(10,35,66,0.08)',
        padding: 6,
        animation: 'fadeIn 0.12s ease-out',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {statuses.map((s) => {
        const cfg = BOOKING_STATUS_CONFIG[s];
        const isCurrent = booking.status === s;
        return (
          <button
            key={s}
            type="button"
            onClick={() => {
              if (!isCurrent) onSelect(s);
              else onClose();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              width: '100%',
              padding: '7px 12px',
              borderRadius: 8,
              border: 'none',
              background: isCurrent ? cfg.bg : 'transparent',
              fontSize: 12,
              fontWeight: 600,
              color: isCurrent ? cfg.color : '#334155',
              cursor: isCurrent ? 'default' : 'pointer',
              fontFamily: fonts.heading,
              transition: 'all 0.12s',
            }}
            onMouseEnter={(e) => {
              if (!isCurrent) e.currentTarget.style.background = '#f8fafc';
            }}
            onMouseLeave={(e) => {
              if (!isCurrent) e.currentTarget.style.background = 'transparent';
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: cfg.dot,
                flexShrink: 0,
              }}
            />
            {cfg.label}
            {isCurrent && (
              <svg
                width="12"
                height="12"
                fill="none"
                viewBox="0 0 24 24"
                stroke={cfg.color}
                strokeWidth="2.5"
                style={{ marginLeft: 'auto', flexShrink: 0 }}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * BookingActionMenu — portal ⋮ dropdown with Edit, Print Manifest, Delete.
 * Supports auto-flipping upward when near the viewport bottom.
 */
function BookingActionMenu({ booking, rect, onClose, onEdit, onPrintManifest, onDelete }) {
  const menuRef = useRef(null);

  // Auto-flip upward detection
  const menuHeight = 145;
  const menuWidth = 165;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUp = spaceBelow < menuHeight + 14 && rect.top > menuHeight;

  const top = openUp ? rect.top - menuHeight - 6 : rect.bottom + 6;
  let left = rect.right - menuWidth;
  if (left < 10) left = 10;
  if (left + menuWidth > window.innerWidth - 10) {
    left = window.innerWidth - menuWidth - 10;
  }

  useEffect(() => {
    const handleDown = (e) => {
      // If user clicked any action trigger button, let that button's onClick toggle it
      if (e.target.closest('[data-action-trigger]')) {
        return;
      }
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleScroll = () => {
      onClose();
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        top: Math.max(10, top),
        left,
        width: menuWidth,
        zIndex: 99999,
        background: '#fff',
        border: `1px solid ${brand.border}`,
        borderRadius: 12,
        boxShadow:
          '0 12px 32px -4px rgba(10,35,66,0.20), 0 6px 14px -2px rgba(10,35,66,0.10)',
        padding: 6,
        animation: 'fadeIn 0.12s ease-out',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Edit Booking */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onEdit();
        }}
        style={dropdownItemStyle}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = '#f8fafc';
          e.currentTarget.style.color = brand.navy;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = '#334155';
        }}
      >
        <svg
          width="14"
          height="14"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
        Edit Booking
      </button>

      {/* Print Manifest */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onPrintManifest();
        }}
        style={dropdownItemStyle}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = '#f8fafc';
          e.currentTarget.style.color = brand.navy;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = '#334155';
        }}
      >
        <svg
          width="14"
          height="14"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
          />
        </svg>
        Print Manifest
      </button>

      <div style={{ height: 1, background: '#f1f5f9', margin: '4px 0' }} />

      {/* Delete Booking */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        style={{ ...dropdownItemStyle, color: '#dc2626' }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = '#fef2f2';
          e.currentTarget.style.color = '#b91c1c';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = '#dc2626';
        }}
      >
        <svg
          width="14"
          height="14"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14H6L5 6" />
          <path d="M10 11v6M14 11v6M9 6V4h6v2" />
        </svg>
        Delete Booking
      </button>
    </div>
  );
}
