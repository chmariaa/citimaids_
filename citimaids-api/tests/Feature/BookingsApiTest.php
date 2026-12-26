<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_search_bookings_by_formatted_id_and_details(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $client = Client::create([
            'name' => 'Sarah Ahmed',
            'contact_number' => '0501234567',
            'email' => 'sarah@example.com',
            'address' => 'Abu Dhabi Corniche',
        ]);

        $service = Service::create([
            'name' => 'Carpet Cleaning',
            'category' => 'residential',
            'description' => 'Deep carpet shampoo and steam clean',
            'base_price' => 300.00,
            'status' => 'active',
            'display_order' => 1,
        ]);

        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => '2026-09-04',
            'preferred_time' => 'Morning (08:00 - 12:00)',
            'address' => 'Villa 14, Al Khalidiya',
            'status' => 'confirmed',
            'total_amount' => 300.00,
            'payment_status' => 'unpaid',
            'payment_method' => 'Cash on Completion',
        ]);

        // Search by formatted ID: '#00' . id or '#0014'
        $formattedId = '#'.str_pad((string) $booking->id, 4, '0', STR_PAD_LEFT);
        $response = $this->getJson("/api/bookings?search={$formattedId}");
        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals($booking->id, $data[0]['id']);

        // Search by service name
        $serviceResponse = $this->getJson('/api/bookings?search=Carpet');
        $serviceResponse->assertStatus(200);
        $serviceData = $serviceResponse->json('data');
        $this->assertCount(1, $serviceData);
        $this->assertEquals($booking->id, $serviceData[0]['id']);

        // Search by client phone
        $phoneResponse = $this->getJson('/api/bookings?search=0501234567');
        $phoneResponse->assertStatus(200);
        $phoneData = $phoneResponse->json('data');
        $this->assertCount(1, $phoneData);
        $this->assertEquals($booking->id, $phoneData[0]['id']);
    }

    public function test_public_booking_ignores_spoofed_price_and_status(): void
    {
        $service = Service::create([
            'name' => 'Home Cleaning',
            'category' => 'residential',
            'description' => 'Standard home cleaning',
            'base_price' => 40.00,
            'status' => 'active',
            'display_order' => 1,
        ]);

        $response = $this->postJson('/api/bookings', [
            'name' => 'Attacker User',
            'contact_number' => '+971 50 999 0001',
            'email' => 'attacker@example.com',
            'address' => 'Al Reem Island, Abu Dhabi',
            'city' => 'Abu Dhabi',
            'service_id' => $service->id,
            'preferred_date' => now('Asia/Dubai')->addDays(3)->toDateString(),
            'preferred_time' => 'Morning (08:00 - 12:00)',
            'property_type' => 'Apartment',
            'rooms' => '2',
            'rates' => 0,
            'total_amount' => 0,
            'status' => 'completed',
        ]);

        $response->assertStatus(201);
        $booking = $response->json('booking');

        // 2-bedroom apartment = 3.5 hrs * 40 AED = 140 AED; status forced to pending
        $this->assertEquals('pending', $booking['status']);
        $this->assertEquals(140.00, (float) $booking['total_amount']);
        $this->assertEquals(140.00, (float) $booking['payment']['amount']);
    }

    public function test_admin_booking_can_still_set_custom_price_and_status(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Sanctum::actingAs($admin);

        $service = Service::create([
            'name' => 'Home Cleaning',
            'category' => 'residential',
            'description' => 'Standard home cleaning',
            'base_price' => 40.00,
            'status' => 'active',
            'display_order' => 1,
        ]);

        $response = $this->postJson('/api/bookings', [
            'name' => 'VIP Client',
            'contact_number' => '+971 50 888 0002',
            'address' => 'Saadiyat Island, Abu Dhabi',
            'service_id' => $service->id,
            'preferred_date' => now('Asia/Dubai')->addDays(3)->toDateString(),
            'total_amount' => 500.00,
            'status' => 'confirmed',
        ]);

        $response->assertStatus(201);
        $booking = $response->json('booking');
        $this->assertEquals('confirmed', $booking['status']);
        $this->assertEquals(500.00, (float) $booking['total_amount']);
    }

    public function test_public_booking_does_not_overwrite_existing_client_via_email_or_phone(): void
    {
        $victim = Client::create([
            'name' => 'Victim Client',
            'contact_number' => '+971 50 777 1111',
            'email' => 'victim@example.com',
            'address' => 'Al Reem Island, Abu Dhabi',
        ]);

        $service = Service::create([
            'name' => 'Home Cleaning',
            'category' => 'residential',
            'description' => 'Standard home cleaning',
            'base_price' => 40.00,
            'status' => 'active',
            'display_order' => 1,
        ]);

        // Different phone, same email -> must not match or overwrite victim
        $resByEmail = $this->postJson('/api/bookings', [
            'name' => 'Spoofer Name',
            'contact_number' => '+971 50 777 2222',
            'email' => 'victim@example.com',
            'address' => 'Dubai Marina, Dubai',
            'city' => 'Dubai',
            'service_id' => $service->id,
            'preferred_date' => now('Asia/Dubai')->addDays(4)->toDateString(),
            'preferred_time' => '10:00 AM',
        ]);
        $resByEmail->assertStatus(201);
        $this->assertNotEquals($victim->id, $resByEmail->json('booking.client_id'));

        // Same phone, different name/email/address -> must not overwrite victim PII
        $resByPhone = $this->postJson('/api/bookings', [
            'name' => 'Overwritten Name',
            'contact_number' => '+971 50 777 1111',
            'email' => 'hacker@example.com',
            'address' => 'Sharjah',
            'city' => 'Sharjah',
            'service_id' => $service->id,
            'preferred_date' => now('Asia/Dubai')->addDays(4)->toDateString(),
            'preferred_time' => '10:00 AM',
        ]);
        $resByPhone->assertStatus(201);
        $this->assertEquals($victim->id, $resByPhone->json('booking.client_id'));

        $victim->refresh();
        $this->assertEquals('Victim Client', $victim->name);
        $this->assertEquals('victim@example.com', $victim->email);
        $this->assertEquals('Al Reem Island, Abu Dhabi', $victim->address);
    }
}
