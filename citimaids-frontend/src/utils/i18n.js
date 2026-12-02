const TRANSLATIONS = {
  en: {
    'nav.home': 'Home',
    'nav.services': 'Services',
    'nav.maintenance': 'Maintenance',
    'nav.trackBooking': 'Track Booking',
    'nav.about': 'About Us',
    'nav.contact': 'Contact',
    'nav.bookNow': 'Book Now',
    'maintenance.badge': 'Scheduled Maintenance',
    'maintenance.title': 'We’ll Be Back Shortly',
    'maintenance.subtitle':
      'Our public booking portal is temporarily offline while we perform system maintenance and updates.',
    'maintenance.contactPrompt': 'Need immediate assistance or to schedule by phone?',
    'maintenance.adminLink': 'Admin Portal Login',
    'maintenance.dashboardLink': 'Return to Admin Dashboard',
    'booking.heroTag': 'ONLINE RESERVATION',
    'booking.heroTitle': 'Book Your Cleaning Service',
    'booking.heroSubtitle':
      'Select your preferred service, schedule, and property details in under 2 minutes.',
    'booking.continue': 'Continue',
    'booking.back': 'Back',
    'booking.confirm': 'Confirm Booking',
    'booking.closedRegistrationsNotice':
      'New client registrations are temporarily paused. Returning clients can book using their registered phone number or email.',
  },
  ar: {
    'nav.home': 'الرئيسية',
    'nav.services': 'الخدمات',
    'nav.maintenance': 'الصيانة',
    'nav.trackBooking': 'تتبع الحجز',
    'nav.about': 'من نحن',
    'nav.contact': 'اتصل بنا',
    'nav.bookNow': 'احجز الآن',
    'maintenance.badge': 'صيانة مجدولة',
    'maintenance.title': 'سنعود للعمل قريباً',
    'maintenance.subtitle':
      'بوابة الحجز العام متوقفة مؤقتاً أثناء إجراء الصيانة والتحديثات على النظام.',
    'maintenance.contactPrompt': 'هل تحتاج إلى مساعدة فورية أو الحجز عبر الهاتف؟',
    'maintenance.adminLink': 'تسجيل دخول المشرف',
    'maintenance.dashboardLink': 'العودة إلى لوحة التحكم',
    'booking.heroTag': 'حجز عبر الإنترنت',
    'booking.heroTitle': 'احجز خدمة التنظيف الخاصة بك',
    'booking.heroSubtitle': 'اختر الخدمة والموعد وتفاصيل العقار في أقل من دقيقتين.',
    'booking.continue': 'متابعة',
    'booking.back': 'رجوع',
    'booking.confirm': 'تأكيد الحجز',
    'booking.closedRegistrationsNotice':
      'تم إيقاف تسجيل العملاء الجدد مؤقتاً. يمكن للعملاء الحاليين الحجز باستخدام رقم الهاتف أو البريد المسجل.',
  },
  fil: {
    'nav.home': 'Home',
    'nav.services': 'Mga Serbisyo',
    'nav.maintenance': 'Pagpapanatili',
    'nav.trackBooking': 'Sundan ang Booking',
    'nav.about': 'Tungkol sa Amin',
    'nav.contact': 'Makipag-ugnayan',
    'nav.bookNow': 'Mag-book Ngayon',
    'maintenance.badge': 'Naka-iskedyul na Maintenance',
    'maintenance.title': 'Babalik Kami Agad',
    'maintenance.subtitle':
      'Pansamantalang naka-offline ang public booking site habang nagsasagawa ng system updates.',
    'maintenance.contactPrompt': 'Kailangan ng agarang tulong o booking sa telepono?',
    'maintenance.adminLink': 'Login sa Admin Portal',
    'maintenance.dashboardLink': 'Bumalik sa Admin Dashboard',
    'booking.heroTag': 'ONLINE NA PAGPAPARESERBA',
    'booking.heroTitle': 'Mag-book ng Serbisyo sa Paglilinis',
    'booking.heroSubtitle':
      'Piliin ang iyong serbisyo, iskedyul, at detalye ng tirahan sa loob ng wala pang 2 minuto.',
    'booking.continue': 'Magpatuloy',
    'booking.back': 'Bumalik',
    'booking.confirm': 'Kumpirmahin ang Booking',
    'booking.closedRegistrationsNotice':
      'Pansamantalang naka-pause ang pagpaparehistro ng bagong kliyente. Maaaring mag-book ang mga dating kliyente gamit ang nakarehistrong numero o email.',
  },
};

export function normalizeLanguage(language) {
  return TRANSLATIONS[language] ? language : 'en';
}

export function isRtlLanguage(language) {
  return normalizeLanguage(language) === 'ar';
}

export function translate(language, key, fallback = '') {
  const dict = TRANSLATIONS[normalizeLanguage(language)];
  return dict[key] ?? TRANSLATIONS.en[key] ?? fallback;
}
