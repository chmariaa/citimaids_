import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Reveal from '../components/Reveal';
import { usePortfolio } from '../hooks/usePortfolio';
import { useSettings } from '../hooks/useSettings';
import { formatSystemDate } from '../utils/formatters';
import { translate } from '../utils/i18n';
import {
  PORTFOLIO_CATEGORIES,
  formatMediaCountSummary,
  getPortfolioCategoryLabel,
  getProjectCoverUrl,
  getProjectMediaItems,
  isVideoMediaItem,
  isVideoMediaUrl,
  resolveMediaUrl,
} from '../utils/portfolio';

export default function PortfolioPage() {
  const { projects, loading, error, refetch } = usePortfolio();
  const { settings } = useSettings();
  const language = settings?.language || 'en';

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const locations = useMemo(() => {
    const unique = new Set(projects.map((p) => p.location?.trim()).filter(Boolean));
    return Array.from(unique).sort();
  }, [projects]);

  const totalPhotos = useMemo(
    () => projects.reduce((sum, p) => sum + getProjectMediaItems(p).length, 0),
    [projects]
  );

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && p.location?.trim() !== locationFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          p.title,
          p.location,
          p.client_type,
          p.summary,
          p.description,
          ...(Array.isArray(p.highlights) ? p.highlights : []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, categoryFilter, locationFilter, search]);

  const openProjectModal = (project) => {
    setSelectedProject(project);
    setActivePhotoIndex(0);
  };

  const activeImages = useMemo(() => {
    if (!selectedProject) return [];
    return selectedProject.images?.length
      ? selectedProject.images
      : getProjectMediaItems(selectedProject);
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedProject) return undefined;
    const totalImages = activeImages.length;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedProject(null);
      } else if (e.key === 'ArrowRight' && totalImages > 1) {
        setActivePhotoIndex((i) => (i + 1) % totalImages);
      } else if (e.key === 'ArrowLeft' && totalImages > 1) {
        setActivePhotoIndex((i) => (i - 1 + totalImages) % totalImages);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject, activeImages.length]);

  const activeImage = activeImages[activePhotoIndex] || activeImages[0] || null;

  return (
    <div>
      {/* Hero Banner */}
      <div
        className="pt-36 pb-20 text-white text-center relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #061429 0%, #0A2342 50%, #1E3A8A 100%)' }}
      >
        <div className="relative z-10 max-w-3xl mx-auto px-6">
          <span className="inline-block px-4 py-1.5 rounded-full bg-white/10 text-sky-300 text-xs font-bold uppercase tracking-widest mb-4 backdrop-blur-md">
            {translate(language, 'portfolio.badge', 'Project Showcase')}
          </span>
          <h1 className="text-4xl sm:text-6xl font-black mb-4 tracking-tight">
            {translate(language, 'portfolio.title', 'Our Cleaning Portfolio')}
          </h1>
          <p className="text-sky-100 text-base sm:text-lg leading-relaxed max-w-2xl mx-auto mb-10">
            {translate(
              language,
              'portfolio.subtitle',
              'Explore real residential villas, commercial spaces, and specialized restorations delivered by CitiMaids across the UAE.'
            )}
          </p>

          {/* Compact Showcase Stats */}
          {!loading && !error && projects.length > 0 && (
            <div className="inline-grid grid-cols-3 gap-4 sm:gap-8 bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl px-6 py-4">
              <div>
                <div className="text-2xl sm:text-3xl font-black text-white">{projects.length}</div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200">
                  {projects.length === 1 ? 'Project' : 'Projects'}
                </div>
              </div>
              <div className="border-x border-white/15 px-4 sm:px-8">
                <div className="text-2xl sm:text-3xl font-black text-white">{totalPhotos}</div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200">
                  {totalPhotos === 1 ? 'Media Item' : 'Media Items'}
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {Math.max(locations.length, 1)}
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200">
                  {Math.max(locations.length, 1) === 1 ? 'Service Area' : 'Service Areas'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <section className="py-16 sm:py-20 bg-slate-50 min-h-[55vh]">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden animate-pulse h-96"
                />
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-slate-200/80 max-w-lg mx-auto px-6">
              <h2 className="text-xl font-black text-slate-900 mb-2">
                Unable to load portfolio projects
              </h2>
              <p className="text-sm text-slate-500 mb-6">
                There was an issue reaching our project gallery. Please try again.
              </p>
              <button
                type="button"
                onClick={refetch}
                className="px-6 py-3 rounded-xl bg-[#0A2342] text-white text-sm font-bold hover:bg-[#1E3A8A] transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : projects.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-slate-200/80 max-w-xl mx-auto px-6">
              <h2 className="text-2xl font-black text-slate-900 mb-3">
                Portfolio Projects Coming Soon
              </h2>
              <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                Our team is curating recent before-and-after cleaning transformations. Explore our
                services or book your session in under 2 minutes.
              </p>
              <div className="flex justify-center gap-3 flex-wrap">
                <Link
                  to="/services"
                  className="px-6 py-3 rounded-xl border border-slate-300 text-slate-800 text-sm font-bold hover:bg-slate-50"
                >
                  Explore Services
                </Link>
                <Link
                  to="/book"
                  className="px-6 py-3 rounded-xl bg-[#0A2342] text-white text-sm font-bold hover:bg-[#1E3A8A]"
                >
                  Book a Cleaning
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Filter Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-12">
                <div className="flex flex-wrap gap-2.5">
                  {PORTFOLIO_CATEGORIES.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setCategoryFilter(cat.key)}
                      className={`px-4 sm:px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all duration-200 cursor-pointer ${
                        categoryFilter === cat.key
                          ? 'bg-[#0A2342] text-white shadow-lg scale-[1.02]'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-3 flex-wrap">
                  {locations.length > 1 && (
                    <select
                      aria-label="Filter projects by location"
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                      className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="all">All Locations</option>
                      {locations.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    aria-label="Search portfolio projects"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search projects..."
                    className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm text-slate-800 min-w-[220px] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              {/* Filtered Grid */}
              {filtered.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
                  No published projects match your selected filter. Try selecting All Projects.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {filtered.map((project, idx) => {
                    const coverUrl = getProjectCoverUrl(project);
                    const allMediaItems = getProjectMediaItems(project);
                    const photoCount = allMediaItems.length;

                    return (
                      <Reveal key={project.id} delay={idx * 50}>
                        <article className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:-translate-y-1.5 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between h-full group">
                          <div>
                            <div
                              onClick={() => openProjectModal(project)}
                              className="relative h-60 bg-slate-200 overflow-hidden cursor-pointer"
                            >
                              {coverUrl ? (
                                isVideoMediaUrl(coverUrl) ? (
                                  <video
                                    src={coverUrl}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 bg-slate-900"
                                  />
                                ) : (
                                  <img
                                    src={coverUrl}
                                    alt={project.title}
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    loading="lazy"
                                  />
                                )
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm font-semibold">
                                  CitiMaids Project
                                </div>
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />

                              <div className="absolute top-4 left-4 right-4 flex justify-between items-start gap-2">
                                <span
                                  className="px-3.5 py-1.5 rounded-xl text-[11px] font-extrabold text-white backdrop-blur-md shadow-md"
                                  style={{ background: 'rgba(10, 35, 66, 0.85)' }}
                                >
                                  {getPortfolioCategoryLabel(project.category)}
                                </span>
                                <div className="flex gap-1.5 flex-wrap justify-end">
                                  {allMediaItems.some((item) => isVideoMediaItem(item)) && (
                                    <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-950/80 text-white backdrop-blur-sm">
                                      ▶ Video
                                    </span>
                                  )}
                                  {project.is_featured && (
                                    <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-blue-600/90 text-white backdrop-blur-sm shadow-sm">
                                      Featured
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="absolute bottom-3.5 left-4 right-4 flex justify-between items-center gap-2 text-white text-xs font-semibold">
                                <span className="px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-sm">
                                  {project.location || 'UAE'}
                                </span>
                                <span className="px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-sm">
                                  {photoCount > 0 ? formatMediaCountSummary(project) : 'Showcase'}
                                </span>
                              </div>
                            </div>

                            <div className="p-6 sm:p-7">
                              <h3 className="text-xl font-extrabold text-[#0A2342] mb-2 leading-snug">
                                {project.title}
                              </h3>
                              <p className="text-sm text-slate-600 leading-relaxed mb-4 line-clamp-3">
                                {project.summary || project.description}
                              </p>
                              {Array.isArray(project.highlights) &&
                                project.highlights.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {project.highlights.slice(0, 3).map((tag) => (
                                      <span
                                        key={tag}
                                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                            </div>
                          </div>

                          <div className="px-6 sm:px-7 py-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50/70">
                            <span className="text-xs text-slate-500 font-medium">
                              {project.completed_on
                                ? formatSystemDate(project.completed_on, settings)
                                : project.client_type || 'Completed Project'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openProjectModal(project)}
                              className="inline-flex items-center gap-1.5 text-xs font-extrabold px-4 py-2 rounded-xl text-white transition-all duration-150 hover:scale-105 shadow-md cursor-pointer"
                              style={{
                                background: 'linear-gradient(135deg, #0A2342 0%, #1E3A8A 100%)',
                              }}
                            >
                              Inspect Project →
                            </button>
                          </div>
                        </article>
                      </Reveal>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Consultation Banner */}
      <section className="py-20 bg-white text-center border-t border-slate-200">
        <div className="max-w-xl mx-auto px-6">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3">
            Want Results Like These for Your Space?
          </h2>
          <p className="text-slate-600 text-sm mb-8 leading-relaxed">
            Whether preparing a villa for move-in, restoring natural marble, or scheduling ongoing
            commercial care, our uniformed specialists handle every detail.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link
              to="/book"
              className="px-8 py-3.5 rounded-2xl font-extrabold text-sm text-white hover:scale-105 transition-all shadow-xl"
              style={{ background: 'linear-gradient(135deg, #0A2342 0%, #1E3A8A 100%)' }}
            >
              Book an Appointment
            </Link>
            <Link
              to="/services"
              className="px-8 py-3.5 rounded-2xl font-extrabold text-sm text-slate-800 border-2 border-slate-300 hover:bg-slate-50 transition-colors"
            >
              Explore Our Services
            </Link>
          </div>
        </div>
      </section>

      {/* Lightbox & Project Detail Modal */}
      {selectedProject && (
        <div
          onClick={() => setSelectedProject(null)}
          className="fixed inset-0 z-[200] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedProject.title}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800">
                    {getPortfolioCategoryLabel(selectedProject.category)}
                  </span>
                  {selectedProject.location && (
                    <span className="text-xs font-semibold text-slate-500">
                      • {selectedProject.location}
                    </span>
                  )}
                  {selectedProject.client_type && (
                    <span className="text-xs font-semibold text-slate-500">
                      • {selectedProject.client_type}
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-[#0A2342]">
                  {selectedProject.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close project details"
                onClick={() => setSelectedProject(null)}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold cursor-pointer flex-shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6">
              {activeImage ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[16/10]">
                    {isVideoMediaItem(activeImage) ? (
                      <video
                        key={activeImage.id || activeImage.image_url}
                        src={resolveMediaUrl(activeImage.image_url)}
                        aria-label={activeImage.caption || selectedProject.title}
                        controls
                        autoPlay
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(activeImage.image_url)}
                        alt={activeImage.caption || selectedProject.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {activeImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Previous media"
                          onClick={() =>
                            setActivePhotoIndex(
                              (i) => (i - 1 + activeImages.length) % activeImages.length
                            )
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white font-bold cursor-pointer"
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          aria-label="Next media"
                          onClick={() => setActivePhotoIndex((i) => (i + 1) % activeImages.length)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white font-bold cursor-pointer"
                        >
                          ›
                        </button>
                      </>
                    )}
                    <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-black/60 text-white text-xs font-semibold pointer-events-none">
                      {activePhotoIndex + 1} / {activeImages.length}
                    </div>
                  </div>
                  {activeImage.caption && (
                    <p className="text-xs sm:text-sm text-slate-600 italic">
                      {activeImage.caption}
                    </p>
                  )}
                  {activeImages.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {activeImages.map((img, i) => (
                        <button
                          key={img.id || `${img.image_url}-${i}`}
                          type="button"
                          onClick={() => setActivePhotoIndex(i)}
                          className={`rounded-xl overflow-hidden border-2 flex-shrink-0 cursor-pointer ${
                            i === activePhotoIndex ? 'border-blue-600' : 'border-transparent'
                          }`}
                        >
                          {isVideoMediaItem(img) ? (
                            <div className="relative w-20 h-14 bg-slate-900">
                              <video
                                src={resolveMediaUrl(img.image_url)}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-bold">
                                ▶ MP4
                              </span>
                            </div>
                          ) : (
                            <img
                              src={resolveMediaUrl(img.image_url)}
                              alt={img.caption || `Thumbnail ${i + 1}`}
                              className="w-20 h-14 object-cover"
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Project Story & Highlights */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                <div className="md:col-span-2 space-y-3">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                    Project Scope & Results
                  </h3>
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                    {selectedProject.description}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-4">
                  {selectedProject.completed_on && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Completed On
                      </div>
                      <div className="text-sm font-bold text-[#0A2342]">
                        {formatSystemDate(selectedProject.completed_on, settings)}
                      </div>
                    </div>
                  )}
                  {Array.isArray(selectedProject.highlights) &&
                    selectedProject.highlights.length > 0 && (
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                          Work Highlights
                        </div>
                        <ul className="space-y-1.5">
                          {selectedProject.highlights.map((tag) => (
                            <li key={tag} className="text-xs font-semibold text-slate-700">
                              ✓ {tag}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  <Link
                    to="/book"
                    onClick={() => setSelectedProject(null)}
                    className="block w-full text-center px-4 py-3 rounded-xl bg-[#0A2342] text-white text-xs font-extrabold hover:bg-[#1E3A8A] transition-colors"
                  >
                    Book Similar Cleaning →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
