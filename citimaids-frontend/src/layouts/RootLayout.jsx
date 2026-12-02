import { Link, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import FloatingWhatsApp from '../components/FloatingWhatsApp';
import { useSettings } from '../hooks/useSettings';
import { useAuth } from '../context/AuthContext';
import { isSettingEnabled } from '../utils/formatters';
import { formatWhatsAppPhone } from '../utils/whatsapp';
import { isRtlLanguage, normalizeLanguage, translate } from '../utils/i18n';

export default function RootLayout() {
  const { pathname } = useLocation();
  const { settings } = useSettings();
  const { isAuthenticated } = useAuth();
  const language = normalizeLanguage(settings?.language);
  const rtl = isRtlLanguage(language);
  const maintenanceEnabled = isSettingEnabled(settings?.maintenance_mode, false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  if (maintenanceEnabled) {
    const waNumber = formatWhatsAppPhone(settings?.contact_number);
    return (
      <div
        dir={rtl ? 'rtl' : 'ltr'}
        className="min-h-screen flex items-center justify-center px-6 py-16 text-white"
        style={{
          background: 'linear-gradient(135deg, #061429 0%, #0A2342 55%, #1E3A8A 100%)',
        }}
      >
        <div className="max-w-lg w-full bg-white text-slate-900 rounded-3xl p-8 sm:p-10 shadow-2xl border border-slate-100 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold uppercase tracking-wider mb-5">
            {translate(language, 'maintenance.badge')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2342] mb-3">
            {translate(language, 'maintenance.title')}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {translate(language, 'maintenance.subtitle')}
          </p>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-sm text-slate-700 mb-6 space-y-1.5">
            <div className="font-semibold text-[#0A2342]">
              {translate(language, 'maintenance.contactPrompt')}
            </div>
            {settings?.contact_number && (
              <div>
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 font-bold hover:underline"
                >
                  {settings.contact_number}
                </a>
              </div>
            )}
            {settings?.business_email && (
              <div className="text-xs text-slate-500">{settings.business_email}</div>
            )}
          </div>

          <Link
            to={isAuthenticated ? '/admin/settings/preferences' : '/admin/login'}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0A2342] text-white text-xs font-bold hover:opacity-90 transition-opacity"
          >
            {isAuthenticated
              ? translate(language, 'maintenance.dashboardLink')
              : translate(language, 'maintenance.adminLink')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col bg-white selection:bg-blue-100 selection:text-blue-900"
    >
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
