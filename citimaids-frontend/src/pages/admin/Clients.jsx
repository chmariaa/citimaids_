import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import ActionMenu from './ActionMenu';
import AdminToast from '../../components/AdminToast';
import { CustomSelect } from './BookingEditComponents';
import { useSettings } from '../../hooks/useSettings';
import { getItemsPerPage } from '../../utils/formatters';
import { parseActiveCities } from '../../utils/bookingForm';
import {
  brand,
  fonts,
  pageTitle,
  pageSubtitle,
  card,
  solidBtn as solidBtnToken,
  outlineBtn as outlineBtnToken,
  searchBar,
  searchInput,
  avatar as avatarToken,
  inputStyle as inputStyleToken,
  getClientAvatarColor,
} from './adminStyles';

export default function Clients() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [clients, setClients] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ name: '', contact_number: '', email: '', address: '' });
  const [formLoading, setFormLoading] = useState(false);
  const [filterBoxOpen, setFilterBoxOpen] = useState(false);
  const filterBoxRef = useRef(null);
  const [filters, setFilters] = useState({
    sort: 'newest',
    emirate: 'all',
    client_type: 'all',
  });
  const [draftSort, setDraftSort] = useState('newest');
  const [draftEmirate, setDraftEmirate] = useState('all');
  const [draftClientType, setDraftClientType] = useState('all');

  const hasActiveFilters =
    filters.sort !== 'newest' || filters.emirate !== 'all' || filters.client_type !== 'all';

  // Close filter dropdown on click outside or escape key press
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterBoxRef.current && !filterBoxRef.current.contains(e.target)) {
        setFilterBoxOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setFilterBoxOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const searchTimer = useRef(null);

  useEffect(() => {
    fetchClients();
  }, [page, filters, settings?.items_per_page]);
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setPage(1);
      fetchClients();
    }, 400);
    return () => clearTimeout(searchTimer.current);
  }, [search]);

  const fetchClients = async () => {
    setLoading(true);
    try {
      let sort_by = 'created_at';
      let sort_dir = 'desc';

      if (filters.sort === 'newest') {
        sort_by = 'created_at';
        sort_dir = 'desc';
      } else if (filters.sort === 'oldest') {
        sort_by = 'created_at';
        sort_dir = 'asc';
      } else if (filters.sort === 'bookings_desc') {
        sort_by = 'bookings_count';
        sort_dir = 'desc';
      } else if (filters.sort === 'spend_desc') {
        sort_by = 'total_spend';
        sort_dir = 'desc';
      } else if (filters.sort === 'name_asc') {
        sort_by = 'name';
        sort_dir = 'asc';
      }

      const params = { page, per_page: getItemsPerPage(settings, 15), sort_by, sort_dir };
      if (filters.emirate && filters.emirate !== 'all') {
        params.emirate = filters.emirate;
      }
      if (filters.client_type && filters.client_type !== 'all') {
        params.client_type = filters.client_type;
      }
      if (search) params.search = search;
      const res = await api.get('/clients', { params });
      setClients(res.data.data || []);
      setMeta(res.data);
    } catch (err) {
      console.error('Clients fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    const headers = [
      'ID',
      'Name',
      'Contact Number',
      'Email',
      'Address',
      'Total Bookings',
      'Joined Date',
    ];
    const rows = clients.map((c) => [
      `C${String(c.id).padStart(3, '0')}`,
      `"${c.name}"`,
      `"${c.contact_number || ''}"`,
      `"${c.email || ''}"`,
      `"${c.address || ''}"`,
      c.bookings_count || c.bookings?.length || 0,
      new Date(c.created_at).toLocaleDateString(),
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `citimaids_clients_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('Clients exported successfully.', 'success');
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/clients/${deleteModal.id}`);
      setDeleteModal(null);
      showToast('Client deleted successfully.', 'success');
      fetchClients();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete client.', 'error');
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      await api.post('/clients', form);
      setAddModal(false);
      setForm({ name: '', contact_number: '', email: '', address: '' });
      showToast('Client added successfully.', 'success');
      fetchClients();
    } catch {
      showToast('Failed to add client.', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      await api.put(`/clients/${editId}`, form);
      setEditModal(false);
      showToast('Client updated successfully.', 'success');
      fetchClients();
    } catch {
      showToast('Failed to update client.', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const showToast = (msg, type) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const totalPages = meta.last_page || 1;
  const pageNums = Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1);

  return (
    <div style={{ fontFamily: fonts.body }}>
      {/* Toast */}
      <AdminToast toast={toast} />

      {/* Delete Modal */}
      {deleteModal && (
        <Modal onClose={() => setDeleteModal(null)}>
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: '#fee2e2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                color: '#dc2626',
              }}
            >
              <svg
                width="24"
                height="24"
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
            <h3
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: brand.navy,
                margin: '0 0 8px',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
              }}
            >
              Delete Client?
            </h3>
            <p style={{ color: '#64748b', fontSize: 14, margin: '0 0 24px' }}>
              Are you sure you want to delete <strong>{deleteModal.name}</strong>? This cannot be
              undone.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <HoverBtn
                onClick={() => setDeleteModal(null)}
                base={outlineBtnToken}
                hoverStyle={{ background: '#f1f5f9', borderColor: '#cbd5e1', color: brand.navy }}
              >
                Cancel
              </HoverBtn>
              <HoverBtn
                onClick={handleDelete}
                base={{
                  ...solidBtnToken,
                  background: '#dc2626',
                  boxShadow: '0 4px 12px rgba(220,38,38,0.25)',
                }}
                hoverStyle={{
                  background: '#b91c1c',
                  opacity: 0.95,
                  transform: 'translateY(-1px)',
                  boxShadow: '0 6px 16px rgba(220,38,38,0.35)',
                }}
              >
                Delete
              </HoverBtn>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Client Modal */}
      {addModal && (
        <Modal onClose={() => setAddModal(false)} title="Add New Client">
          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <FormField label="Full Name" required>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Mohammed Al Mansoori"
                style={inputStyleToken}
              />
            </FormField>
            <FormField label="Contact Number">
              <input
                value={form.contact_number}
                onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                placeholder="+971 50 000 0000"
                style={inputStyleToken}
              />
            </FormField>
            <FormField label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="client@email.com"
                style={inputStyleToken}
              />
            </FormField>
            <FormField label="Address">
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Al Reem Island, Abu Dhabi"
                style={inputStyleToken}
              />
            </FormField>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <HoverBtn
                type="button"
                onClick={() => setAddModal(false)}
                base={{ ...outlineBtnToken, flex: 1, justifyContent: 'center' }}
                hoverStyle={{ background: '#f1f5f9', borderColor: '#cbd5e1', color: brand.navy }}
              >
                Cancel
              </HoverBtn>
              <HoverBtn
                type="submit"
                disabled={formLoading}
                base={{
                  ...solidBtnToken,
                  flex: 1,
                  justifyContent: 'center',
                  opacity: formLoading ? 0.6 : 1,
                }}
                hoverStyle={{
                  opacity: 0.88,
                  transform: 'translateY(-1px)',
                  boxShadow: '0 6px 18px rgba(10,35,66,0.3)',
                }}
              >
                {formLoading ? 'Saving...' : 'Add Client'}
              </HoverBtn>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Client Modal */}
      {editModal && (
        <Modal onClose={() => setEditModal(false)} title="Edit Client">
          <form
            onSubmit={handleEditSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <FormField label="Full Name" required>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Mohammed Al Mansoori"
                style={inputStyleToken}
              />
            </FormField>
            <FormField label="Contact Number">
              <input
                value={form.contact_number}
                onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                placeholder="+971 50 000 0000"
                style={inputStyleToken}
              />
            </FormField>
            <FormField label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="client@email.com"
                style={inputStyleToken}
              />
            </FormField>
            <FormField label="Address">
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Al Reem Island, Abu Dhabi"
                style={inputStyleToken}
              />
            </FormField>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <HoverBtn
                type="button"
                onClick={() => setEditModal(false)}
                base={{ ...outlineBtnToken, flex: 1, justifyContent: 'center' }}
                hoverStyle={{ background: '#f1f5f9', borderColor: '#cbd5e1', color: brand.navy }}
              >
                Cancel
              </HoverBtn>
              <HoverBtn
                type="submit"
                disabled={formLoading}
                base={{
                  ...solidBtnToken,
                  flex: 1,
                  justifyContent: 'center',
                  opacity: formLoading ? 0.6 : 1,
                }}
                hoverStyle={{
                  opacity: 0.88,
                  transform: 'translateY(-1px)',
                  boxShadow: '0 6px 18px rgba(10,35,66,0.3)',
                }}
              >
                {formLoading ? 'Saving...' : 'Save Changes'}
              </HoverBtn>
            </div>
          </form>
        </Modal>
      )}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6,
        }}
      >
        <div>
          <h1 style={pageTitle}>Clients</h1>
          <p style={pageSubtitle}>Manage all clients</p>
        </div>
        <HoverBtn
          onClick={() => {
            setForm({ name: '', contact_number: '', email: '', address: '' });
            setAddModal(true);
          }}
          base={solidBtnToken}
          hoverStyle={{
            opacity: 0.88,
            transform: 'translateY(-1px)',
            boxShadow: '0 6px 20px rgba(10,35,66,0.30)',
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
          Add Client
        </HoverBtn>
      </div>

      {/* Search & Actions */}
      <div
        style={{
          display: 'flex',
          gap: 10,
          margin: '20px 0 20px',
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 260px', minWidth: 200, maxWidth: 440 }}>
          <div style={{ ...searchBar, maxWidth: '100%' }}>
            <svg
              width="15"
              height="15"
              fill="none"
              viewBox="0 0 24 24"
              stroke="#94a3b8"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search client by name, phone, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={searchInput}
            />
          </div>
          {search && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: 8,
                background: 'rgba(255, 255, 255, 0.85)',
                backdropFilter: 'blur(10px)',
                borderRadius: 12,
                border: `1px solid ${brand.border}`,
                boxShadow: '0 10px 25px rgba(0,0,0,0.05)',
                maxHeight: 250,
                overflowY: 'auto',
                zIndex: 50,
              }}
            >
              {clients.length > 0 ? (
                clients.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => navigate(`/admin/clients/${c.id}`)}
                    style={{
                      padding: '10px 16px',
                      fontSize: 14,
                      color: brand.navy,
                      cursor: 'pointer',
                      borderBottom: '1px solid #f1f5f9',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <strong>{c.name}</strong>{' '}
                    <span style={{ color: '#64748b', fontSize: 12, marginLeft: 8 }}>
                      {c.contact_number}
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ padding: '10px 16px', fontSize: 13, color: '#64748b' }}>
                  No matches found...
                </div>
              )}
            </div>
          )}
        </div>
        {/* ── Single Unified Filter Dropdown Box Popover (Matches Services & Bookings) ── */}
        <div ref={filterBoxRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => {
              if (!filterBoxOpen) {
                setDraftSort(filters.sort);
                setDraftEmirate(filters.emirate);
                setDraftClientType(filters.client_type);
              }
              setFilterBoxOpen((prev) => !prev);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 18px',
              borderRadius: 12,
              border: hasActiveFilters
                ? `1.5px solid ${brand.royal || '#2563eb'}`
                : `1.5px solid ${brand.border}`,
              background: filterBoxOpen ? '#f1f5f9' : '#fff',
              color: hasActiveFilters ? brand.royal || '#2563eb' : '#334155',
              fontSize: 13,
              fontWeight: 700,
              fontFamily: fonts.heading,
              cursor: 'pointer',
              transition: 'all 0.15s',
              boxShadow: filterBoxOpen
                ? '0 4px 12px rgba(10,35,66,0.1)'
                : '0 2px 6px rgba(10,35,66,0.02)',
              whiteSpace: 'nowrap',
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
                e.currentTarget.style.borderColor = hasActiveFilters
                  ? brand.royal || '#2563eb'
                  : brand.border;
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
                transform: filterBoxOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                pointerEvents: 'none',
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
                  background: brand.royal || '#2563eb',
                }}
              />
            )}
          </button>

          {/* Popover Card */}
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
              {/* Header (FILTERS & SORTING / Filter Options) */}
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
                    FILTERS & SORTING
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

              {/* 1. SORT BY ORDER */}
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
                  SORT BY ORDER
                </label>
                <CustomSelect
                  value={draftSort}
                  onChange={(val) => setDraftSort(val)}
                  options={[
                    { value: 'newest', label: 'Newest Clients First' },
                    { value: 'oldest', label: 'Oldest Clients First' },
                    { value: 'bookings_desc', label: 'Most Bookings (High → Low)' },
                    { value: 'spend_desc', label: 'Highest Spend (AED)' },
                    { value: 'name_asc', label: 'Name (A → Z)' },
                  ]}
                  menuZIndex={1100}
                />
              </div>

              {/* 2. FILTER BY EMIRATE */}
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
                  FILTER BY EMIRATE
                </label>
                <CustomSelect
                  value={draftEmirate}
                  onChange={(val) => setDraftEmirate(val)}
                  options={[
                    { value: 'all', label: 'All Emirates' },
                    ...parseActiveCities(settings?.active_cities).map((city) => ({
                      value: city,
                      label: city,
                    })),
                  ]}
                  menuZIndex={1100}
                />
              </div>

              {/* 3. FILTER BY CLIENT TYPE */}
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
                  FILTER BY CLIENT TYPE
                </label>
                <CustomSelect
                  value={draftClientType}
                  onChange={(val) => setDraftClientType(val)}
                  options={[
                    { value: 'all', label: 'All Clients' },
                    { value: 'repeat', label: 'Repeat Clients (2+ Bookings)' },
                    { value: 'first_time', label: 'First-Time Clients (1 Booking)' },
                    { value: 'no_bookings', label: 'No Bookings Yet' },
                  ]}
                  menuZIndex={1100}
                />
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
                    setDraftSort('newest');
                    setDraftEmirate('all');
                    setDraftClientType('all');
                    setFilters({
                      sort: 'newest',
                      emirate: 'all',
                      client_type: 'all',
                    });
                    setPage(1);
                    setFilterBoxOpen(false);
                  }}
                  style={{
                    ...outlineBtnToken,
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
                      sort: draftSort,
                      emirate: draftEmirate,
                      client_type: draftClientType,
                    });
                    setPage(1);
                    setFilterBoxOpen(false);
                  }}
                  style={{
                    ...solidBtnToken,
                    flex: 1,
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    padding: '10px 14px',
                    cursor: 'pointer',
                    fontFamily: fonts.heading,
                  }}
                >
                  Apply Filters
                </button>
              </div>
            </div>
          )}
        </div>
        <HoverBtn
          onClick={handleExport}
          base={outlineBtnToken}
          hoverStyle={{
            background: '#f1f5f9',
            borderColor: '#cbd5e1',
            color: brand.navy,
            transform: 'translateY(-1px)',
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
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          Export CSV
        </HoverBtn>
      </div>

      {/* Table */}
      <div style={{ ...card, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div style={{ minWidth: 920 }}>
            {/* Header */}
            <div style={tableHeaderStyle}>
              <ColHead>CLIENT</ColHead>
              <ColHead>CONTACT</ColHead>
              <ColHead>EMAIL</ColHead>
              <ColHead>TOTAL BOOKINGS</ColHead>
              <ColHead>LAST BOOKING</ColHead>
              <ColHead style={{ textAlign: 'right' }}>ACTIONS</ColHead>
            </div>

            {/* Body */}
            {loading ? (
              <div style={{ textAlign: 'center', padding: 60, color: '#94a3b8', fontSize: 14 }}>
                Loading clients...
              </div>
            ) : clients.length === 0 ? (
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
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                </div>
                <div style={{ fontWeight: 700, color: brand.navy, fontSize: 15, marginBottom: 4 }}>
                  No clients found
                </div>
                <div style={{ color: '#64748b', fontSize: 13 }}>
                  Clients will appear here when bookings are placed.
                </div>
              </div>
            ) : (
              clients.map((client, idx) => {
                const initials = client.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2);
                const color = getClientAvatarColor(client);
                const bookingCount = client.bookings_count ?? client.bookings?.length ?? 0;
                const lastBooking = client.last_booking_date
                  ? new Date(client.last_booking_date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '—';
                return (
                  <div
                    key={client.id}
                    style={tableRowStyle}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
                  >
                    {/* Client */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        minWidth: 0,
                      }}
                    >
                      <div style={{ ...avatarToken(color, 38), flexShrink: 0 }}>{initials}</div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 600,
                            color: brand.navy,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={client.name}
                        >
                          {client.name}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>
                          C{String(client.id).padStart(3, '0')}
                        </div>
                      </div>
                    </div>
                    {/* Contact */}
                    <div
                      style={{
                        fontSize: 13,
                        color: '#374151',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <svg
                        width="13"
                        height="13"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="#94a3b8"
                        strokeWidth="2"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                        />
                      </svg>
                      {client.contact_number || '—'}
                    </div>
                    {/* Email */}
                    <div style={{ fontSize: 13, color: '#2563eb', fontWeight: 500 }}>
                      {client.email || '—'}
                    </div>
                    {/* Bookings — single dot always */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {bookingCount > 0 && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: color,
                            opacity: 0.85,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span style={{ fontSize: 13, fontWeight: 700, color: brand.navy }}>
                        {bookingCount}
                      </span>
                    </div>
                    {/* Last Booking */}
                    <div style={{ fontSize: 13, color: '#64748b' }}>{lastBooking}</div>
                    {/* Actions */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: 6,
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* WhatsApp ghost button */}
                      {client.contact_number ? (
                        <a
                          href={`https://wa.me/${client.contact_number.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="WhatsApp Client"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: 'transparent',
                            color: '#16a34a',
                            border: 'none',
                            cursor: 'pointer',
                            textDecoration: 'none',
                            flexShrink: 0,
                            transition: 'background 0.15s',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        >
                          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
                          </svg>
                        </a>
                      ) : (
                        <div style={{ width: 32, height: 32, flexShrink: 0 }} />
                      )}

                      {/* View Details ghost button */}
                      <button
                        type="button"
                        title="View Details"
                        onClick={() => navigate(`/admin/clients/${client.id}`)}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          background: 'transparent',
                          color: '#2563eb',
                          border: 'none',
                          cursor: 'pointer',
                          flexShrink: 0,
                          transition: 'background 0.15s',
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
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>

                      {/* Three-dot overflow menu */}
                      <ActionMenu
                        title="More Actions"
                        ghost
                        items={[
                          {
                            label: 'Edit Client',
                            icon: (
                              <svg
                                width="15"
                                height="15"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                            ),
                            color: '#475569',
                            onClick: () => {
                              setForm({
                                name: client.name || '',
                                contact_number: client.contact_number || '',
                                email: client.email || '',
                                address: client.address || '',
                              });
                              setEditId(client.id);
                              setEditModal(true);
                            },
                          },
                          {
                            label: 'Delete Client',
                            icon: (
                              <svg
                                width="15"
                                height="15"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14H6L5 6" />
                                <path d="M10 11v6M14 11v6M9 6V4h6v2" />
                              </svg>
                            ),
                            danger: true,
                            dividerBefore: true,
                            onClick: () => setDeleteModal(client),
                          },
                        ]}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderTop: `1px solid ${brand.border}`,
            }}
          >
            <span style={{ fontSize: 13, color: '#64748b' }}>
              Showing {meta.from}–{meta.to} of {meta.total} clients
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <PageBtn
                label="‹"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              />
              {pageNums.map((p) => (
                <PageBtn key={p} label={p} active={p === page} onClick={() => setPage(p)} />
              ))}
              {totalPages > 5 && (
                <>
                  <span style={{ padding: '0 4px', color: '#94a3b8' }}>…</span>
                  <PageBtn
                    label={totalPages}
                    active={page === totalPages}
                    onClick={() => setPage(totalPages)}
                  />
                </>
              )}
              <PageBtn
                label="›"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Shared Sub-components ───────────────────────── */

function Modal({ children, onClose, title }) {
  const [closeHover, setCloseHover] = useState(false);
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6,20,41,0.55)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          position: 'relative',
          background: '#fff',
          borderRadius: 20,
          padding: 32,
          width: 440,
          maxWidth: '90vw',
          boxShadow: '0 25px 60px rgba(10,35,66,0.2)',
        }}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            onMouseEnter={() => setCloseHover(true)}
            onMouseLeave={() => setCloseHover(false)}
            style={{
              position: 'absolute',
              top: 20,
              right: 20,
              width: 32,
              height: 32,
              borderRadius: 10,
              border: 'none',
              background: closeHover ? '#f1f5f9' : 'transparent',
              color: closeHover ? '#0f172a' : '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s',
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
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        {title && (
          <h3
            style={{
              margin: '0 0 22px',
              fontSize: 20,
              fontWeight: 800,
              color: brand.navy,
              fontFamily: "'Plus Jakarta Sans', sans-serif",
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

function FormField({ label, required, children }) {
  return (
    <div>
      <label
        style={{
          display: 'block',
          fontSize: 11,
          fontWeight: 700,
          color: '#64748b',
          textTransform: 'uppercase',
          letterSpacing: 0.6,
          marginBottom: 8,
        }}
      >
        {label}
        {required && <span style={{ color: '#dc2626' }}> *</span>}
      </label>
      {children}
    </div>
  );
}

function ColHead({ children, style }) {
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 700,
        color: '#64748b',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

function ActionBtn({ title, onClick, icon, danger }) {
  const [hovered, setHovered] = useState(false);
  const isView = title === 'View';
  const bgHover = danger ? '#fef2f2' : isView ? '#eff6ff' : '#f1f5f9';
  const borderHover = danger ? '#fecaca' : isView ? '#bfdbfe' : '#cbd5e1';
  const textHover = danger ? '#dc2626' : isView ? '#2563eb' : brand.navy;
  return (
    <button
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: 32,
        height: 32,
        borderRadius: 10,
        border: `1.5px solid ${hovered ? borderHover : brand.border}`,
        background: hovered ? bgHover : '#fff',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? textHover : '#64748b',
        transition: 'all 0.15s',
        transform: hovered ? 'translateY(-1px)' : 'none',
        boxShadow: hovered ? '0 4px 10px rgba(0,0,0,0.06)' : 'none',
      }}
    >
      {icon}
    </button>
  );
}

function PageBtn({ label, active, disabled, onClick }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        minWidth: 34,
        height: 34,
        borderRadius: 10,
        fontSize: 13,
        fontWeight: active ? 700 : 500,
        border: active ? 'none' : `1.5px solid ${hovered && !disabled ? '#cbd5e1' : brand.border}`,
        background: active
          ? `linear-gradient(135deg, ${brand.navy} 0%, ${brand.midBlue} 100%)`
          : hovered && !disabled
            ? '#f1f5f9'
            : '#fff',
        color: active ? '#fff' : disabled ? '#cbd5e1' : hovered ? brand.navy : '#374151',
        cursor: disabled ? 'default' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: active ? '0 2px 8px rgba(10,35,66,0.2)' : 'none',
        transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  );
}

const tableHeaderStyle = {
  display: 'grid',
  gridTemplateColumns:
    'minmax(200px, 1.8fr) minmax(140px, 1.3fr) minmax(170px, 1.6fr) 120px 120px 120px',
  padding: '14px 24px',
  borderBottom: `1px solid ${brand.border}`,
  background: brand.softBg,
  alignItems: 'center',
  gap: 16,
};

const tableRowStyle = {
  display: 'grid',
  gridTemplateColumns:
    'minmax(200px, 1.8fr) minmax(140px, 1.3fr) minmax(170px, 1.6fr) 120px 120px 120px',
  padding: '16px 24px',
  borderBottom: '1px solid #f1f5f9',
  alignItems: 'center',
  gap: 16,
  transition: 'background 0.15s',
  background: '#fff',
};

function HoverBtn({ children, onClick, base, hoverStyle }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ ...base, ...(hovered ? hoverStyle : {}), transition: 'all 0.15s' }}
    >
      {children}
    </button>
  );
}
