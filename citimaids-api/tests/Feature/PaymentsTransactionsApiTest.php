<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Service;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentsTransactionsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_refund_endpoint_is_removed_for_incoming_only_ledger(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $client = Client::create([
            'name' => 'Tracking Client',
            'contact_number' => '+971500001111',
            'address' => 'Abu Dhabi',
        ]);

        $service = Service::create([
            'name' => 'Villa Cleaning',
            'category' => 'residential',
            'base_price' => 500.00,
            'status' => 'active',
        ]);

        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => '2026-12-30',
            'address' => 'Abu Dhabi',
            'status' => 'confirmed',
            'total_amount' => 500.00,
            'payment_status' => 'paid',
        ]);

        $payment = Payment::create([
            'booking_id' => $booking->id,
            'client_id' => $client->id,
            'amount' => 500.00,
            'currency' => 'AED',
            'payment_method' => 'cash',
            'status' => 'paid',
            'reference_number' => 'PAY-TEST-0001',
        ]);

        $this->postJson("/api/payments/{$payment->id}/refund", [
            'amount' => 150,
        ])->assertStatus(404);
    }

    public function test_create_for_booking_is_idempotent_and_unique_index_prevents_duplicates(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $client = Client::create([
            'name' => 'Invoice Client',
            'contact_number' => '+971500002222',
            'address' => 'Dubai',
        ]);

        $service = Service::create([
            'name' => 'Apartment Cleaning',
            'category' => 'residential',
            'base_price' => 200.00,
            'status' => 'active',
        ]);

        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => '2026-12-30',
            'address' => 'Dubai',
            'status' => 'confirmed',
            'total_amount' => 200.00,
            'payment_status' => 'unpaid',
        ]);

        $first = $this->postJson("/api/bookings/{$booking->id}/payment", [
            'amount' => 200,
            'payment_method' => 'cash',
        ]);
        $first->assertStatus(201);

        $second = $this->postJson("/api/bookings/{$booking->id}/payment", [
            'amount' => 200,
            'payment_method' => 'cash',
        ]);
        $second->assertStatus(200)
            ->assertJsonPath('payment.id', $first->json('payment.id'));

        $this->assertEquals(1, Payment::where('booking_id', $booking->id)->count());

        // Direct DB duplicate insert must violate the unique booking_id constraint
        $this->expectException(QueryException::class);
        Payment::create([
            'booking_id' => $booking->id,
            'client_id' => $client->id,
            'amount' => 200.00,
            'currency' => 'AED',
            'payment_method' => 'cash',
            'status' => 'unpaid',
            'reference_number' => 'PAY-DUP-0002',
        ]);
    }
}
