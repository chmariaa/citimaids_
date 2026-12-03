import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import { clearSettingsCache } from '../hooks/useSettings';
import Portfolio from './admin/Portfolio';
import PortfolioPage from './PortfolioPage';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = MockIntersectionObserver;
  }
});

describe('Admin Portfolio Studio & Public Portfolio Showcase', () => {
  let dbProjects;
  let nextProjectId;

  beforeEach(() => {
    vi.clearAllMocks();
    clearSettingsCache();
    nextProjectId = 10;

    dbProjects = [
      {
        id: 1,
        title: 'Saadiyat Island Villa Deep Restoration',
        slug: 'saadiyat-island-villa-deep-restoration',
        category: 'residential',
        location: 'Saadiyat Island, Abu Dhabi',
        client_type: '5-Bedroom Villa',
        completed_on: '2026-11-18',
        summary: 'Post-renovation marble buffing and whole-villa sanitization.',
        description:
          'Completed full six-hour marble crystalline polishing and HEPA fabric extraction across five living suites.',
        highlights: ['Marble floor polishing', 'HEPA sanitization'],
        before_image_url: '/images/transformations/living-before.jpg',
        after_image_url: '/images/transformations/living-after.jpg',
        cover_image_url: '/images/transformations/living-after.jpg',
        status: 'published',
        is_featured: true,
        display_order: 1,
        images: [
          {
            id: 101,
            image_url: '/images/transformations/living-after.jpg',
            caption: 'Restored marble reception suite',
            is_cover: true,
            sort_order: 1,
          },
          {
            id: 102,
            image_url: '/images/transformations/kitchen-after.jpg',
            caption: 'Degreased chef kitchen island',
            is_cover: false,
            sort_order: 2,
          },
        ],
      },
      {
        id: 2,
        title: 'Al Maryah Tower Executive Clinic',
        slug: 'al-maryah-tower-executive-clinic',
        category: 'commercial',
        location: 'Al Maryah Island, Abu Dhabi',
        client_type: 'Medical Suite',
        completed_on: '2026-11-22',
        summary: 'After-hours hospital-grade glass and floor disinfection.',
        description:
          'Delivered hospital-grade surface sterilization and streak-free reception facade polishing after clinic hours.',
        highlights: ['Hospital-grade disinfection', 'Zero-streak glazing'],
        before_image_url: null,
        after_image_url: null,
        cover_image_url: '/images/services/office.jpg',
        status: 'published',
        is_featured: false,
        display_order: 2,
        images: [
          {
            id: 103,
            image_url: '/images/services/office.jpg',
            caption: 'Sanitized reception lobby',
            is_cover: true,
            sort_order: 1,
          },
        ],
      },
    ];

    api.get.mockImplementation(async (url) => {
      if (url === '/settings') {
        return {
          data: {
            language: 'en',
            business_name: 'CitiMaids Cleaning Services',
            active_cities: 'Abu Dhabi, Dubai, Sharjah',
            date_format: 'MMM DD, YYYY',
          },
        };
      }
      if (url === '/admin/portfolio') {
        return { data: dbProjects.map((p) => ({ ...p })) };
      }
      if (url === '/portfolio') {
        return {
          data: dbProjects.filter((p) => p.status === 'published').map((p) => ({ ...p })),
        };
      }
      return { data: {} };
    });

    api.post.mockImplementation(async (url, body) => {
      if (url === '/admin/portfolio/upload') {
        const uploadedFiles = body instanceof FormData ? body.getAll('images[]') : [];
        const firstName = uploadedFiles[0]?.name || '';
        const isVideo = firstName.toLowerCase().endsWith('.mp4');
        return {
          data: {
            files: [
              isVideo
                ? {
                    image_path: 'portfolio/yas-walkthrough.mp4',
                    image_url: '/api/portfolio/media/yas-walkthrough.mp4',
                    media_type: 'video',
                  }
                : {
                    image_path: 'portfolio/yas-villa-1.png',
                    image_url: '/api/portfolio/media/yas-villa-1.png',
                    media_type: 'image',
                  },
            ],
          },
        };
      }
      if (url === '/admin/portfolio') {
        const id = nextProjectId++;
        const created = {
          id,
          slug: `project-${id}`,
          ...body,
          cover_image_url: body.images?.[0]?.image_url || body.after_image_url || null,
          images: (body.images || []).map((img, i) => ({
            id: id * 100 + i,
            ...img,
          })),
        };
        dbProjects = [created, ...dbProjects];
        return { data: created };
      }
      return { data: {} };
    });

    api.put.mockImplementation(async (url, body) => {
      const idMatch = url.match(/\/admin\/portfolio\/(\d+)$/);
      if (idMatch) {
        const id = Number(idMatch[1]);
        dbProjects = dbProjects.map((p) =>
          p.id === id
            ? {
                ...p,
                ...body,
                cover_image_url: body.images?.[0]?.image_url || body.after_image_url || null,
              }
            : p
        );
        return { data: dbProjects.find((p) => p.id === id) };
      }
      return { data: {} };
    });

    api.patch.mockImplementation(async (url, body) => {
      const idMatch = url.match(/\/admin\/portfolio\/(\d+)\/status$/);
      if (idMatch) {
        const id = Number(idMatch[1]);
        dbProjects = dbProjects.map((p) => (p.id === id ? { ...p, status: body.status } : p));
        return { data: dbProjects.find((p) => p.id === id) };
      }
      return { data: {} };
    });

    api.delete.mockImplementation(async (url) => {
      const idMatch = url.match(/\/admin\/portfolio\/(\d+)$/);
      if (idMatch) {
        const id = Number(idMatch[1]);
        dbProjects = dbProjects.filter((p) => p.id !== id);
      }
      return { data: { message: 'Deleted' } };
    });
  });

  it('allows admin to upload images, draft descriptions privately, preview, and publish live to the public portfolio', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <Portfolio />
      </MemoryRouter>
    );

    expect(await screen.findByText('Saadiyat Island Villa Deep Restoration')).toBeInTheDocument();

    // Open Create Project Studio modal
    await user.click(screen.getByRole('button', { name: '+ New Project' }));
    await user.type(screen.getByLabelText(/Project Title/i), 'Yas Island Atrium Refresh');

    // Upload image via file input
    const fileInput = document.getElementById('portfolio-image-upload');
    const photoFile = new File(['png-data'], 'yas-atrium.png', { type: 'image/png' });
    await user.upload(fileInput, photoFile);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/admin/portfolio/upload',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      );
    });
    expect(await screen.findByText('Project Gallery Media (1)')).toBeInTheDocument();

    // Trying to publish without a description shows clear validation notice
    await user.click(screen.getByRole('button', { name: 'Save & Publish' }));
    expect(
      screen.getByText('Write a project description before publishing to the live portfolio.')
    ).toBeInTheDocument();

    // Save image-first work as a Draft instead
    await user.click(screen.getByRole('button', { name: 'Save as Draft' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/admin/portfolio',
        expect.objectContaining({
          title: 'Yas Island Atrium Refresh',
          status: 'draft',
          images: expect.arrayContaining([
            expect.objectContaining({
              image_path: 'portfolio/yas-villa-1.png',
              image_url: '/api/portfolio/media/yas-villa-1.png',
            }),
          ]),
        })
      );
    });
    expect(await screen.findByText('Yas Island Atrium Refresh')).toBeInTheDocument();

    unmount();

    // Render public PortfolioPage while Yas Island is still a Draft -> must NOT appear publicly
    const firstPublic = render(
      <MemoryRouter>
        <PortfolioPage />
      </MemoryRouter>
    );
    const loadedMatches = await screen.findAllByText('Saadiyat Island Villa Deep Restoration');
    expect(loadedMatches.length).toBeGreaterThan(0);
    expect(screen.queryByText('Yas Island Atrium Refresh')).not.toBeInTheDocument();
    firstPublic.unmount();

    // Re-open Admin Studio, edit the draft with full description, then publish live
    const secondAdmin = render(
      <MemoryRouter>
        <Portfolio />
      </MemoryRouter>
    );
    expect(await screen.findByText('Yas Island Atrium Refresh')).toBeInTheDocument();

    // First card in list is the newly created draft ("Yas Island Atrium Refresh")
    const editButtons = screen.getAllByRole('button', { name: 'Edit' });
    await user.click(editButtons[0]);

    const descriptionInput = screen.getByLabelText(/Project Description/i);
    fireEvent.change(descriptionInput, {
      target: {
        value:
          'Completed glass balustrade polishing and terrazzo detailing across the sunlit atrium.',
      },
    });
    await user.click(screen.getByRole('button', { name: 'Save & Publish' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/admin/portfolio/10',
        expect.objectContaining({
          status: 'published',
          description:
            'Completed glass balustrade polishing and terrazzo detailing across the sunlit atrium.',
        })
      );
    });

    // Test Preview modal
    const previewButtons = screen.getAllByRole('button', { name: 'Preview' });
    await user.click(previewButtons[0]);
    expect(screen.getByText('Published View')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));

    // Test quick status toggle -> Revert to Draft then Delete
    const revertButtons = screen.getAllByRole('button', { name: 'Revert to Draft' });
    await user.click(revertButtons[0]);
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/admin/portfolio/10/status', {
        status: 'draft',
      });
    });

    // Publish Live again so public test can verify it appeared
    await user.click(screen.getAllByRole('button', { name: 'Publish Live' })[0]);
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/admin/portfolio/10/status', {
        status: 'published',
      });
    });
    secondAdmin.unmount();

    // Verify newly published project now renders on public PortfolioPage
    render(
      <MemoryRouter>
        <PortfolioPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Yas Island Atrium Refresh')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Completed glass balustrade polishing and terrazzo detailing across the sunlit atrium.'
      )
    ).toBeInTheDocument();
  }, 15000);

  it('supports admin deletion with confirmation modal', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Portfolio />
      </MemoryRouter>
    );

    expect(await screen.findByText('Al Maryah Tower Executive Clinic')).toBeInTheDocument();
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[1]);

    expect(screen.getByText('Delete Portfolio Project?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete Project' }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/admin/portfolio/2');
    });
    expect(screen.queryByText('Al Maryah Tower Executive Clinic')).not.toBeInTheDocument();
  });

  it('renders public category/search filters, featured badge, and gallery lightbox modal', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PortfolioPage />
      </MemoryRouter>
    );

    // Hero stats and Featured project badge
    expect(
      await screen.findByRole('heading', { name: /Our Cleaning Portfolio/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Featured')).toBeInTheDocument();

    // Category filter: Commercial shows only Al Maryah Tower Executive Clinic in the grid
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Commercial' }));
    const filteredCards = screen.getAllByRole('article');
    expect(filteredCards).toHaveLength(1);
    expect(
      within(filteredCards[0]).getByText('Al Maryah Tower Executive Clinic')
    ).toBeInTheDocument();

    // Reset filter to All Projects and inspect first project lightbox
    await user.click(screen.getByRole('button', { name: 'All Projects' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
    const inspectButtons = screen.getAllByRole('button', { name: /Inspect Project/i });
    await user.click(inspectButtons[0]);

    const modal = screen.getByText('Project Scope & Results').closest('div')
      .parentElement.parentElement;
    expect(within(modal).getByText('1 / 2')).toBeInTheDocument();
    expect(within(modal).getByText('Restored marble reception suite')).toBeInTheDocument();

    // Switch to second gallery media
    await user.click(within(modal).getByRole('button', { name: 'Next media' }));
    expect(within(modal).getByText('2 / 2')).toBeInTheDocument();
    expect(within(modal).getByText('Degreased chef kitchen island')).toBeInTheDocument();

    // Booking CTA links directly to /book
    expect(within(modal).getByRole('link', { name: /Book Similar Cleaning/i })).toHaveAttribute(
      'href',
      '/book'
    );
  });

  it('supports uploading and publishing MP4 walkthrough videos with video playback in Studio and Public Lightbox', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <Portfolio />
      </MemoryRouter>
    );

    expect(await screen.findByText('Saadiyat Island Villa Deep Restoration')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ New Project' }));
    const fileInput = document.getElementById('portfolio-image-upload');
    expect(fileInput).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp,video/mp4,.mp4');

    await user.type(screen.getByLabelText(/Project Title/i), 'Al Raha Beach Video Walkthrough');
    fireEvent.change(screen.getByLabelText(/Project Description/i), {
      target: { value: 'Walkthrough reel showing marble floor and window track restoration.' },
    });

    const mp4File = new File(['ftypmp42'], 'villa-tour.mp4', { type: 'video/mp4' });
    await user.upload(fileInput, mp4File);

    expect(await screen.findByText('Project Gallery Media (1)')).toBeInTheDocument();
    expect(screen.getByText('MP4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save & Publish' }));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/admin/portfolio',
        expect.objectContaining({
          title: 'Al Raha Beach Video Walkthrough',
          status: 'published',
          images: expect.arrayContaining([
            expect.objectContaining({
              image_url: '/api/portfolio/media/yas-walkthrough.mp4',
            }),
          ]),
        })
      );
    });
    unmount();

    render(
      <MemoryRouter>
        <PortfolioPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Al Raha Beach Video Walkthrough')).toBeInTheDocument();
    expect(screen.getByText('1 video')).toBeInTheDocument();
    expect(screen.getByText('▶ Video')).toBeInTheDocument();

    const inspectButtons = screen.getAllByRole('button', { name: /Inspect Project/i });
    await user.click(inspectButtons[0]);

    const videoEl = screen.getByLabelText('Al Raha Beach Video Walkthrough', {
      selector: 'video',
    });
    expect(videoEl).toBeInTheDocument();
    expect(videoEl).toHaveAttribute('controls');
    expect(videoEl.getAttribute('src')).toContain('/api/portfolio/media/yas-walkthrough.mp4');
  });

  it('offers pre-filled dropdown templates and individual field presets while keeping textboxes freely editable', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Portfolio />
      </MemoryRouter>
    );

    expect(await screen.findByText('Saadiyat Island Villa Deep Restoration')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '+ New Project' }));

    // Apply full starter template
    await user.selectOptions(
      screen.getByLabelText('Apply starter project template'),
      'commercial-office'
    );
    expect(screen.getByLabelText(/Project Title/i)).toHaveValue(
      'Al Maryah Tower Executive Office & Clinic Care'
    );
    expect(screen.getByLabelText('Category')).toHaveValue('commercial');
    expect(screen.getByLabelText('Property / Client Type')).toHaveValue('Corporate Office Suite');
    expect(screen.getByLabelText(/Project Description/i).value).toContain(
      'after-hours commercial sanitization schedule'
    );

    // Override individual fields with preset dropdowns and custom manual typing
    await user.selectOptions(screen.getByLabelText('Location preset'), 'Palm Jumeirah, Dubai');
    expect(screen.getByLabelText('Location / Emirate')).toHaveValue('Palm Jumeirah, Dubai');

    await user.selectOptions(
      screen.getByLabelText('Title preset'),
      'Post-Renovation Full Villa Handover Clean'
    );
    const titleInput = screen.getByLabelText(/Project Title/i);
    await user.type(titleInput, ' (VIP Wing)');
    expect(titleInput).toHaveValue('Post-Renovation Full Villa Handover Clean (VIP Wing)');

    await user.selectOptions(
      screen.getByLabelText('Summary preset'),
      'Fine dust extraction and paint-splatter detailing prior to client handover.'
    );
    expect(screen.getByLabelText('Short Card Summary')).toHaveValue(
      'Fine dust extraction and paint-splatter detailing prior to client handover.'
    );

    await user.selectOptions(
      screen.getByLabelText('Description template preset'),
      screen.getByRole('option', { name: 'Post-Construction Handover Detailing' })
    );
    expect(screen.getByLabelText(/Project Description/i).value).toContain(
      'residual construction dust'
    );

    await user.selectOptions(
      screen.getByLabelText('Highlight tag preset'),
      'Upholstery & Mattress Deep Care'
    );
    expect(
      screen.getByRole('button', { name: 'Remove Upholstery & Mattress Deep Care' })
    ).toBeInTheDocument();
  });

  it('exposes public /portfolio navigation links in Navbar and Footer', async () => {
    render(
      <MemoryRouter>
        <Navbar />
        <Footer />
      </MemoryRouter>
    );

    expect(await screen.findByRole('link', { name: 'Portfolio' })).toHaveAttribute(
      'href',
      '/portfolio'
    );
    expect(screen.getByRole('link', { name: 'Project Portfolio' })).toHaveAttribute(
      'href',
      '/portfolio'
    );
  });
});
