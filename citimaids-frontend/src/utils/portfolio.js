import api from '../api/axios';

export const PORTFOLIO_CATEGORIES = [
  { key: 'all', label: 'All Projects' },
  { key: 'residential', label: 'Residential' },
  { key: 'commercial', label: 'Commercial' },
  { key: 'specialized', label: 'Specialized & Deep Care' },
  { key: 'maintenance', label: 'Maintenance' },
];

export const PORTFOLIO_LOCATION_PRESETS = [
  'Abu Dhabi',
  'Saadiyat Island, Abu Dhabi',
  'Yas Island, Abu Dhabi',
  'Al Reem Island, Abu Dhabi',
  'Al Bateen, Abu Dhabi',
  'Khalifa City, Abu Dhabi',
  'Al Raha Beach, Abu Dhabi',
  'Dubai',
  'Palm Jumeirah, Dubai',
  'Downtown Dubai',
  'Sharjah',
];

export const PORTFOLIO_TITLE_PRESETS = [
  'Saadiyat Island Villa Marble & Living Suite Restoration',
  'Yas Island Residence Deep Clean & Sanitization',
  'Al Reem Island Penthouse Glass & Balcony Detailing',
  'Corporate Office After-Hours Deep Cleaning',
  'Post-Renovation Full Villa Handover Clean',
  'Villa Pool Deck & Outdoor Garden Refresh',
];

export const PORTFOLIO_CLIENT_TYPE_PRESETS = [
  '5-Bedroom Villa',
  '4-Bedroom Waterfront Villa',
  '3-Bedroom Townhouse',
  '2-Bedroom Apartment',
  'Luxury Penthouse Suite',
  'Corporate Office Suite',
  'Medical Clinic / Showroom',
  'Commercial Tower Lobby',
];

export const PORTFOLIO_SUMMARY_PRESETS = [
  'Full-villa deep clean with marble buffing and kitchen degreasing.',
  'Move-in ready sanitization across all bedrooms, baths, and cabinetry.',
  'Streak-free interior and exterior glass detailing for panoramic facades.',
  'After-hours commercial floor care and high-touch workstation disinfecting.',
  'Fine dust extraction and paint-splatter detailing prior to client handover.',
  'Weekly garden turf grooming paired with pool balancing and stone deck wash.',
];

export const PORTFOLIO_DESCRIPTION_PRESETS = [
  {
    label: 'Villa Deep Clean & Marble Restoration',
    text: 'Completed an intensive top-to-bottom residential deep clean using HEPA-filtered vacuums, steam sanitization across bathrooms and kitchen wet areas, and multi-pass marble polishing throughout the main reception halls.',
  },
  {
    label: 'Move-In / Move-Out Full Sanitization',
    text: 'Prepared the residence for immediate occupancy with inside-cabinet degreasing, grout descaling, wardrobe shelving wipe-downs, AC vent dusting, and eco-certified floor disinfection across every suite.',
  },
  {
    label: 'Commercial Office & Clinic Disinfection',
    text: 'Executed an after-hours commercial sanitization schedule covering glass partitions, boardrooms, staff pantries, reception stonework, and high-touch surfaces using municipal-approved hospital-grade disinfectants.',
  },
  {
    label: 'Post-Construction Handover Detailing',
    text: 'Removed residual construction dust, adhesive marks, and paint specks from window tracks, light fixtures, joinery, and tiled terraces so the newly renovated property was spotless for key handover.',
  },
  {
    label: 'Outdoor Maintenance & Pool Refresh',
    text: 'Delivered precision lawn edging, hedge shaping, high-pressure paver washing, and full swimming pool vacuuming, skimmer basket clearing, and water chemistry balancing.',
  },
];

export const PORTFOLIO_HIGHLIGHT_PRESETS = [
  'Steam Sanitization',
  'Italian Marble Polishing',
  'HEPA Dust Extraction',
  'Kitchen Hood & Oven Degreasing',
  'Streak-Free Window Detailing',
  'Bathroom Limescale Removal',
  'Eco-Safe Disinfectants',
  'Upholstery & Mattress Deep Care',
  'Post-Renovation Handover Clean',
  'Pool Brushing & Chemical Balance',
];

export const PORTFOLIO_CAPTION_SUGGESTIONS = [
  'Polished marble main living hall',
  'Sanitized kitchen island and cabinetry',
  'Descaled spa bathroom fixtures and glass',
  'Streak-free balcony and panoramic glazing',
  'Completed property walkthrough video',
];

export const PORTFOLIO_PROJECT_TEMPLATES = [
  {
    id: 'villa-deep-clean',
    label: 'Luxury Villa Deep Clean',
    title: 'Saadiyat Island Villa Marble & Living Suite Restoration',
    category: 'residential',
    location: 'Saadiyat Island, Abu Dhabi',
    client_type: '5-Bedroom Villa',
    summary: 'Full-villa deep clean with marble buffing and kitchen degreasing.',
    description:
      'Completed an intensive top-to-bottom residential deep clean using HEPA-filtered vacuums, steam sanitization across bathrooms and kitchen wet areas, and multi-pass marble polishing throughout the main reception halls.',
    highlights: [
      'Italian Marble Polishing',
      'Steam Sanitization',
      'Kitchen Hood & Oven Degreasing',
    ],
  },
  {
    id: 'move-in-sanitization',
    label: 'Move-In Ready Villa / Apartment',
    title: 'Al Reem Island Residence Move-In Sanitization',
    category: 'residential',
    location: 'Al Reem Island, Abu Dhabi',
    client_type: 'Luxury Penthouse Suite',
    summary: 'Move-in ready sanitization across all bedrooms, baths, and cabinetry.',
    description:
      'Prepared the residence for immediate occupancy with inside-cabinet degreasing, grout descaling, wardrobe shelving wipe-downs, AC vent dusting, and eco-certified floor disinfection across every suite.',
    highlights: [
      'Eco-Safe Disinfectants',
      'Bathroom Limescale Removal',
      'Streak-Free Window Detailing',
    ],
  },
  {
    id: 'commercial-office',
    label: 'Corporate Office / Clinic Disinfection',
    title: 'Al Maryah Tower Executive Office & Clinic Care',
    category: 'commercial',
    location: 'Abu Dhabi',
    client_type: 'Corporate Office Suite',
    summary: 'After-hours commercial floor care and high-touch workstation disinfecting.',
    description:
      'Executed an after-hours commercial sanitization schedule covering glass partitions, boardrooms, staff pantries, reception stonework, and high-touch surfaces using municipal-approved hospital-grade disinfectants.',
    highlights: ['Eco-Safe Disinfectants', 'Streak-Free Window Detailing', 'HEPA Dust Extraction'],
  },
  {
    id: 'post-renovation',
    label: 'Post-Renovation Handover Clean',
    title: 'Yas Island Post-Construction Full Handover Detailing',
    category: 'specialized',
    location: 'Yas Island, Abu Dhabi',
    client_type: '4-Bedroom Waterfront Villa',
    summary: 'Fine dust extraction and paint-splatter detailing prior to client handover.',
    description:
      'Removed residual construction dust, adhesive marks, and paint specks from window tracks, light fixtures, joinery, and tiled terraces so the newly renovated property was spotless for key handover.',
    highlights: [
      'Post-Renovation Handover Clean',
      'HEPA Dust Extraction',
      'Streak-Free Window Detailing',
    ],
  },
  {
    id: 'garden-pool',
    label: 'Outdoor Landscaping & Pool Care',
    title: 'Khalifa City Villa Garden & Swimming Pool Care',
    category: 'maintenance',
    location: 'Khalifa City, Abu Dhabi',
    client_type: '5-Bedroom Villa',
    summary: 'Weekly garden turf grooming paired with pool balancing and stone deck wash.',
    description:
      'Delivered precision lawn edging, hedge shaping, high-pressure paver washing, and full swimming pool vacuuming, skimmer basket clearing, and water chemistry balancing.',
    highlights: ['Pool Brushing & Chemical Balance', 'Steam Sanitization'],
  },
];

export function getPortfolioCategoryLabel(category) {
  return PORTFOLIO_CATEGORIES.find((c) => c.key === category)?.label || 'Residential';
}

export function getApiOrigin() {
  const baseURL = String(api?.defaults?.baseURL || 'http://localhost:8000/api').trim();
  return baseURL.replace(/\/api\/?$/, '');
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/')) {
    return `${getApiOrigin()}${trimmed}`;
  }
  return trimmed;
}

export function isVideoMediaUrl(url) {
  if (!url) return false;
  const clean = String(url).trim().split('#')[0].split('?')[0].toLowerCase();
  return clean.endsWith('.mp4');
}

export function isVideoMediaItem(item) {
  if (!item) return false;
  if (item.media_type === 'video') return true;
  return isVideoMediaUrl(item.image_url || item.image_path);
}

export function getProjectMediaItems(project) {
  if (!project) return [];
  const items = Array.isArray(project.images) ? [...project.images] : [];
  const seenUrls = new Set(items.map((item) => item?.image_url).filter(Boolean));

  for (const extraUrl of [project.before_image_url, project.after_image_url]) {
    const trimmed = typeof extraUrl === 'string' ? extraUrl.trim() : '';
    if (trimmed && !seenUrls.has(trimmed)) {
      seenUrls.add(trimmed);
      items.push({ image_url: trimmed, media_type: isVideoMediaUrl(trimmed) ? 'video' : 'image' });
    }
  }

  return items;
}

export function formatMediaCountSummary(itemsOrProject = []) {
  const list = Array.isArray(itemsOrProject)
    ? itemsOrProject
    : getProjectMediaItems(itemsOrProject);
  let videos = 0;
  let photos = 0;
  for (const item of list) {
    if (isVideoMediaItem(item)) {
      videos += 1;
    } else {
      photos += 1;
    }
  }
  const parts = [];
  if (photos > 0) parts.push(`${photos} photo${photos === 1 ? '' : 's'}`);
  if (videos > 0) parts.push(`${videos} video${videos === 1 ? '' : 's'}`);
  return parts.length > 0 ? parts.join(' • ') : 'Showcase';
}

export function getProjectCoverUrl(project) {
  if (!project) return '';
  const raw =
    project.cover_image_url ||
    project.images?.find((img) => img.is_cover)?.image_url ||
    project.images?.[0]?.image_url ||
    project.after_image_url ||
    project.before_image_url ||
    '';
  return resolveMediaUrl(raw);
}
