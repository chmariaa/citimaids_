import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSettings } from '../hooks/useSettings';
import { translate } from '../utils/i18n';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { settings } = useSettings();

  const brandName = settings?.business_name
    ? settings.business_name
        .replace(/ cleaning services/i, '')
        .trim()
        .toUpperCase()
    : 'CITIMAIDS';
  const city = settings?.business_address?.includes('Abu Dhabi')
    ? 'Abu Dhabi'
    : settings?.business_address?.split(',').slice(-2, -1)[0]?.trim() || 'Abu Dhabi';

  const isHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Prevent background scroll when mobile drawer is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const lang = settings?.language || 'en';
  const links = [
    { to: '/', label: translate(lang, 'nav.home', 'Home') },
    { to: '/services', label: translate(lang, 'nav.services', 'Services') },
    { to: '/maintenance', label: translate(lang, 'nav.maintenance', 'Maintenance') },
    { to: '/portfolio', label: translate(lang, 'nav.portfolio', 'Portfolio') },
    { to: '/track-booking', label: translate(lang, 'nav.trackBooking', 'Track Booking') },
    { to: '/about', label: translate(lang, 'nav.about', 'About Us') },
    { to: '/contact', label: translate(lang, 'nav.contact', 'Contact') },
  ];

  const isActive = (to) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-300 ${
        scrolled || !isHome
          ? 'bg-[#0A2342]/95 backdrop-blur-xl border-b border-white/10 shadow-2xl py-3.5'
          : 'bg-gradient-to-b from-black/70 via-black/30 to-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group flex-shrink-0">
          <img
            src="/images/citimaids-badge.png"
            alt="CitiMaids Logo"
            className="w-10 h-10 xl:w-11 xl:h-11 rounded-full object-cover shadow-lg border border-white/20 transition-transform duration-200 group-hover:scale-105 flex-shrink-0"
          />
          <div>
            <span className="block font-black text-white text-lg xl:text-xl tracking-wider leading-none whitespace-nowrap">
              {brandName}
            </span>
            <span className="block text-[10px] xl:text-[11px] font-semibold tracking-wider xl:tracking-widest uppercase text-sky-300 mt-1 whitespace-nowrap">
              Cleaning Services • {city}
            </span>
          </div>
        </Link>

        {/* Desktop Nav Items */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-6">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={`text-[13px] xl:text-sm font-semibold tracking-wide transition-all duration-200 relative py-1 whitespace-nowrap ${
                isActive(l.to) ? 'text-sky-300 font-bold' : 'text-white/80 hover:text-white'
              }`}
            >
              {l.label}
              {isActive(l.to) && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-400 rounded-full shadow-[0_0_8px_#38bdf8]" />
              )}
            </Link>
          ))}
        </nav>

        {/* Desktop CTA */}
        <div className="hidden lg:flex items-center gap-3 xl:gap-4 flex-shrink-0">
          <Link
            to="/admin/login"
            className="flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-white transition-all duration-200 py-1 group"
            title="Staff Portal"
          >
            <svg
              className="w-3.5 h-3.5 text-white/60 group-hover:text-white transition-colors"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <rect
                x="5"
                y="11"
                width="14"
                height="10"
                rx="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M8 11V7a4 4 0 018 0v4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12 15v2" strokeLinecap="round" />
            </svg>
            <span>Staff Portal</span>
          </Link>
          <Link to="/book" className="btn-3d-nav group">
            <span>{translate(lang, 'nav.bookNow', 'Book Now')}</span>
            <svg
              className="w-4 h-4 text-blue-900 group-hover:text-white transition-all duration-200"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M14 5l7 7m0 0l-7 7m7-7H3"
              />
            </svg>
          </Link>
        </div>

        {/* Mobile menu hamburger */}
        <button
          className="lg:hidden p-2.5 rounded-xl text-white hover:bg-white/10 transition-colors"
          onClick={() => setOpen(!open)}
          aria-label="Toggle navigation menu"
          aria-expanded={open}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {open ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <>
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[-1] lg:hidden animate-in fade-in duration-200"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="lg:hidden bg-[#0A2342] border-t border-white/10 px-6 py-6 flex flex-col gap-3 shadow-2xl animate-in fade-in slide-in-from-top-4 duration-200">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={`px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                  isActive(l.to)
                    ? 'bg-blue-600/30 text-sky-300 border border-blue-500/30'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                {l.label}
              </Link>
            ))}
            <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
              <Link to="/book" className="btn-3d-primary w-full text-center py-3">
                <span>{translate(lang, 'nav.bookNow', 'Book Now')}</span>
              </Link>
              <Link
                to="/admin/login"
                className="w-full py-2 text-center text-xs font-medium text-white/60 hover:text-white flex items-center justify-center gap-1.5 transition-colors hover:bg-white/5 rounded-xl group"
              >
                <svg
                  className="w-3.5 h-3.5 text-white/60 group-hover:text-white transition-colors"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <rect
                    x="5"
                    y="11"
                    width="14"
                    height="10"
                    rx="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path d="M8 11V7a4 4 0 018 0v4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M12 15v2" strokeLinecap="round" />
                </svg>
                <span>Staff Portal</span>
              </Link>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
