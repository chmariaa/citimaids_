<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardReportsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_returns_empty_and_null_instead_of_fabricated_metrics(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        // Even with active services present, no bookings/reviews means zero revenue, empty demand, null satisfaction
        Service::create([
            'name' => 'Home Cleaning',
            'category' => 'residential',
            'base_price' => 100.00,
            'status' => 'active',
        ]);

        $res = $this->getJson('/api/dashboard/stats');
        $res->assertStatus(200)
            ->assertJsonPath('stats.total_revenue', 0)
            ->assertJsonPath('stats.pipeline_revenue', 0)
            ->assertJsonPath('stats.customer_satisfaction', null)
            ->assertJsonCount(0, 'demand_distribution');
    }

    public function test_dashboard_revenue_sums_paid_incoming_ledger(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $client = Client::create([
            'name' => 'Ledger Client',
            'contact_number' => '+971500003333',
            'address' => 'Dubai Marina, Dubai',
        ]);

        $service = Service::create([
            'name' => 'Deep Cleaning',
            'category' => 'specialized',
            'base_price' => 500.00,
            'status' => 'active',
        ]);

        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => '2026-12-30',
            'address' => 'Dubai Marina, Dubai',
            'status' => 'completed',
            'total_amount' => 500.00,
            'payment_status' => 'paid',
        ]);

        Payment::create([
            'booking_id' => $booking->id,
            'client_id' => $client->id,
            'amount' => 350.00,
            'currency' => 'AED',
            'payment_method' => 'cash',
            'status' => 'paid',
            'reference_number' => 'PAY-DASH-0001',
        ]);

        $res = $this->getJson('/api/dashboard/stats');
        $res->assertStatus(200)
            ->assertJsonPath('stats.total_revenue', 350);
    }

    public function test_reports_endpoints_run_cleanly_on_sqlite(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);

        $this->getJson('/api/reports/overview')->assertStatus(200);
        $this->getJson('/api/reports/bookings')->assertStatus(200);
        $this->getJson('/api/reports/clients')->assertStatus(200);
        $this->getJson('/api/reports/revenue')->assertStatus(200);
    }
}
