import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import AdminToast from '../../components/AdminToast';
import { useSettings } from '../../hooks/useSettings';
import { formatSystemDate } from '../../utils/formatters';
import { parseActiveCities } from '../../utils/bookingForm';
import {
  PORTFOLIO_CAPTION_SUGGESTIONS,
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_CLIENT_TYPE_PRESETS,
  PORTFOLIO_DESCRIPTION_PRESETS,
  PORTFOLIO_HIGHLIGHT_PRESETS,
  PORTFOLIO_LOCATION_PRESETS,
  PORTFOLIO_PROJECT_TEMPLATES,
  PORTFOLIO_SUMMARY_PRESETS,
  PORTFOLIO_TITLE_PRESETS,
  formatMediaCountSummary,
  getPortfolioCategoryLabel,
  getProjectCoverUrl,
  getProjectMediaItems,
  isVideoMediaItem,
  isVideoMediaUrl,
  resolveMediaUrl,
} from '../../utils/portfolio';
import {
  brand,
  fonts,
  pageTitle,
  pageSubtitle,
  card,
  solidBtn as solidBtnToken,
  outlineBtn as outlineBtnToken,
  inputStyle as inputStyleToken,
  selectStyle as selectStyleToken,
  tabBtn,
  searchBar as searchBarToken,
  searchInput as searchInputToken,
} from './adminStyles';

const CATEGORY_COLORS = {
  residential: { color: '#065f46', bg: '#ecfdf5', border: '#a7f3d0' },
  commercial: { color: '#1e40af', bg: '#eff6ff', border: '#bfdbfe' },
  specialized: { color: '#5b21b6', bg: '#f5f3ff', border: '#ddd6fe' },
  maintenance: { color: '#92400e', bg: '#fffbeb', border: '#fde68a' },
};

const EMPTY_FORM = {
  title: '',
  category: 'residential',
  location: 'Abu Dhabi',
  client_type: '',
  completed_on: '',
  summary: '',
  description: '',
  highlights: [],
  is_featured: false,
  images: [],
};

function extractApiError(err, fallback) {
  if (err?.response?.status === 413) {
    return 'Uploaded file exceeds the server maximum upload size limit (restart php artisan serve for 64 MB limit).';
  }
  const errors = err?.response?.data?.errors;
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors).flat()[0];
    if (first) return String(first);
  }
  return err?.response?.data?.message || fallback;
}

function PresetPicker({ ariaLabel, placeholder = 'Suggestions', options, maxWidth = 140, onPick }) {
  return (
    <select
      aria-label={ariaLabel}
      value=""
      onChange={(e) => {
        if (e.target.value) {
          onPick(e.target.value);
        }
      }}
      style={{
        fontSize: 11,
        fontWeight: 600,
        color: '#475569',
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: 6,
        padding: '2px 7px',
        cursor: 'pointer',
        maxWidth,
        textOverflow: 'ellipsis',
      }}
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => {
        const value = typeof opt === 'string' ? opt : opt.value;
        const label = typeof opt === 'string' ? opt : opt.label;
        return (
          <option key={`${value}-${label}`} value={value}>
            {label}
          </option>
        );
      })}
    </select>
  );
}

export default function Portfolio() {
  const { settings } = useSettings();
  const activeCities = useMemo(
    () => parseActiveCities(settings?.active_cities),
    [settings?.active_cities]
  );
  const locationPresets = useMemo(() => {
    const combined = [...activeCities, ...PORTFOLIO_LOCATION_PRESETS];
    return Array.from(new Set(combined.map((item) => item.trim()).filter(Boolean)));
  }, [activeCities]);

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [highlightDraft, setHighlightDraft] = useState('');
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [previewProject, setPreviewProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    let active = true;
    api
      .get('/admin/portfolio')
      .then(({ data }) => {
        if (active) setProjects(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) showToast('Failed to load portfolio projects.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshProjects = async () => {
    try {
      const { data } = await api.get('/admin/portfolio');
      setProjects(Array.isArray(data) ? data : []);
    } catch {
      showToast('Failed to refresh portfolio list.', 'error');
    }
  };

  const counts = useMemo(() => {
    const published = projects.filter((p) => p.status === 'published').length;
    const drafts = projects.filter((p) => p.status !== 'published').length;
    const photos = projects.reduce((sum, p) => sum + getProjectMediaItems(p).length, 0);
    return {
      all: projects.length,
      published,
      draft: drafts,
      photos,
    };
  }, [projects]);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [p.title, p.location, p.client_type, p.summary, p.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, statusFilter, categoryFilter, search]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      location: activeCities[0] || 'Abu Dhabi',
    });
    setImageUrlDraft('');
    setHighlightDraft('');
    setFormError('');
    setUploadError('');
    setEditorOpen(true);
  };

  const openEditModal = (project) => {
    setEditingId(project.id);
    setForm({
      title: project.title || '',
      category: project.category || 'residential',
      location: project.location || activeCities[0] || 'Abu Dhabi',
      client_type: project.client_type || '',
      completed_on: project.completed_on ? String(project.completed_on).slice(0, 10) : '',
      summary: project.summary || '',
      description: project.description || '',
      highlights: Array.isArray(project.highlights) ? [...project.highlights] : [],
      is_featured: Boolean(project.is_featured),
      images: Array.isArray(project.images)
        ? project.images.map((img, idx) => ({
            image_url: img.image_url,
            image_path: img.image_path || null,
            caption: img.caption || '',
            is_cover: Boolean(img.is_cover),
            sort_order: img.sort_order ?? idx + 1,
          }))
        : [],
    });
    setImageUrlDraft('');
    setHighlightDraft('');
    setFormError('');
    setUploadError('');
    setEditorOpen(true);
  };

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const oversizedVideo = files.find((f) => {
      const isMp4 = f.type === 'video/mp4' || f.name.toLowerCase().endsWith('.mp4');
      return isMp4 && f.size > 50 * 1024 * 1024;
    });
    if (oversizedVideo) {
      const msg = `"${oversizedVideo.name}" exceeds the 50 MB MP4 upload limit.`;
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    setUploadingGallery(true);
    setFormError('');
    setUploadError('');
    try {
      const fd = new FormData();
      files.forEach((file) => fd.append('images[]', file));
      const { data } = await api.post('/admin/portfolio/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploaded = Array.isArray(data?.files) ? data.files : [];
      if (uploaded.length === 0) {
        const msg = 'No valid image or video files were uploaded.';
        setUploadError(msg);
        setFormError(msg);
        return;
      }

      setForm((prev) => {
        const hasCover = prev.images.some((img) => img.is_cover);
        const appended = uploaded.map((u, idx) => ({
          image_url: u.image_url,
          image_path: u.image_path,
          media_type: u.media_type || (isVideoMediaUrl(u.image_url) ? 'video' : 'image'),
          caption: '',
          is_cover: !hasCover && idx === 0,
          sort_order: prev.images.length + idx + 1,
        }));
        return { ...prev, images: [...prev.images, ...appended] };
      });
      showToast(`${uploaded.length} media file${uploaded.length > 1 ? 's' : ''} uploaded.`);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to upload media files.');
      setUploadError(msg);
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlDraft.trim();
    if (!trimmed) return;
    setForm((prev) => {
      const hasCover = prev.images.some((img) => img.is_cover);
      return {
        ...prev,
        images: [
          ...prev.images,
          {
            image_url: trimmed,
            image_path: null,
            caption: '',
            is_cover: !hasCover,
            sort_order: prev.images.length + 1,
          },
        ],
      };
    });
    setImageUrlDraft('');
    setFormError('');
  };

  const handleSetCover = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({ ...img, is_cover: i === idx })),
    }));
  };

  const handleMoveImage = (idx, dir) => {
    setForm((prev) => {
      const next = [...prev.images];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        images: next.map((img, i) => ({ ...img, sort_order: i + 1 })),
      };
    });
  };

  const handleRemoveImage = (idx) => {
    setForm((prev) => {
      const remaining = prev.images.filter((_, i) => i !== idx);
      if (remaining.length > 0 && !remaining.some((img) => img.is_cover)) {
        remaining[0] = { ...remaining[0], is_cover: true };
      }
      return { ...prev, images: remaining };
    });
  };

  const handleAddHighlight = () => {
    const val = highlightDraft.trim();
    if (!val) return;
    if (!form.highlights.includes(val)) {
      setForm((prev) => ({ ...prev, highlights: [...prev.highlights, val] }));
    }
    setHighlightDraft('');
  };

  const handleSaveProject = async (targetStatus) => {
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Project title is required.');
      return;
    }

    if (targetStatus === 'published') {
      if (!form.description.trim()) {
        setFormError('Write a project description before publishing to the live portfolio.');
        return;
      }
      if (form.images.length === 0) {
        setFormError('Add at least one photo or MP4 video before publishing this project.');
        return;
      }
    }

    setSaving(true);
    const payload = {
      title: form.title.trim(),
      category: form.category,
      location: form.location.trim() || null,
      client_type: form.client_type.trim() || null,
      completed_on: form.completed_on || null,
      summary: form.summary.trim() || null,
      description: form.description,
      highlights: form.highlights,
      is_featured: Boolean(form.is_featured),
      status: targetStatus,
      images: form.images.map((img, i) => ({
        image_url: img.image_url,
        image_path: img.image_path || null,
        caption: img.caption?.trim() || null,
        is_cover: Boolean(img.is_cover),
        sort_order: i + 1,
      })),
    };

    try {
      if (editingId) {
        await api.put(`/admin/portfolio/${editingId}`, payload);
      } else {
        await api.post('/admin/portfolio', payload);
      }
      await refreshProjects();
      setEditorOpen(false);
      showToast(
        targetStatus === 'published'
          ? 'Project published to the public portfolio!'
          : 'Project draft saved.'
      );
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to save portfolio project.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (project) => {
    const nextStatus = project.status === 'published' ? 'draft' : 'published';
    setActionLoadingId(project.id);
    try {
      const { data } = await api.patch(`/admin/portfolio/${project.id}/status`, {
        status: nextStatus,
      });
      setProjects((prev) => prev.map((p) => (p.id === project.id ? data : p)));
      showToast(
        nextStatus === 'published' ? `"${project.title}" is now live!` : 'Moved back to Drafts.'
      );
    } catch (err) {
      showToast(extractApiError(err, 'Unable to update project status.'), 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoadingId(deleteTarget.id);
    try {
      await api.delete(`/admin/portfolio/${deleteTarget.id}`);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      showToast(`Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to delete project.'), 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div style={{ fontFamily: fonts.body, width: '100%' }}>
      <AdminToast toast={toast} />

      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={pageTitle}>Project Portfolio Studio</h1>
          <p style={pageSubtitle}>
            Upload cleaning photos, draft project stories, preview before/after showcases, and
            publish to your public portfolio.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Link
            to="/portfolio"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              ...outlineBtnToken,
              textDecoration: 'none',
            }}
          >
            View Live Portfolio ↗
          </Link>
          <button type="button" onClick={openCreateModal} style={solidBtnToken}>
            + New Project
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 14,
          marginBottom: 24,
        }}
      >
        {[
          { label: 'Total Projects', value: counts.all, accent: brand.navy },
          { label: 'Published Live', value: counts.published, accent: '#047857' },
          { label: 'Saved Drafts', value: counts.draft, accent: '#b45309' },
          { label: 'Showcase Media', value: counts.photos, accent: brand.royal },
        ].map((stat) => (
          <div key={stat.label} style={{ ...card, padding: '16px 20px' }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 0.7,
                color: '#64748b',
                marginBottom: 6,
              }}
            >
              {stat.label}
            </div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 800,
                color: stat.accent,
                fontFamily: fonts.heading,
              }}
            >
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div
        style={{
          ...card,
          padding: '16px 20px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { key: 'all', label: `All (${counts.all})` },
            { key: 'published', label: `Published (${counts.published})` },
            { key: 'draft', label: `Drafts (${counts.draft})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              style={tabBtn(statusFilter === t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{ ...selectStyleToken, width: 'auto', minWidth: 190 }}
        >
          {PORTFOLIO_CATEGORIES.map((cat) => (
            <option key={cat.key} value={cat.key}>
              {cat.label}
            </option>
          ))}
        </select>

        <div style={{ ...searchBarToken, marginLeft: 'auto', minWidth: 220, flex: '1 1 220px' }}>
          <svg
            width="15"
            height="15"
            fill="none"
            viewBox="0 0 24 24"
            stroke="#94a3b8"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
          </svg>
          <input
            style={searchInputToken}
            placeholder="Search projects, locations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Portfolio Cards List */}
      {loading ? (
        <div style={{ ...card, padding: 48, textAlign: 'center', color: '#64748b' }}>
          Loading portfolio projects...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ ...card, padding: 48, textAlign: 'center' }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: brand.navy, marginBottom: 6 }}>
            No portfolio projects found
          </div>
          <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 18px' }}>
            Create a project draft, upload cleaning photos, write your project story, and publish it
            to your public showcase.
          </p>
          <button type="button" onClick={openCreateModal} style={solidBtnToken}>
            + Create First Project
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
            gap: 20,
          }}
        >
          {filtered.map((project) => {
            const coverUrl = getProjectCoverUrl(project);
            const isPublished = project.status === 'published';
            const catStyle = CATEGORY_COLORS[project.category] || CATEGORY_COLORS.residential;
            const mediaItems = getProjectMediaItems(project);
            const photoCount = mediaItems.length;

            return (
              <div
                key={project.id}
                style={{
                  ...card,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  {/* Cover Preview */}
                  <div
                    style={{
                      position: 'relative',
                      height: 200,
                      background: '#e2e8f0',
                      overflow: 'hidden',
                    }}
                  >
                    {coverUrl ? (
                      isVideoMediaUrl(coverUrl) ? (
                        <video
                          src={coverUrl}
                          muted
                          playsInline
                          preload="metadata"
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            background: '#0f172a',
                          }}
                        />
                      ) : (
                        <img
                          src={coverUrl}
                          alt={project.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      )
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#64748b',
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        No Cover Media Yet
                      </div>
                    )}

                    {/* Top badges */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        right: 12,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          background: isPublished ? '#d1fae5' : '#fef3c7',
                          color: isPublished ? '#065f46' : '#92400e',
                          border: `1px solid ${isPublished ? '#6ee7b7' : '#fcd34d'}`,
                        }}
                      >
                        {isPublished ? 'Published' : 'Draft'}
                      </span>

                      <div style={{ display: 'flex', gap: 6 }}>
                        {project.is_featured && (
                          <span
                            style={{
                              padding: '4px 9px',
                              borderRadius: 999,
                              fontSize: 10.5,
                              fontWeight: 700,
                              background: 'rgba(10, 35, 66, 0.88)',
                              color: '#fde68a',
                            }}
                          >
                            ★ Featured
                          </span>
                        )}
                        <span
                          style={{
                            padding: '4px 9px',
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 700,
                            background: 'rgba(15, 23, 42, 0.72)',
                            color: '#fff',
                          }}
                        >
                          {photoCount > 0 ? formatMediaCountSummary(project) : '0 items'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Body */}
                  <div style={{ padding: '18px 20px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginBottom: 10,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 999,
                          color: catStyle.color,
                          background: catStyle.bg,
                          border: `1px solid ${catStyle.border}`,
                        }}
                      >
                        {getPortfolioCategoryLabel(project.category)}
                      </span>
                      {project.location && (
                        <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
                          • {project.location}
                        </span>
                      )}
                    </div>

                    <h3
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: brand.navy,
                        margin: '0 0 8px',
                        fontFamily: fonts.heading,
                      }}
                    >
                      {project.title}
                    </h3>

                    <p
                      style={{
                        fontSize: 13,
                        color: '#475569',
                        lineHeight: 1.55,
                        margin: '0 0 12px',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {project.summary ||
                        project.description ||
                        'No draft description written yet.'}
                    </p>

                    {project.completed_on && (
                      <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                        Completed {formatSystemDate(project.completed_on, settings)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div
                  style={{
                    padding: '12px 20px',
                    borderTop: `1px solid ${brand.border}`,
                    background: '#f8fafc',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    disabled={actionLoadingId === project.id}
                    onClick={() => handleToggleStatus(project)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: `1px solid ${isPublished ? '#cbd5e1' : '#86efac'}`,
                      background: isPublished ? '#fff' : '#d1fae5',
                      color: isPublished ? '#475569' : '#047857',
                    }}
                  >
                    {isPublished ? 'Revert to Draft' : 'Publish Live'}
                  </button>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setPreviewProject(project)}
                      style={{
                        ...outlineBtnToken,
                        padding: '6px 11px',
                        fontSize: 12,
                      }}
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(project)}
                      style={{
                        ...outlineBtnToken,
                        padding: '6px 11px',
                        fontSize: 12,
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      style={{
                        ...outlineBtnToken,
                        padding: '6px 11px',
                        fontSize: 12,
                        color: '#dc2626',
                        borderColor: '#fecaca',
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Create / Edit Modal ── */}
      {editorOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 1000,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit Portfolio Project' : 'New Portfolio Project'}
            style={{
              background: '#fff',
              borderRadius: 20,
              width: '100%',
              maxWidth: 780,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '18px 24px',
                borderBottom: `1px solid ${brand.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                position: 'sticky',
                top: 0,
                background: '#fff',
                zIndex: 10,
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
                  {editingId ? 'Edit Portfolio Project' : 'Create Portfolio Project'}
                </h2>
                <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>
                  Upload photos or MP4 clips, draft your project story, and publish when ready.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditorOpen(false)}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: 8,
                  width: 32,
                  height: 32,
                  cursor: 'pointer',
                  fontSize: 16,
                  color: '#475569',
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
              {formError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {formError}
                </div>
              )}

              {/* Optional Starter Template */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: '#f8fafc',
                  border: `1px solid ${brand.border}`,
                }}
              >
                <div style={{ fontSize: 12, color: '#475569' }}>
                  <strong style={{ color: brand.navy }}>Starter Template:</strong> Pre-fill common
                  project details or write your own below.
                </div>
                <select
                  aria-label="Apply starter project template"
                  value=""
                  onChange={(e) => {
                    const tpl = PORTFOLIO_PROJECT_TEMPLATES.find(
                      (item) => item.id === e.target.value
                    );
                    if (!tpl) return;
                    setForm((prev) => ({
                      ...prev,
                      title: tpl.title,
                      category: tpl.category,
                      location: tpl.location,
                      client_type: tpl.client_type,
                      summary: tpl.summary,
                      description: tpl.description,
                      highlights: [...tpl.highlights],
                    }));
                  }}
                  style={{ ...selectStyleToken, width: 'auto', minWidth: 215, padding: '6px 10px' }}
                >
                  <option value="">Choose a template (optional)...</option>
                  {PORTFOLIO_PROJECT_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Project Basics Group */}
              <div
                style={{
                  border: `1px solid ${brand.border}`,
                  borderRadius: 14,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: brand.navy }}>
                  Project Details
                </div>

                {/* Title & Category */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <label
                        htmlFor="portfolio-title"
                        style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}
                      >
                        Project Title *
                      </label>
                      <PresetPicker
                        ariaLabel="Title preset"
                        placeholder="Suggestions"
                        options={PORTFOLIO_TITLE_PRESETS}
                        onPick={(val) => setForm((prev) => ({ ...prev, title: val }))}
                      />
                    </div>
                    <input
                      id="portfolio-title"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g. Saadiyat Island Villa Restoration"
                      style={inputStyleToken}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <label
                      htmlFor="portfolio-category"
                      style={{
                        display: 'block',
                        fontSize: 12,
                        fontWeight: 700,
                        color: brand.navy,
                        marginBottom: 6,
                      }}
                    >
                      Category
                    </label>
                    <select
                      id="portfolio-category"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      style={selectStyleToken}
                    >
                      {PORTFOLIO_CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Location, Client Type, Completion Date */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <label
                        htmlFor="portfolio-location"
                        style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}
                      >
                        Location / Emirate
                      </label>
                      <PresetPicker
                        ariaLabel="Location preset"
                        placeholder="Presets"
                        maxWidth={85}
                        options={locationPresets}
                        onPick={(val) => setForm((prev) => ({ ...prev, location: val }))}
                      />
                    </div>
                    <input
                      id="portfolio-location"
                      list="portfolio-city-suggestions"
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      placeholder="e.g. Yas Island, Abu Dhabi"
                      style={inputStyleToken}
                    />
                    <datalist id="portfolio-city-suggestions">
                      {locationPresets.map((city) => (
                        <option key={city} value={city} />
                      ))}
                    </datalist>
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <label
                        htmlFor="portfolio-client-type"
                        style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}
                      >
                        Property / Client Type
                      </label>
                      <PresetPicker
                        ariaLabel="Property type preset"
                        placeholder="Presets"
                        maxWidth={85}
                        options={PORTFOLIO_CLIENT_TYPE_PRESETS}
                        onPick={(val) => setForm((prev) => ({ ...prev, client_type: val }))}
                      />
                    </div>
                    <input
                      id="portfolio-client-type"
                      value={form.client_type}
                      onChange={(e) => setForm({ ...form, client_type: e.target.value })}
                      placeholder="e.g. 5-Bedroom Villa"
                      style={inputStyleToken}
                    />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <label
                      htmlFor="portfolio-completed-on"
                      style={{
                        display: 'block',
                        fontSize: 12,
                        fontWeight: 700,
                        color: brand.navy,
                        marginBottom: 6,
                      }}
                    >
                      Completion Date
                    </label>
                    <input
                      id="portfolio-completed-on"
                      type="date"
                      value={form.completed_on}
                      onChange={(e) => setForm({ ...form, completed_on: e.target.value })}
                      style={inputStyleToken}
                    />
                  </div>
                </div>

                {/* Summary + Featured */}
                <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 14 }}>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <label
                        htmlFor="portfolio-summary"
                        style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}
                      >
                        Short Card Summary
                      </label>
                      <PresetPicker
                        ariaLabel="Summary preset"
                        placeholder="Suggestions"
                        options={PORTFOLIO_SUMMARY_PRESETS}
                        onPick={(val) => setForm((prev) => ({ ...prev, summary: val }))}
                      />
                    </div>
                    <input
                      id="portfolio-summary"
                      maxLength={320}
                      value={form.summary}
                      onChange={(e) => setForm({ ...form, summary: e.target.value })}
                      placeholder="One-line highlight shown on portfolio cards"
                      style={inputStyleToken}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 8 }}>
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        fontSize: 13,
                        fontWeight: 600,
                        color: brand.navy,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={form.is_featured}
                        onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                      />
                      Featured Spotlight
                    </label>
                  </div>
                </div>
              </div>

              {/* Story & Highlights Group */}
              <div
                style={{
                  border: `1px solid ${brand.border}`,
                  borderRadius: 14,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                {/* Draft / Publish Description */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                      marginBottom: 6,
                    }}
                  >
                    <label
                      htmlFor="portfolio-description"
                      style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}
                    >
                      Project Description (Draft & Public Showcase Story)
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <PresetPicker
                        ariaLabel="Description template preset"
                        placeholder="Draft templates"
                        maxWidth={155}
                        options={PORTFOLIO_DESCRIPTION_PRESETS.map((item) => ({
                          label: item.label,
                          value: item.text,
                        }))}
                        onPick={(val) => setForm((prev) => ({ ...prev, description: val }))}
                      />
                      <span style={{ fontSize: 11, color: '#94a3b8' }}>
                        {form.description.trim().length} characters
                      </span>
                    </div>
                  </div>
                  <textarea
                    id="portfolio-description"
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Describe the cleaning scope, challenges solved, specialized equipment/products used, and final results..."
                    style={{ ...inputStyleToken, resize: 'vertical', fontFamily: 'inherit' }}
                  />
                </div>

                {/* Highlights / Tags */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <label
                      htmlFor="portfolio-highlight-input"
                      style={{ fontSize: 12, fontWeight: 700, color: brand.navy }}
                    >
                      Scope Highlights / Tags
                    </label>
                    <PresetPicker
                      ariaLabel="Highlight tag preset"
                      placeholder="+ Preset tags"
                      maxWidth={145}
                      options={PORTFOLIO_HIGHLIGHT_PRESETS}
                      onPick={(val) =>
                        setForm((prev) =>
                          prev.highlights.includes(val)
                            ? prev
                            : { ...prev, highlights: [...prev.highlights, val] }
                        )
                      }
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <input
                      id="portfolio-highlight-input"
                      value={highlightDraft}
                      onChange={(e) => setHighlightDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddHighlight();
                        }
                      }}
                      placeholder="Type a highlight or pick one above..."
                      style={{ ...inputStyleToken, flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={handleAddHighlight}
                      style={{ ...outlineBtnToken, whiteSpace: 'nowrap' }}
                    >
                      + Add Tag
                    </button>
                  </div>
                  {form.highlights.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {form.highlights.map((tag) => (
                        <span
                          key={tag}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: '#eff6ff',
                            color: '#1e40af',
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          {tag}
                          <button
                            type="button"
                            aria-label={`Remove ${tag}`}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                highlights: prev.highlights.filter((h) => h !== tag),
                              }))
                            }
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#1e40af',
                              cursor: 'pointer',
                              fontWeight: 700,
                              padding: 0,
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Project Gallery Upload & Management */}
              <div
                style={{
                  border: `1px solid ${brand.border}`,
                  borderRadius: 14,
                  padding: 16,
                  background: '#f8fafc',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: brand.navy }}>
                      Project Gallery Media ({form.images.length})
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      Upload photos (JPG, PNG, WebP up to 5 MB) or MP4 videos (up to 50 MB), or
                      paste URLs.
                    </div>
                  </div>
                  <label
                    htmlFor="portfolio-image-upload"
                    style={{
                      ...solidBtnToken,
                      cursor: uploadingGallery ? 'not-allowed' : 'pointer',
                      opacity: uploadingGallery ? 0.7 : 1,
                    }}
                  >
                    {uploadingGallery ? 'Uploading...' : '+ Upload Media'}
                    <input
                      id="portfolio-image-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,.mp4"
                      multiple
                      disabled={uploadingGallery}
                      onChange={handleGalleryUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                {uploadError && (
                  <div
                    role="alert"
                    style={{
                      padding: '8px 12px',
                      marginBottom: 12,
                      borderRadius: 8,
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {uploadError}
                  </div>
                )}

                {/* Add Media by URL */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                  <input
                    aria-label="Add media URL"
                    value={imageUrlDraft}
                    onChange={(e) => setImageUrlDraft(e.target.value)}
                    placeholder="Or paste an image or MP4 URL (e.g. https://... or /images/...)"
                    style={{ ...inputStyleToken, flex: 1, background: '#fff' }}
                  />
                  <button type="button" onClick={handleAddImageUrl} style={outlineBtnToken}>
                    Add URL
                  </button>
                </div>

                {form.images.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {form.images.map((img, idx) => (
                      <div
                        key={`${img.image_url}-${idx}`}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '76px 1fr auto',
                          gap: 12,
                          alignItems: 'center',
                          background: '#fff',
                          border: `1px solid ${img.is_cover ? '#93c5fd' : '#e2e8f0'}`,
                          borderRadius: 10,
                          padding: 10,
                        }}
                      >
                        {isVideoMediaItem(img) ? (
                          <div style={{ position: 'relative', width: 76, height: 58 }}>
                            <video
                              src={resolveMediaUrl(img.image_url)}
                              muted
                              playsInline
                              preload="metadata"
                              style={{
                                width: 76,
                                height: 58,
                                objectFit: 'cover',
                                borderRadius: 8,
                                background: '#0f172a',
                              }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                bottom: 4,
                                left: 4,
                                padding: '1px 5px',
                                borderRadius: 4,
                                fontSize: 9,
                                fontWeight: 800,
                                background: 'rgba(15, 23, 42, 0.85)',
                                color: '#fff',
                              }}
                            >
                              MP4
                            </span>
                          </div>
                        ) : (
                          <img
                            src={resolveMediaUrl(img.image_url)}
                            alt={img.caption || `Project photo ${idx + 1}`}
                            style={{
                              width: 76,
                              height: 58,
                              objectFit: 'cover',
                              borderRadius: 8,
                              background: '#e2e8f0',
                            }}
                          />
                        )}
                        <div>
                          <input
                            aria-label={`Caption for photo ${idx + 1}`}
                            list="portfolio-caption-suggestions"
                            value={img.caption || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setForm((prev) => ({
                                ...prev,
                                images: prev.images.map((item, i) =>
                                  i === idx ? { ...item, caption: val } : item
                                ),
                              }));
                            }}
                            placeholder="Write photo caption (optional)..."
                            style={{ ...inputStyleToken, fontSize: 12.5, padding: '7px 10px' }}
                          />
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleSetCover(idx)}
                            style={{
                              padding: '5px 9px',
                              borderRadius: 7,
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                              border: `1px solid ${img.is_cover ? '#2563eb' : '#cbd5e1'}`,
                              background: img.is_cover ? '#dbeafe' : '#fff',
                              color: img.is_cover ? '#1d4ed8' : '#475569',
                            }}
                          >
                            {img.is_cover ? 'Cover ★' : 'Set Cover'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Move photo ${idx + 1} up`}
                            disabled={idx === 0}
                            onClick={() => handleMoveImage(idx, -1)}
                            style={{ ...outlineBtnToken, padding: '4px 8px', fontSize: 11 }}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move photo ${idx + 1} down`}
                            disabled={idx === form.images.length - 1}
                            onClick={() => handleMoveImage(idx, 1)}
                            style={{ ...outlineBtnToken, padding: '4px 8px', fontSize: 11 }}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove photo ${idx + 1}`}
                            onClick={() => handleRemoveImage(idx)}
                            style={{
                              ...outlineBtnToken,
                              padding: '4px 8px',
                              fontSize: 11,
                              color: '#dc2626',
                              borderColor: '#fecaca',
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                    <datalist id="portfolio-caption-suggestions">
                      {PORTFOLIO_CAPTION_SUGGESTIONS.map((cap) => (
                        <option key={cap} value={cap} />
                      ))}
                    </datalist>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '16px 24px',
                borderTop: `1px solid ${brand.border}`,
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <button type="button" onClick={() => setEditorOpen(false)} style={outlineBtnToken}>
                Cancel
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProject('draft')}
                  style={outlineBtnToken}
                >
                  {saving ? 'Saving...' : 'Save as Draft'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProject('published')}
                  style={solidBtnToken}
                >
                  {saving ? 'Publishing...' : 'Save & Publish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Draft/Project Preview Modal ── */}
      {previewProject && (
        <div
          onClick={() => setPreviewProject(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff',
              borderRadius: 20,
              maxWidth: 760,
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 24,
              boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: previewProject.status === 'published' ? '#d1fae5' : '#fef3c7',
                    color: previewProject.status === 'published' ? '#065f46' : '#92400e',
                  }}
                >
                  {previewProject.status === 'published' ? 'Published View' : 'Draft Preview'}
                </span>
                <h3
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    color: brand.navy,
                    margin: '8px 0 0',
                    fontFamily: fonts.heading,
                  }}
                >
                  {previewProject.title}
                </h3>
              </div>
              <button type="button" onClick={() => setPreviewProject(null)} style={outlineBtnToken}>
                Close
              </button>
            </div>

            {(() => {
              const previewImages = previewProject.images?.length
                ? previewProject.images
                : getProjectMediaItems(previewProject);
              if (previewImages.length === 0) return null;
              return (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                    gap: 10,
                    marginBottom: 18,
                  }}
                >
                  {previewImages.map((img) => (
                    <figure key={img.id || img.image_url} style={{ margin: 0 }}>
                      {isVideoMediaItem(img) ? (
                        <video
                          src={resolveMediaUrl(img.image_url)}
                          controls
                          playsInline
                          preload="metadata"
                          style={{
                            width: '100%',
                            height: 140,
                            objectFit: 'cover',
                            borderRadius: 10,
                            background: '#0f172a',
                          }}
                        />
                      ) : (
                        <img
                          src={resolveMediaUrl(img.image_url)}
                          alt={img.caption || previewProject.title}
                          style={{
                            width: '100%',
                            height: 140,
                            objectFit: 'cover',
                            borderRadius: 10,
                          }}
                        />
                      )}
                      {img.caption && (
                        <figcaption style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                          {img.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              );
            })()}

            <p style={{ fontSize: 14, color: '#334155', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
              {previewProject.description || 'No description drafted yet.'}
            </p>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deleteTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 1000,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            style={{
              background: '#fff',
              borderRadius: 16,
              padding: 24,
              maxWidth: 420,
              width: '100%',
            }}
          >
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: brand.navy }}>
              Delete Portfolio Project?
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
              Are you sure you want to permanently remove <strong>{deleteTarget.title}</strong> and
              its uploaded showcase photos?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" onClick={() => setDeleteTarget(null)} style={outlineBtnToken}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={actionLoadingId === deleteTarget.id}
                style={{
                  ...solidBtnToken,
                  background: '#dc2626',
                }}
              >
                {actionLoadingId === deleteTarget.id ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
