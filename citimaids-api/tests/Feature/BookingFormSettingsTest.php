<?php

namespace Tests\Feature;

use App\Models\Service;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingFormSettingsTest extends TestCase
{
    use RefreshDatabase;

    private function createActiveService(): Service
    {
        return Service::create([
            'name' => 'Deep Cleaning',
            'category' => 'specialized',
            'description' => 'Full deep cleaning',
            'base_price' => 350.00,
            'status' => 'active',
            'display_order' => 1,
        ]);
    }

    public function test_booking_form_settings_persist_and_enforce_required_fields(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $service = $this->createActiveService();
        $futureDate = Carbon::now('Asia/Dubai')->addDays(4)->toDateString();

        Sanctum::actingAs($admin);
        $this->putJson('/api/settings', [
            'active_cities' => 'Abu Dhabi, Dubai, Khalifa City',
            'booking_time_slots' => '8:00 AM, 2:00 PM',
            'booking_form_fields' => json_encode([
                ['id' => 'full_name', 'label' => 'Full Name', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'contact_number', 'label' => 'Contact Number', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'email', 'label' => 'Email Address', 'required' => true, 'enabled' => true, 'locked' => false],
                ['id' => 'service', 'label' => 'Service Selection', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'preferred_date', 'label' => 'Preferred Date', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'preferred_time', 'label' => 'Preferred Time', 'required' => true, 'enabled' => true, 'locked' => false],
                ['id' => 'address', 'label' => 'Service Address', 'required' => true, 'enabled' => true, 'locked' => false],
                ['id' => 'notes', 'label' => 'Special Notes / Instructions', 'required' => true, 'enabled' => true, 'locked' => false],
                ['id' => 'number_of_rooms', 'label' => 'Number of Rooms', 'required' => true, 'enabled' => true, 'locked' => false],
                ['id' => 'promo_code', 'label' => 'Promo Code', 'required' => true, 'enabled' => true, 'locked' => false],
            ]),
        ])->assertStatus(200);

        $this->assertSame('Abu Dhabi, Dubai, Khalifa City', Setting::where('key', 'active_cities')->value('value'));

        // Switch out of admin guard to test public customer booking enforcement
        $this->app['auth']->forgetGuards();

        // Missing required email fails
        $this->postJson('/api/bookings', [
            'name' => 'Public Client',
            'contact_number' => '+971 50 777 8899',
            'address' => 'Street 5, Khalifa City',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '2:00 PM',
            'customer_notes' => 'Ring doorbell',
            'rooms' => '3',
            'promo_code' => 'CLEAN10',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        // Missing required promo_code fails
        $this->postJson('/api/bookings', [
            'name' => 'Public Client',
            'contact_number' => '+971 50 777 8899',
            'email' => 'public@example.com',
            'address' => 'Street 5, Khalifa City',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '2:00 PM',
            'customer_notes' => 'Ring doorbell',
            'rooms' => '3',
        ])->assertStatus(422)->assertJsonValidationErrors(['promo_code']);

        // Providing all required fields succeeds and appends promo code cleanly
        $successRes = $this->postJson('/api/bookings', [
            'name' => 'Public Client',
            'contact_number' => '+971 50 777 8899',
            'email' => 'public@example.com',
            'address' => 'Street 5, Khalifa City',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '2:00 PM',
            'notes' => 'Property: Apartment, 3 Bed',
            'customer_notes' => 'Ring doorbell',
            'rooms' => '3',
            'promo_code' => 'CLEAN10',
            'total_amount' => 350.00,
        ]);

        $successRes->assertStatus(201);
        $this->assertStringContainsString('Promo: CLEAN10', (string) $successRes->json('booking.notes'));
    }

    public function test_preferred_time_stays_enabled_with_legacy_disabled_flag_and_honors_required_toggle(): void
    {
        $service = $this->createActiveService();
        $futureDate = Carbon::now('Asia/Dubai')->addDays(5)->toDateString();

        // Even if legacy DB JSON stored enabled=false, required=true must still enforce preferred_time
        Setting::updateOrCreate(
            ['key' => 'booking_form_fields'],
            ['value' => json_encode([
                ['id' => 'preferred_time', 'enabled' => false, 'required' => true],
                ['id' => 'address', 'enabled' => true, 'required' => false],
            ])]
        );

        $this->postJson('/api/bookings', [
            'name' => 'Legacy Client',
            'contact_number' => '+971 50 123 4567',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
        ])->assertStatus(422)->assertJsonValidationErrors(['preferred_time']);

        // When required=false, customer may book flexibly without preferred_time
        Setting::updateOrCreate(
            ['key' => 'booking_form_fields'],
            ['value' => json_encode([
                ['id' => 'preferred_time', 'enabled' => false, 'required' => false],
                ['id' => 'address', 'enabled' => true, 'required' => false],
            ])]
        );

        $this->postJson('/api/bookings', [
            'name' => 'Flexible Client',
            'contact_number' => '+971 50 123 4568',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
        ])->assertStatus(201);
    }

    public function test_public_booking_enforces_active_cities_when_city_is_submitted(): void
    {
        $service = $this->createActiveService();
        $futureDate = Carbon::now('Asia/Dubai')->addDays(5)->toDateString();

        Setting::updateOrCreate(['key' => 'active_cities'], ['value' => 'Abu Dhabi, Khalifa City']);
        Setting::updateOrCreate(
            ['key' => 'booking_form_fields'],
            ['value' => json_encode([
                ['id' => 'preferred_time', 'enabled' => true, 'required' => false],
                ['id' => 'address', 'enabled' => true, 'required' => false],
            ])]
        );

        $this->postJson('/api/bookings', [
            'name' => 'Outside Territory',
            'contact_number' => '+971 50 987 1111',
            'city' => 'Ajman',
            'address' => 'Al Nuaimiya, Ajman',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
        ])->assertStatus(422)->assertJsonValidationErrors(['city']);

        $this->postJson('/api/bookings', [
            'name' => 'Inside Territory',
            'contact_number' => '+971 50 987 2222',
            'city' => 'Khalifa City',
            'address' => 'Street 12, Khalifa City',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
        ])->assertStatus(201);
    }
}
