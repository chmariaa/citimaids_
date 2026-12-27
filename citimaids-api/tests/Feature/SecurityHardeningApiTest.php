<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Client;
use App\Models\Review;
use App\Models\Service;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityHardeningApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_sorting_whitelists_sort_dir_against_sql_injection(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        Client::create([
            'name' => 'Alpha Client',
            'contact_number' => '+971500000001',
            'address' => 'Abu Dhabi',
        ]);

        $res = $this->getJson('/api/clients?sort_by=bookings_count&sort_dir='.urlencode('desc; DROP TABLE users; --'));
        $res->assertStatus(200);
        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_cannot_hard_delete_client_or_service_with_booking_history(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $client = Client::create([
            'name' => 'History Client',
            'contact_number' => '+971500000002',
            'address' => 'Dubai',
        ]);

        $service = Service::create([
            'name' => 'Deep Cleaning',
            'category' => 'residential',
            'base_price' => 250.00,
            'status' => 'active',
        ]);

        Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => '2026-12-30',
            'address' => 'Dubai',
            'status' => 'completed',
            'total_amount' => 250.00,
            'payment_status' => 'paid',
        ]);

        $this->deleteJson("/api/clients/{$client->id}")->assertStatus(409);
        $this->deleteJson("/api/services/{$service->id}")->assertStatus(409);

        $this->assertDatabaseHas('clients', ['id' => $client->id]);
        $this->assertDatabaseHas('services', ['id' => $service->id]);
    }

    public function test_public_reviews_require_moderation_before_appearing_publicly(): void
    {
        $submitRes = $this->postJson('/api/reviews', [
            'name' => 'Jane Doe',
            'location' => 'Al Reem Island',
            'stars' => 5,
            'body' => 'Very thorough cleaning team!',
        ]);

        $submitRes->assertStatus(201);
        $reviewId = $submitRes->json('review.id');
        $this->assertEquals('pending', $submitRes->json('review.status'));

        // Pending review must not appear on public GET /api/reviews
        $publicBefore = $this->getJson('/api/reviews');
        $publicBefore->assertStatus(200)->assertJsonMissing(['id' => $reviewId]);

        // Admin approves the review
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $this->patchJson("/api/reviews/{$reviewId}/status", ['status' => 'approved'])->assertStatus(200);

        $publicAfter = $this->getJson('/api/reviews');
        $publicAfter->assertStatus(200)->assertJsonFragment(['id' => $reviewId, 'name' => 'Jane Doe']);
    }

    public function test_public_settings_excludes_internal_keys_and_update_validates_keys(): void
    {
        Setting::updateOrCreate(['key' => 'business_name'], ['value' => 'CitiMaids']);
        Setting::updateOrCreate(['key' => 'session_timeout_minutes'], ['value' => '60']);
        Setting::updateOrCreate(['key' => 'internal_secret'], ['value' => 'do-not-leak']);

        // Unauthenticated GET /api/settings only returns public keys
        $publicRes = $this->getJson('/api/settings');
        $publicRes->assertStatus(200)
            ->assertJsonFragment(['business_name' => 'CitiMaids'])
            ->assertJsonMissing(['session_timeout_minutes' => '60'])
            ->assertJsonMissing(['internal_secret' => 'do-not-leak']);

        // Admin PUT /api/settings rejects unknown keys and invalid timeout
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $this->putJson('/api/settings', ['arbitrary_key' => 'value'])->assertStatus(422);
        $this->putJson('/api/settings', ['session_timeout_minutes' => 999])->assertStatus(422);
        $this->putJson('/api/settings', ['session_timeout_minutes' => 30])->assertStatus(200);
    }
}
