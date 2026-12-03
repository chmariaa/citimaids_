<?php

namespace Tests\Feature;

use App\Mail\SystemNotificationMail;
use App\Models\Booking;
use App\Models\Client;
use App\Models\NotificationLog;
use App\Models\Service;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_booking_respects_saved_notification_preferences(): void
    {
        Mail::fake();

        Setting::updateOrCreate(
            ['key' => 'business_email'],
            ['value' => 'dispatch@citimaids.ae']
        );
        Setting::updateOrCreate(
            ['key' => 'notification_preferences'],
            ['value' => json_encode([
                'email_new_booking' => true,
                'email_status_change' => false,
                'email_booking_reminder' => false,
                'sms_new_booking' => true,
                'sms_status_change' => false,
                'daily_digest' => false,
                'weekly_report' => false,
                'notify_client_on_confirm' => true,
                'notify_client_on_complete' => true,
            ])]
        );

        $service = Service::create([
            'name' => 'Apartment Cleaning',
            'category' => 'residential',
            'description' => 'Full apartment clean',
            'base_price' => 250.00,
            'status' => 'active',
            'display_order' => 1,
        ]);

        $response = $this->postJson('/api/bookings', [
            'name' => 'Layla Hassan',
            'contact_number' => '+971 50 111 2233',
            'email' => 'layla@example.com',
            'address' => 'Dubai Marina, Dubai',
            'service_id' => $service->id,
            'preferred_date' => now('Asia/Dubai')->addDays(5)->toDateString(),
            'preferred_time' => '10:00 AM',
            'total_amount' => 250.00,
        ]);

        $response->assertStatus(201);

        Mail::assertSent(SystemNotificationMail::class, function (SystemNotificationMail $mail) {
            return $mail->hasTo('dispatch@citimaids.ae')
                && str_contains($mail->subjectLine, 'New Booking');
        });

        $this->assertDatabaseHas('notification_logs', [
            'event' => 'email_new_booking',
            'channel' => 'email',
            'recipient' => 'dispatch@citimaids.ae',
            'status' => 'sent',
        ]);
        $this->assertDatabaseHas('notification_logs', [
            'event' => 'sms_new_booking',
            'channel' => 'sms',
            'status' => 'logged',
        ]);

        // Turning off email_new_booking prevents further email notifications
        Mail::fake();
        Setting::updateOrCreate(
            ['key' => 'notification_preferences'],
            ['value' => json_encode(['email_new_booking' => false, 'sms_new_booking' => false])]
        );

        $this->postJson('/api/bookings', [
            'name' => 'Omar Tariq',
            'contact_number' => '+971 50 999 8877',
            'email' => 'omar@example.com',
            'address' => 'Al Reem Island, Abu Dhabi',
            'service_id' => $service->id,
            'preferred_date' => now('Asia/Dubai')->addDays(6)->toDateString(),
            'preferred_time' => '2:00 PM',
            'total_amount' => 250.00,
        ])->assertStatus(201);

        Mail::assertNothingSent();
    }

    public function test_status_update_triggers_admin_and_client_notifications(): void
    {
        Mail::fake();

        $admin = User::factory()->create();
        Sanctum::actingAs($admin);

        Setting::updateOrCreate(['key' => 'business_email'], ['value' => 'ops@citimaids.ae']);
        Setting::updateOrCreate(
            ['key' => 'notification_preferences'],
            ['value' => json_encode([
                'email_status_change' => true,
                'sms_status_change' => true,
                'notify_client_on_confirm' => true,
                'notify_client_on_complete' => true,
            ])]
        );

        $client = Client::create([
            'name' => 'Amira Saeed',
            'contact_number' => '+971 52 555 0101',
            'email' => 'amira@example.com',
            'address' => 'Saadiyat Island, Abu Dhabi',
        ]);

        $service = Service::create([
            'name' => 'Deep Cleaning',
            'category' => 'specialized',
            'base_price' => 450.00,
            'status' => 'active',
            'display_order' => 1,
        ]);

        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => '2026-12-15',
            'address' => 'Villa 7, Saadiyat Island',
            'status' => 'pending',
            'total_amount' => 450.00,
        ]);

        $this->patchJson("/api/bookings/{$booking->id}/status", [
            'status' => 'confirmed',
        ])->assertStatus(200);

        Mail::assertSent(SystemNotificationMail::class, fn ($m) => $m->hasTo('ops@citimaids.ae'));
        Mail::assertSent(SystemNotificationMail::class, fn ($m) => $m->hasTo('amira@example.com'));

        $this->assertDatabaseHas('notification_logs', [
            'booking_id' => $booking->id,
            'event' => 'notify_client_on_confirm',
            'recipient' => 'amira@example.com',
        ]);

        $this->putJson("/api/bookings/{$booking->id}", [
            'name' => $client->name,
            'contact_number' => $client->contact_number,
            'email' => $client->email,
            'service_id' => $service->id,
            'preferred_date' => '2026-12-15',
            'address' => $booking->address,
            'status' => 'completed',
        ])->assertStatus(200);

        $this->assertDatabaseHas('notification_logs', [
            'booking_id' => $booking->id,
            'event' => 'notify_client_on_complete',
            'recipient' => 'amira@example.com',
        ]);
    }

    public function test_admin_can_fetch_notification_logs_and_send_test_notification(): void
    {
        Mail::fake();

        $this->getJson('/api/admin/notifications/logs')->assertStatus(401);
        $this->postJson('/api/admin/notifications/test')->assertStatus(401);

        $admin = User::factory()->create();
        Sanctum::actingAs($admin);

        Setting::updateOrCreate(['key' => 'business_email'], ['value' => 'alerts@citimaids.ae']);

        $testRes = $this->postJson('/api/admin/notifications/test');
        $testRes->assertStatus(201)
            ->assertJsonPath('log.event', 'test_notification')
            ->assertJsonPath('log.recipient', 'alerts@citimaids.ae');

        Mail::assertSent(SystemNotificationMail::class, fn ($m) => $m->hasTo('alerts@citimaids.ae'));

        $logsRes = $this->getJson('/api/admin/notifications/logs');
        $logsRes->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, NotificationLog::count());
    }
}
