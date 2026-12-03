<?php

namespace Database\Seeders;

use App\Models\PortfolioImage;
use App\Models\PortfolioProject;
use Illuminate\Database\Seeder;

class PortfolioSeeder extends Seeder
{
    public function run(): void
    {
        $projects = [
            [
                'title' => 'Al Bateen Villa Marble & Living Area Restoration',
                'slug' => 'al-bateen-villa-marble-restoration',
                'category' => 'specialized',
                'location' => 'Abu Dhabi',
                'client_type' => 'Private Villa',
                'summary' => 'Full post-renovation living room detailing, travertine & marble shine recovery, and HEPA allergen removal.',
                'description' => "Our specialized villa crew completed a full top-to-bottom restoration across the main reception lounge, staircase glazing, and stone flooring.\n\nWork included fine construction dust extraction, neutral-pH stone buffing, microfiber upholstery sanitization, and final daylight streak inspection.",
                'highlights' => ['Marble Buffing', 'HEPA Filtration', 'Full Interior Glass', '5-Person Team'],
                'before_image_url' => '/images/transformations/living-room-before.jpg',
                'after_image_url' => '/images/transformations/living-room-after.jpg',
                'status' => 'published',
                'is_featured' => true,
                'display_order' => 1,
                'completed_on' => now()->subDays(12)->toDateString(),
                'published_at' => now()->subDays(10),
                'images' => [
                    [
                        'image_url' => '/images/transformations/living-room-after.jpg',
                        'caption' => 'Spotless living suite with restored floor luster and dusted drapery trims',
                        'is_cover' => true,
                    ],
                    [
                        'image_url' => '/images/transformations/living-room-before.jpg',
                        'caption' => 'Pre-cleaning state prior to deep extraction and hard-surface restoration',
                        'is_cover' => false,
                    ],
                ],
            ],
            [
                'title' => 'Khalifa City Family Kitchen Degreasing & Sanitizing',
                'slug' => 'khalifa-city-kitchen-degreasing',
                'category' => 'residential',
                'location' => 'Abu Dhabi',
                'client_type' => 'Residential Estate',
                'summary' => 'Heavy kitchen hood filter degreasing, quartz countertop polishing, and food-safe appliance sanitization.',
                'description' => "Focused kitchen deep-clean targeting stubborn cooking oil buildup around stainless steel extractor hoods, cabinet fronts, backsplash grout, and marble prep islands.\n\nWe used food-safe, hospital-grade degreasers followed by steam finishing for zero chemical residue.",
                'highlights' => ['Steam Sanitization', 'Extractor Hood Degreasing', 'Quartz Countertop Care', 'Food-Safe Formulas'],
                'before_image_url' => '/images/transformations/kitchen-before.jpg',
                'after_image_url' => '/images/transformations/kitchen-after.jpg',
                'status' => 'published',
                'is_featured' => true,
                'display_order' => 2,
                'completed_on' => now()->subDays(8)->toDateString(),
                'published_at' => now()->subDays(7),
                'images' => [
                    [
                        'image_url' => '/images/transformations/kitchen-after.jpg',
                        'caption' => 'Sanitized chef kitchen counters, sink fixtures, and cabinet millwork',
                        'is_cover' => true,
                    ],
                    [
                        'image_url' => '/images/transformations/kitchen-before.jpg',
                        'caption' => 'Initial inspection prior to degreasing and surface descaling',
                        'is_cover' => false,
                    ],
                ],
            ],
            [
                'title' => 'Corniche Executive Curtain-Wall & Facade Glass Wash',
                'slug' => 'corniche-facade-glass-cleaning',
                'category' => 'commercial',
                'location' => 'Abu Dhabi',
                'client_type' => 'Commercial Atrium',
                'summary' => 'High-clarity interior & exterior atrium glass wash removing desert dust and hard-water mineral marks.',
                'description' => "Scheduled exterior and atrium glass maintenance along the Corniche waterfront.\n\nUsing deionized water-fed pole systems and lint-free squeegee finishing, our uniformed technicians restored crystal transparency across multi-bay facade panels without harsh solvents.",
                'highlights' => ['Pure Water System', 'Streak-Free Finish', 'Frame & Track Detailing'],
                'before_image_url' => null,
                'after_image_url' => null,
                'status' => 'published',
                'is_featured' => false,
                'display_order' => 3,
                'completed_on' => now()->subDays(5)->toDateString(),
                'published_at' => now()->subDays(4),
                'images' => [
                    [
                        'image_url' => '/images/services/window-cleaning.jpg',
                        'caption' => 'Exterior panoramic window restoration using telescopic purified-water tools',
                        'is_cover' => true,
                    ],
                    [
                        'image_url' => '/images/services/glass-cleaning.jpg',
                        'caption' => 'Precision interior glass partition detailing and aluminum track wipe-down',
                        'is_cover' => false,
                    ],
                ],
            ],
            [
                'title' => 'Al Reem Waterfront Villa — Draft Upcoming Showcase',
                'slug' => 'al-reem-villa-draft-showcase',
                'category' => 'maintenance',
                'location' => 'Abu Dhabi',
                'client_type' => 'Private Residence',
                'summary' => 'Work-in-progress draft showcasing exterior patio pressure washing and pergola glass roof detailing.',
                'description' => 'Draft project notes prepared by operations supervisor before final photo captions are approved for public release.',
                'highlights' => ['Patio Pressure Wash', 'Glass Pergola Care'],
                'before_image_url' => null,
                'after_image_url' => null,
                'status' => 'draft',
                'is_featured' => false,
                'display_order' => 4,
                'completed_on' => null,
                'published_at' => null,
                'images' => [
                    [
                        'image_url' => '/images/services/glass-cleaning.jpg',
                        'caption' => 'Initial site photo pending final review',
                        'is_cover' => true,
                    ],
                ],
            ],
        ];

        foreach ($projects as $item) {
            $images = $item['images'];
            unset($item['images']);

            $project = PortfolioProject::updateOrCreate(
                ['slug' => $item['slug']],
                $item
            );

            if ($project->images()->count() === 0) {
                foreach ($images as $index => $img) {
                    PortfolioImage::create([
                        'portfolio_project_id' => $project->id,
                        'image_url' => $img['image_url'],
                        'caption' => $img['caption'],
                        'is_cover' => $img['is_cover'],
                        'sort_order' => $index + 1,
                    ]);
                }
            }
        }
    }
}
