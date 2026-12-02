<?php

namespace Tests\Feature;

use App\Models\PortfolioProject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PortfolioApiTest extends TestCase
{
    use RefreshDatabase;

    private function createAdminUser(): User
    {
        return User::factory()->create([
            'role' => 'admin',
            'status' => 'active',
        ]);
    }

    private function fakeUpload(string $filename = 'photo.png'): UploadedFile
    {
        // Minimal valid 1x1 transparent PNG (works without requiring php-gd)
        $pngBinary = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        );

        return UploadedFile::fake()->createWithContent($filename, $pngBinary ?: 'PNG');
    }

    private function fakeMp4Upload(string $filename = 'walkthrough.mp4', string $brand = 'mp42'): UploadedFile
    {
        // Minimal valid ISO Base Media / MP4 ftyp header
        $mp4Header = hex2bin('0000001866747970').$brand.hex2bin('00000000').$brand;

        return UploadedFile::fake()->createWithContent($filename, $mp4Header ?: 'ftypmp42');
    }

    public function test_unauthenticated_requests_to_admin_portfolio_routes_are_rejected(): void
    {
        $this->getJson('/api/admin/portfolio')->assertStatus(401);
        $this->postJson('/api/admin/portfolio', [])->assertStatus(401);
        $this->postJson('/api/admin/portfolio/upload', [])->assertStatus(401);
        $this->patchJson('/api/admin/portfolio/1/status', ['status' => 'published'])->assertStatus(401);
        $this->deleteJson('/api/admin/portfolio/1')->assertStatus(401);
    }

    public function test_admin_can_upload_images_and_public_media_endpoint_serves_them(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->createAdminUser());

        $photoOne = $this->fakeUpload('living-room.png');
        $photoTwo = $this->fakeUpload('kitchen-detail.png');

        $uploadResponse = $this->post('/api/admin/portfolio/upload', [
            'images' => [$photoOne, $photoTwo],
        ]);

        $uploadResponse->assertStatus(201)
            ->assertJsonCount(2, 'files');

        /** @var array<int, array{image_path: string, image_url: string}> $uploadedFiles */
        $uploadedFiles = $uploadResponse->json('files');

        foreach ($uploadedFiles as $file) {
            Storage::disk('public')->assertExists($file['image_path']);
            $this->assertStringStartsWith('/api/portfolio/media/', $file['image_url']);

            $mediaResponse = $this->get($file['image_url']);
            $mediaResponse->assertStatus(200);
        }

        $this->get('/api/portfolio/media/nonexistent-image.jpg')->assertStatus(404);
        $this->get('/api/portfolio/media/..%2Fsecret.txt')->assertStatus(404);
    }

    public function test_admin_can_upload_mp4_videos_publish_video_projects_and_reject_spoofed_mp4(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->createAdminUser());

        // Reject plain text disguised as .mp4
        $spoofed = UploadedFile::fake()->createWithContent('fake.mp4', 'this is plain text not an mp4');
        $this->post('/api/admin/portfolio/upload', [
            'images' => [$spoofed],
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $mp4File = $this->fakeMp4Upload('villa-walkthrough.mp4');
        $appleStyleMp4 = $this->fakeMp4Upload('iphone-clip.mp4', 'qt  ');
        $m4vContainerMp4 = $this->fakeMp4Upload('screen-recording.mp4', 'M4V ');
        $uploadResponse = $this->post('/api/admin/portfolio/upload', [
            'images' => [$mp4File, $appleStyleMp4, $m4vContainerMp4],
        ]);

        $uploadResponse->assertStatus(201)
            ->assertJsonCount(3, 'files')
            ->assertJsonPath('files.0.media_type', 'video')
            ->assertJsonPath('files.1.media_type', 'video')
            ->assertJsonPath('files.2.media_type', 'video');

        /** @var array{image_path: string, image_url: string, media_type: string} $uploadedVideo */
        $uploadedVideo = $uploadResponse->json('files.0');
        $this->assertStringEndsWith('.mp4', $uploadedVideo['image_url']);
        Storage::disk('public')->assertExists($uploadedVideo['image_path']);

        $mediaRes = $this->get($uploadedVideo['image_url'])->assertStatus(200);
        $this->assertStringContainsString('video/mp4', (string) $mediaRes->headers->get('Content-Type'));

        $created = $this->postJson('/api/admin/portfolio', [
            'title' => 'Palm Villa Walkthrough Tour',
            'category' => 'residential',
            'location' => 'Palm Jumeirah, Dubai',
            'description' => 'Full video tour of marble restoration and window detailing.',
            'status' => 'published',
            'images' => [
                [
                    'image_path' => $uploadedVideo['image_path'],
                    'image_url' => $uploadedVideo['image_url'],
                    'caption' => 'Completed walkthrough reel',
                    'is_cover' => true,
                ],
            ],
        ])->assertStatus(201)
            ->assertJsonPath('cover_image_url', $uploadedVideo['image_url']);

        $this->getJson('/api/portfolio')
            ->assertStatus(200)
            ->assertJsonPath('0.cover_image_url', $uploadedVideo['image_url']);

        $projectId = (int) $created->json('id');
        $this->deleteJson("/api/admin/portfolio/{$projectId}")->assertStatus(200);
        Storage::disk('public')->assertMissing($uploadedVideo['image_path']);
    }

    public function test_draft_projects_stay_private_until_published_with_description_and_images(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->createAdminUser());

        $photo = $this->fakeUpload('villa-foyer.png');
        $uploaded = $this->post('/api/admin/portfolio/upload', ['image' => $photo])
            ->assertStatus(201)
            ->json('files.0');

        // Image-first draft without description should be accepted as draft
        $draftResponse = $this->postJson('/api/admin/portfolio', [
            'title' => 'Al Bateen Villa Marble Revival',
            'category' => 'residential',
            'location' => 'Al Bateen, Abu Dhabi',
            'client_type' => 'Private Villa',
            'summary' => 'Marble buffing and deep post-event sanitization.',
            'description' => '',
            'highlights' => ['Italian marble floor polishing', 'HEPA upholstery deep vacuum'],
            'status' => 'draft',
            'is_featured' => true,
            'images' => [
                [
                    'image_path' => $uploaded['image_path'],
                    'image_url' => $uploaded['image_url'],
                    'caption' => 'Polished marble reception hall',
                    'is_cover' => true,
                ],
            ],
        ]);

        $draftResponse->assertStatus(201)
            ->assertJsonPath('status', 'draft')
            ->assertJsonPath('cover_image_url', $uploaded['image_url']);

        $projectId = (int) $draftResponse->json('id');

        // Public feed must not show drafts
        $this->getJson('/api/portfolio')
            ->assertStatus(200)
            ->assertJsonCount(0);

        // Admin feed sees the draft
        $this->getJson('/api/admin/portfolio?status=draft')
            ->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $projectId);

        // Attempting to publish without a description must fail validation
        $this->patchJson("/api/admin/portfolio/{$projectId}/status", [
            'status' => 'published',
        ])->assertStatus(422);

        // Attempting to publish with description missing directly on store also fails
        $this->postJson('/api/admin/portfolio', [
            'title' => 'Empty Publish Check',
            'category' => 'commercial',
            'status' => 'published',
            'description' => '',
            'images' => [],
        ])->assertStatus(422);

        // Draft full project description then publish
        $this->putJson("/api/admin/portfolio/{$projectId}", [
            'title' => 'Al Bateen Villa Marble Revival',
            'category' => 'residential',
            'location' => 'Al Bateen, Abu Dhabi',
            'client_type' => 'Private Villa',
            'summary' => 'Marble buffing and deep post-event sanitization.',
            'description' => 'Completed full interior detailing across five reception rooms and crystalline buffing of marble flooring.',
            'highlights' => ['Italian marble floor polishing', 'HEPA upholstery deep vacuum'],
            'status' => 'published',
            'is_featured' => true,
            'images' => [
                [
                    'image_path' => $uploaded['image_path'],
                    'image_url' => $uploaded['image_url'],
                    'caption' => 'Polished marble reception hall',
                    'is_cover' => true,
                ],
            ],
        ])->assertStatus(200)
            ->assertJsonPath('status', 'published');

        // Now public feed renders the published project
        $publicResponse = $this->getJson('/api/portfolio');
        $publicResponse->assertStatus(200)
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $projectId)
            ->assertJsonPath('0.description', 'Completed full interior detailing across five reception rooms and crystalline buffing of marble flooring.');

        // Category filter works cleanly
        $this->getJson('/api/portfolio?category=residential')
            ->assertStatus(200)
            ->assertJsonCount(1);

        $this->getJson('/api/portfolio?category=commercial')
            ->assertStatus(200)
            ->assertJsonCount(0);
    }

    public function test_updating_and_deleting_project_cleans_up_orphaned_uploaded_images_and_supports_reordering(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->createAdminUser());

        $firstFile = $this->post('/api/admin/portfolio/upload', [
            'image' => $this->fakeUpload('before-shot.png'),
        ])->assertStatus(201)->json('files.0');

        $secondFile = $this->post('/api/admin/portfolio/upload', [
            'image' => $this->fakeUpload('after-shot.png'),
        ])->assertStatus(201)->json('files.0');

        $projectOne = $this->postJson('/api/admin/portfolio', [
            'title' => 'Project One',
            'category' => 'specialized',
            'location' => 'Saadiyat Island',
            'description' => 'Initial detailed project scope for cleanup test.',
            'before_image_url' => $firstFile['image_url'],
            'status' => 'published',
            'images' => [
                [
                    'image_path' => $firstFile['image_path'],
                    'image_url' => $firstFile['image_url'],
                    'caption' => 'Initial photo',
                    'is_cover' => true,
                ],
            ],
        ])->assertStatus(201)->json();

        $projectTwo = $this->postJson('/api/admin/portfolio', [
            'title' => 'Project Two',
            'category' => 'commercial',
            'location' => 'Al Maryah Island',
            'description' => 'Second detailed project scope for ordering test.',
            'status' => 'published',
            'images' => [
                [
                    'image_path' => $secondFile['image_path'],
                    'image_url' => $secondFile['image_url'],
                    'caption' => 'Second photo',
                    'is_cover' => true,
                ],
            ],
        ])->assertStatus(201)->json();

        Storage::disk('public')->assertExists($firstFile['image_path']);
        Storage::disk('public')->assertExists($secondFile['image_path']);

        // Reorder so Project Two appears first
        $this->postJson('/api/admin/portfolio/reorder', [
            'order' => [
                ['id' => $projectTwo['id']],
                ['id' => $projectOne['id']],
            ],
        ])->assertStatus(200);

        $publicList = $this->getJson('/api/portfolio')->assertStatus(200)->json();
        $this->assertSame($projectTwo['id'], $publicList[0]['id']);
        $this->assertSame($projectOne['id'], $publicList[1]['id']);

        // Remove $firstFile from Project One (and clear before_image_url) -> orphan file deleted
        $replacementFile = $this->post('/api/admin/portfolio/upload', [
            'image' => $this->fakeUpload('replacement.png'),
        ])->assertStatus(201)->json('files.0');

        $this->putJson("/api/admin/portfolio/{$projectOne['id']}", [
            'title' => 'Project One',
            'category' => 'specialized',
            'location' => 'Saadiyat Island',
            'description' => 'Updated detailed project scope with new image.',
            'before_image_url' => null,
            'status' => 'published',
            'images' => [
                [
                    'image_path' => $replacementFile['image_path'],
                    'image_url' => $replacementFile['image_url'],
                    'caption' => 'Replacement photo',
                    'is_cover' => true,
                ],
            ],
        ])->assertStatus(200);

        Storage::disk('public')->assertMissing($firstFile['image_path']);
        Storage::disk('public')->assertExists($replacementFile['image_path']);

        // Deleting Project One deletes DB record and $replacementFile from disk
        $this->deleteJson("/api/admin/portfolio/{$projectOne['id']}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('portfolio_projects', ['id' => $projectOne['id']]);
        Storage::disk('public')->assertMissing($replacementFile['image_path']);
        Storage::disk('public')->assertExists($secondFile['image_path']);

        // Unpublish Project Two -> removed from public feed
        $this->patchJson("/api/admin/portfolio/{$projectTwo['id']}/status", [
            'status' => 'draft',
        ])->assertStatus(200)
            ->assertJsonPath('status', 'draft');

        $this->assertSame(0, PortfolioProject::published()->count());
        $this->getJson('/api/portfolio')->assertStatus(200)->assertJsonCount(0);
    }
}
