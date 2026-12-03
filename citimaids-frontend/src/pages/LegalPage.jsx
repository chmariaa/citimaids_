import { Link } from 'react-router-dom';
import { useSettings } from '../hooks/useSettings';
import { formatWhatsAppPhone } from '../utils/whatsapp';

const LEGAL_DOCUMENTS = {
  terms: {
    badge: 'Legal & Service Agreement',
    title: 'Terms of Service',
    subtitle:
      'Service terms, scheduling guidelines, and customer commitments for bookings requested through CitiMaids.',
    updatedLabel: 'Draft Policy · Pending Final Business Owner Sign-Off',
    alternateLink: { to: '/privacy', label: 'Read Privacy Policy' },
    sections: [
      {
        heading: '1. Scope of Services & Booking Estimates',
        body: 'CitiMaids provides residential cleaning, commercial facility cleaning, specialized deep cleaning, and outdoor maintenance services across Abu Dhabi and surrounding UAE areas. Online booking totals displayed during checkout are initial estimates calculated from selected service rates and property inputs; final pricing may be adjusted upon on-site inspection or scope confirmation with our dispatch team.',
      },
      {
        heading: '2. Scheduling, Confirmation & WhatsApp Dispatch',
        body: 'Submitting an online booking creates a pending service request and reference code. Bookings are finalized once our dispatch coordinator confirms crew availability via WhatsApp, phone, or email. Please ensure accurate contact information, gate codes, or community access permits are provided ahead of your scheduled arrival window.',
      },
      {
        heading: '3. Cancellations, Rescheduling & Service Guarantee',
        body: 'Customers may request rescheduling or cancellation by contacting our dispatch line prior to crew departure. Consistent with our service guarantee, if any covered area does not meet agreed hygiene standards, report the issue within 24 hours of completion so a supervisor can arrange a re-clean at no additional fee.',
      },
      {
        heading: '4. Payment & Invoicing',
        body: 'Unless an alternative arrangement is confirmed in writing, service fees are settled via Cash on Completion or direct invoice recorded in the CitiMaids billing ledger. Digital card gateway integrations are subject to official activation prior to online card settlement.',
      },
    ],
  },
  privacy: {
    badge: 'Data Protection & Customer Trust',
    title: 'Privacy Policy',
    subtitle:
      'How CitiMaids collects, stores, and protects the contact and property details submitted on this platform.',
    updatedLabel: 'Draft Policy · Pending Final Business Owner Sign-Off',
    alternateLink: { to: '/terms', label: 'Read Terms of Service' },
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'When you request a quote, submit a booking, send an inquiry, or post a service review, we collect only the information needed to coordinate service delivery: your name, UAE phone number, email address, service address, property details, and special access notes.',
      },
      {
        heading: '2. How Your Information Is Used',
        body: 'Customer records are used strictly to schedule cleaning crews, confirm appointments via WhatsApp or email, issue booking invoices and payment receipts, respond to inquiries, and display approved service feedback on the public website.',
      },
      {
        heading: '3. Data Sharing & Public Visibility',
        body: 'CitiMaids does not sell or rent customer personal information to third-party marketers. Booking details are handled by authorized administrative personnel and assigned dispatch staff. Public reviews display only the reviewer name, rating, and feedback text once approved.',
      },
      {
        heading: '4. Retention, Updates & Deletion Requests',
        body: 'Customer and booking records are retained for operational history, billing reconciliation, and repeat-service convenience. You may contact CitiMaids anytime to verify, correct, or request removal of your stored contact details.',
      },
    ],
  },
};

export default function LegalPage({ documentType = 'terms' }) {
  const { settings } = useSettings();
  const doc = LEGAL_DOCUMENTS[documentType] || LEGAL_DOCUMENTS.terms;

  const businessName = settings?.business_name || 'CitiMaids Cleaning Services';
  const phone = settings?.contact_number || '+971 52 634 9461';
  const email = settings?.business_email || 'info@citi-maids.com';
  const address =
    settings?.business_address || 'Al jazeera Tower, Room 45, Hamdan St, Abu Dhabi, UAE';
  const waPhone = formatWhatsAppPhone(phone);

  return (
    <div>
      {/* Header */}
      <div
        className="pt-36 pb-20 text-white text-center relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg,#0A2342 0%,#1E3A8A 100%)' }}
      >
        <div className="relative z-10 max-w-2xl mx-auto px-6">
          <span className="inline-block px-4 py-1.5 rounded-full bg-white/15 text-xs font-semibold uppercase tracking-widest mb-4 backdrop-blur-sm">
            {doc.badge}
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold mb-3 tracking-tight">{doc.title}</h1>
          <p className="text-blue-100 text-sm sm:text-base leading-relaxed">{doc.subtitle}</p>
        </div>
      </div>

      {/* Main Content */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-4xl mx-auto px-6 space-y-6">
          {/* Review Notice & Navigation Switcher */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" />
              <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                {doc.updatedLabel}
              </span>
            </div>
            <Link
              to={doc.alternateLink.to}
              className="text-xs font-bold text-[#1E3A8A] hover:text-blue-600 transition-colors"
            >
              {doc.alternateLink.label} →
            </Link>
          </div>

          {/* Policy Clauses */}
          <div className="bg-white rounded-3xl p-7 sm:p-10 border border-slate-100 shadow-sm space-y-8">
            {doc.sections.map((section) => (
              <article key={section.heading} className="space-y-2.5">
                <h2 className="text-lg sm:text-xl font-bold text-[#0A2342]">{section.heading}</h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {section.body}
                </p>
              </article>
            ))}
          </div>

          {/* Business Contact Card */}
          <div
            className="rounded-3xl p-7 sm:p-8 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6"
            style={{ background: 'linear-gradient(135deg,#0A2342 0%,#1E3A8A 100%)' }}
          >
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Questions or Data Requests
              </div>
              <div className="text-lg font-extrabold">{businessName}</div>
              <div className="text-xs sm:text-sm text-blue-100">{address}</div>
              <div className="text-xs sm:text-sm text-sky-200">
                {email} · {phone}
              </div>
            </div>
            <div className="flex flex-wrap gap-3 flex-shrink-0">
              <a
                href={`https://wa.me/${waPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-colors"
              >
                Message on WhatsApp
              </a>
              <Link
                to="/contact"
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
