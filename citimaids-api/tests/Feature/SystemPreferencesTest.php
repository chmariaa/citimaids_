<?php

namespace Tests\Feature;

use App\Mail\SystemNotificationMail;
use App\Models\Booking;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Review;
use App\Models\Service;
use App\Models\Setting;
use App\Models\User;
use App\Services\BookingNotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SystemPreferencesTest extends TestCase
{
    use RefreshDatabase;

    private function createActiveService(): Service
    {
        return Service::create([
            'name' => 'Apartment Cleaning',
            'category' => 'residential',
            'description' => 'Full apartment clean',
            'base_price' => 220.00,
            'status' => 'active',
            'display_order' => 1,
        ]);
    }

    public function test_maintenance_mode_blocks_public_booking_submission_but_allows_admin(): void
    {
        $service = $this->createActiveService();
        Setting::updateOrCreate(['key' => 'maintenance_mode'], ['value' => 'true']);

        $futureDate = Carbon::now('Asia/Dubai')->addDays(3)->toDateString();

        $publicRes = $this->postJson('/api/bookings', [
            'name' => 'Blocked Customer',
            'contact_number' => '+971 50 111 2233',
            'email' => 'blocked@example.com',
            'address' => 'Dubai Marina, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ]);
        $publicRes->assertStatus(503)->assertJson(['maintenance_mode' => true]);

        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $adminRes = $this->postJson('/api/bookings', [
            'name' => 'Admin Entry',
            'contact_number' => '+971 50 111 2244',
            'email' => 'admin-entry@example.com',
            'address' => 'Al Reem Island, Abu Dhabi',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ]);
        $adminRes->assertStatus(201);
    }

    public function test_allow_registrations_false_blocks_new_clients_and_allows_existing_clients(): void
    {
        $service = $this->createActiveService();
        Setting::updateOrCreate(['key' => 'allow_registrations'], ['value' => 'false']);

        Client::create([
            'name' => 'Existing Client',
            'contact_number' => '+971 50 333 4444',
            'email' => 'existing@example.com',
            'address' => 'Downtown Dubai, Dubai',
        ]);

        $futureDate = Carbon::now('Asia/Dubai')->addDays(4)->toDateString();

        $newRes = $this->postJson('/api/bookings', [
            'name' => 'New Prospect',
            'contact_number' => '+971 50 999 0000',
            'email' => 'new@example.com',
            'address' => 'JVC, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ]);
        $newRes->assertStatus(403)->assertJson(['allow_registrations' => false]);

        $existingRes = $this->postJson('/api/bookings', [
            'name' => 'Existing Client',
            'contact_number' => '+971 50 333 4444',
            'email' => 'existing@example.com',
            'address' => 'Downtown Dubai, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $futureDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ]);
        $existingRes->assertStatus(201);
    }

    public function test_booking_rules_and_availability_are_enforced_and_currency_persists(): void
    {
        $service = $this->createActiveService();

        Setting::updateOrCreate(['key' => 'currency'], ['value' => 'USD']);
        Setting::updateOrCreate(['key' => 'max_bookings_per_day'], ['value' => '1']);
        Setting::updateOrCreate(['key' => 'advance_booking_days'], ['value' => '14']);
        Setting::updateOrCreate(['key' => 'min_advance_hours'], ['value' => '48']);

        $validDate = Carbon::now('Asia/Dubai')->addDays(4)->toDateString();
        $tooFarDate = Carbon::now('Asia/Dubai')->addDays(30)->toDateString();
        $tooSoonDate = Carbon::now('Asia/Dubai')->toDateString();

        // Violating advance_booking_days fails
        $this->postJson('/api/bookings', [
            'name' => 'Far Booking',
            'contact_number' => '+971 50 100 0001',
            'address' => 'Dubai Marina, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $tooFarDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ])->assertStatus(422)->assertJsonValidationErrors(['preferred_date']);

        // Violating min_advance_hours fails
        $this->postJson('/api/bookings', [
            'name' => 'Rush Booking',
            'contact_number' => '+971 50 100 0002',
            'address' => 'Dubai Marina, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $tooSoonDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ])->assertStatus(422);

        // First valid booking fills daily capacity and saves configured currency
        $firstRes = $this->postJson('/api/bookings', [
            'name' => 'First Client',
            'contact_number' => '+971 50 100 0003',
            'address' => 'Dubai Marina, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $validDate,
            'preferred_time' => '10:00 AM',
            'total_amount' => 220.00,
        ])->assertStatus(201);

        $payment = Payment::where('booking_id', $firstRes->json('booking_id'))->firstOrFail();
        $this->assertSame('USD', $payment->currency);

        // Availability endpoint reports full date
        $availRes = $this->getJson('/api/bookings/availability');
        $availRes->assertStatus(200)
            ->assertJson([
                'max_bookings_per_day' => 1,
                'advance_booking_days' => 14,
                'min_advance_hours' => 48,
            ]);
        $this->assertContains($validDate, $availRes->json('full_dates'));

        // Second booking on the same full date is blocked
        $this->postJson('/api/bookings', [
            'name' => 'Second Client',
            'contact_number' => '+971 50 100 0004',
            'address' => 'Dubai Marina, Dubai',
            'service_id' => $service->id,
            'preferred_date' => $validDate,
            'preferred_time' => '2:00 PM',
            'total_amount' => 220.00,
        ])->assertStatus(422)->assertJsonValidationErrors(['preferred_date']);
    }

    public function test_items_per_page_setting_controls_default_pagination(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $client = Client::create([
            'name' => 'Repeat Client',
            'contact_number' => '+971 50 555 6666',
            'address' => 'Abu Dhabi',
        ]);
        $service = $this->createActiveService();

        for ($i = 0; $i < 7; $i++) {
            Booking::create([
                'client_id' => $client->id,
                'service_id' => $service->id,
                'preferred_date' => Carbon::now('Asia/Dubai')->addDays($i + 1)->toDateString(),
                'address' => 'Abu Dhabi',
                'status' => 'pending',
                'total_amount' => 220.00,
            ]);
        }

        $this->putJson('/api/settings', ['items_per_page' => '5'])->assertStatus(200);

        $bookingsRes = $this->getJson('/api/bookings');
        $bookingsRes->assertStatus(200)
            ->assertJsonPath('per_page', 5);
        $this->assertCount(5, $bookingsRes->json('data'));

        for ($i = 0; $i < 7; $i++) {
            Review::create([
                'name' => "Reviewer {$i}",
                'location' => 'Abu Dhabi',
                'stars' => 5,
                'body' => "Great cleaning service experience #{$i}",
                'status' => 'approved',
            ]);
        }

        $reviewsRes = $this->getJson('/api/admin/reviews?page=1');
        $reviewsRes->assertStatus(200)
            ->assertJsonPath('per_page', 5);
        $this->assertCount(5, $reviewsRes->json('data'));
    }

    public function test_configured_currency_applies_to_manual_payments_and_notification_emails(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $this->putJson('/api/settings', [
            'currency' => 'USD',
            'currency_symbol' => '$',
            'business_email' => 'ops@citimaids.ae',
        ])->assertStatus(200);

        Setting::updateOrCreate(
            ['key' => 'notification_preferences'],
            ['value' => json_encode(['email_new_booking' => true])]
        );

        $client = Client::create([
            'name' => 'Global Client',
            'contact_number' => '+971 50 321 7777',
            'address' => 'Dubai Marina',
        ]);
        $service = $this->createActiveService();
        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => Carbon::now('Asia/Dubai')->addDays(3)->toDateString(),
            'address' => 'Dubai Marina',
            'status' => 'pending',
            'total_amount' => 300.00,
        ]);

        $paymentRes = $this->postJson("/api/bookings/{$booking->id}/payment", [
            'amount' => 300.00,
            'payment_method' => 'cash',
        ]);
        $paymentRes->assertStatus(201)->assertJsonPath('payment.currency', 'USD');

        app(BookingNotificationService::class)->handleBookingCreated($booking);

        Mail::assertSent(SystemNotificationMail::class, function (SystemNotificationMail $mail) {
            return ($mail->metaItems['Total Rate'] ?? '') === '$300.00';
        });
    }
}
