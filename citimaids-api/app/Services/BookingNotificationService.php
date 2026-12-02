<?php

namespace App\Services;

use App\Mail\SystemNotificationMail;
use App\Models\Booking;
use App\Models\NotificationLog;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class BookingNotificationService
{
    public const DEFAULT_PREFERENCES = [
        'email_new_booking' => true,
        'email_status_change' => true,
        'email_booking_reminder' => false,
        'sms_new_booking' => false,
        'sms_status_change' => false,
        'daily_digest' => true,
        'weekly_report' => false,
        'notify_client_on_confirm' => true,
        'notify_client_on_complete' => true,
    ];

    /**
     * Load persisted notification preferences merged with defaults.
     *
     * @return array<string, bool>
     */
    public function getPreferences(): array
    {
        $raw = Setting::where('key', 'notification_preferences')->value('value');
        $decoded = is_string($raw) ? json_decode($raw, true) : null;

        if (! is_array($decoded)) {
            return self::DEFAULT_PREFERENCES;
        }

        $merged = [];
        foreach (self::DEFAULT_PREFERENCES as $key => $default) {
            $merged[$key] = array_key_exists($key, $decoded) ? (bool) $decoded[$key] : $default;
        }

        return $merged;
    }

    public function handleBookingCreated(Booking $booking): void
    {
        $booking->loadMissing(['client', 'service']);
        $prefs = $this->getPreferences();
        $ref = $this->formatReference($booking->id);
        $clientName = $booking->client?->name ?? 'Customer';
        $serviceName = $booking->service?->name ?? 'Cleaning Service';
        $statusLabel = $this->getStatusLabel($booking->status ?? 'pending');

        $meta = [
            'Reference' => $ref,
            'Client' => $clientName,
            'Contact' => $booking->client?->contact_number ?? '—',
            'Service' => $serviceName,
            'Preferred Date' => $booking->preferred_date ?: '—',
            'Address' => $booking->address ?: '—',
            'Status' => $statusLabel,
            'Total Rate' => $this->formatMoney((float) ($booking->total_amount ?? 0)),
        ];

        if ($prefs['email_new_booking']) {
            $this->sendEmail(
                event: 'email_new_booking',
                recipient: $this->getAdminEmail(),
                subject: "New Booking {$ref} — {$serviceName}",
                headline: "New Booking Submitted ({$ref})",
                bodyLines: [
                    "{$clientName} submitted a new booking request for {$serviceName}.",
                ],
                metaItems: $meta,
                badgeText: 'New Booking Alert',
                bookingId: $booking->id,
            );
        }

        if ($prefs['sms_new_booking']) {
            $this->sendSms(
                event: 'sms_new_booking',
                recipient: $this->getAdminPhone(),
                message: "CitiMaids Alert: New booking {$ref} from {$clientName} ({$serviceName}) on {$booking->preferred_date}.",
                bookingId: $booking->id,
            );
        }

        if ($booking->status === 'confirmed' && $prefs['notify_client_on_confirm']) {
            $this->notifyClientConfirmation($booking, $ref, $serviceName, $statusLabel);
        }
    }

    public function handleBookingStatusChanged(Booking $booking, string $previousStatus): void
    {
        if ($booking->status === $previousStatus) {
            return;
        }

        $booking->loadMissing(['client', 'service']);
        $prefs = $this->getPreferences();
        $ref = $this->formatReference($booking->id);
        $clientName = $booking->client?->name ?? 'Customer';
        $serviceName = $booking->service?->name ?? 'Cleaning Service';
        $prevLabel = $this->getStatusLabel($previousStatus);
        $nextLabel = $this->getStatusLabel($booking->status);

        $meta = [
            'Reference' => $ref,
            'Client' => $clientName,
            'Service' => $serviceName,
            'Preferred Date' => $booking->preferred_date ?: '—',
            'Previous Status' => $prevLabel,
            'New Status' => $nextLabel,
        ];

        if ($prefs['email_status_change']) {
            $this->sendEmail(
                event: 'email_status_change',
                recipient: $this->getAdminEmail(),
                subject: "Booking {$ref} Updated to {$nextLabel}",
                headline: "Booking {$ref} Status Changed",
                bodyLines: [
                    "Booking {$ref} for {$clientName} moved from {$prevLabel} to {$nextLabel}.",
                ],
                metaItems: $meta,
                badgeText: 'Status Update',
                bookingId: $booking->id,
            );
        }

        if ($prefs['sms_status_change']) {
            $this->sendSms(
                event: 'sms_status_change',
                recipient: $this->getAdminPhone(),
                message: "CitiMaids Update: Booking {$ref} changed from {$prevLabel} to {$nextLabel}.",
                bookingId: $booking->id,
            );
        }

        if ($booking->status === 'confirmed' && $prefs['notify_client_on_confirm']) {
            $this->notifyClientConfirmation($booking, $ref, $serviceName, $nextLabel);
        }

        if ($booking->status === 'completed' && $prefs['notify_client_on_complete']) {
            $this->notifyClientCompletion($booking, $ref, $serviceName, $nextLabel);
        }
    }

    public function sendUpcomingReminders(bool $force = false): int
    {
        $prefs = $this->getPreferences();
        if (! $force && ! $prefs['email_booking_reminder']) {
            return 0;
        }

        $tomorrow = Carbon::tomorrow($this->getTimezone())->toDateString();
        $bookings = Booking::with(['client', 'service'])
            ->whereDate('preferred_date', $tomorrow)
            ->whereIn('status', ['pending', 'confirmed'])
            ->get();

        $lines = $bookings->isEmpty()
            ? ["No upcoming bookings scheduled for tomorrow ({$tomorrow})."]
            : $bookings->map(function (Booking $b) {
                $ref = $this->formatReference($b->id);
                $client = $b->client?->name ?? 'Client';
                $svc = $b->service?->name ?? 'Cleaning';

                return "• {$ref}: {$client} — {$svc} ({$b->address})";
            })->all();

        $this->sendEmail(
            event: 'email_booking_reminder',
            recipient: $this->getAdminEmail(),
            subject: "Upcoming Booking Reminders ({$tomorrow}) — {$bookings->count()} scheduled",
            headline: "Tomorrow's Booking Reminders ({$tomorrow})",
            bodyLines: $lines,
            metaItems: [
                'Scheduled Date' => $tomorrow,
                'Total Jobs' => (string) $bookings->count(),
            ],
            badgeText: 'Upcoming Reminders',
        );

        return $bookings->count();
    }

    public function sendDigest(string $period = 'daily', bool $force = false): int
    {
        $prefs = $this->getPreferences();
        $isWeekly = $period === 'weekly';
        $prefKey = $isWeekly ? 'weekly_report' : 'daily_digest';

        if (! $force && ! $prefs[$prefKey]) {
            return 0;
        }

        $now = Carbon::now($this->getTimezone());
        $start = $isWeekly ? $now->copy()->subDays(6)->startOfDay() : $now->copy()->startOfDay();
        $end = $now->copy()->endOfDay();

        $bookingsCount = Booking::whereBetween('created_at', [$start, $end])->count();
        $completedCount = Booking::where('status', 'completed')
            ->whereBetween('updated_at', [$start, $end])
            ->count();
        $revenue = (float) Payment::where('status', 'paid')
            ->whereBetween('updated_at', [$start, $end])
            ->sum('amount');

        $title = $isWeekly ? 'Weekly Performance Report' : 'Daily Summary Digest';
        $windowLabel = $isWeekly
            ? $start->format('M j').' – '.$end->format('M j, Y')
            : $now->format('M j, Y');

        $this->sendEmail(
            event: $prefKey,
            recipient: $this->getAdminEmail(),
            subject: "CitiMaids {$title} ({$windowLabel})",
            headline: "{$title} — {$windowLabel}",
            bodyLines: [
                "Here is your {$period} operational summary for {$this->getBusinessName()}.",
            ],
            metaItems: [
                'Period' => $windowLabel,
                'New Bookings' => (string) $bookingsCount,
                'Completed Jobs' => (string) $completedCount,
                'Collected Revenue' => $this->formatMoney($revenue),
            ],
            badgeText: $title,
        );

        return 1;
    }

    public function sendTestNotification(?string $recipient = null): NotificationLog
    {
        $to = $recipient ?: $this->getAdminEmail();
        $prefs = $this->getPreferences();
        $enabledCount = count(array_filter($prefs));

        return $this->sendEmail(
            event: 'test_notification',
            recipient: $to,
            subject: 'CitiMaids Notification Settings Test',
            headline: 'Notification System Active',
            bodyLines: [
                'This test message confirms your CitiMaids notification delivery and audit log are working.',
                "{$enabledCount} of 9 notification preferences are currently enabled.",
            ],
            metaItems: [
                'Recipient' => $to,
                'Mail Driver' => (string) config('mail.default', 'log'),
                'Enabled Rules' => "{$enabledCount} / 9",
            ],
            badgeText: 'Test Notification',
        );
    }

    /**
     * Dispatch a one-time two-factor login verification code without storing the raw code in NotificationLog.
     */
    public function sendSecurityVerificationCode(User $user, string $code): NotificationLog
    {
        return $this->sendEmail(
            event: 'two_factor_login_code',
            recipient: $user->email,
            subject: 'Your CitiMaids Login Verification Code',
            headline: 'Two-Factor Verification Code',
            bodyLines: [
                "Use the verification code {$code} to finish signing in to your CitiMaids Admin Portal account.",
                'This code expires in 10 minutes. If you did not attempt to sign in, change your password immediately.',
            ],
            metaItems: [
                'Account' => $user->email,
                'Verification Code' => $code,
                'Expires In' => '10 minutes',
            ],
            badgeText: 'Security Verification',
            logMessage: "A 6-digit two-factor verification code was dispatched to {$user->email} (expires in 10 minutes).",
        );
    }

    private function notifyClientConfirmation(
        Booking $booking,
        string $ref,
        string $serviceName,
        string $statusLabel
    ): void {
        $clientEmail = $booking->client?->email;
        if (empty($clientEmail) || ! filter_var($clientEmail, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $clientName = $booking->client?->name ?? 'Valued Client';
        $this->sendEmail(
            event: 'notify_client_on_confirm',
            recipient: $clientEmail,
            subject: "Booking Confirmed ({$ref}) — {$this->getBusinessName()}",
            headline: "Your Booking Is {$statusLabel}",
            bodyLines: [
                "Hi {$clientName},",
                "Your appointment for {$serviceName} ({$ref}) has been {$statusLabel}. Our team looks forward to serving you.",
            ],
            metaItems: [
                'Reference' => $ref,
                'Service' => $serviceName,
                'Date' => $booking->preferred_date ?: 'To be confirmed',
                'Time' => $booking->preferred_time ?: 'Scheduled slot',
                'Address' => $booking->address ?: '—',
                'Total Rate' => $this->formatMoney((float) ($booking->total_amount ?? 0)),
            ],
            badgeText: 'Booking Confirmed',
            bookingId: $booking->id,
        );
    }

    private function notifyClientCompletion(
        Booking $booking,
        string $ref,
        string $serviceName,
        string $statusLabel
    ): void {
        $clientEmail = $booking->client?->email;
        if (empty($clientEmail) || ! filter_var($clientEmail, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $clientName = $booking->client?->name ?? 'Valued Client';
        $this->sendEmail(
            event: 'notify_client_on_complete',
            recipient: $clientEmail,
            subject: "Service Completed ({$ref}) — Thank You for Choosing {$this->getBusinessName()}",
            headline: "Service {$statusLabel} ({$ref})",
            bodyLines: [
                "Hi {$clientName},",
                "Your {$serviceName} appointment ({$ref}) has been marked as {$statusLabel}. Thank you for choosing {$this->getBusinessName()}!",
            ],
            metaItems: [
                'Reference' => $ref,
                'Service' => $serviceName,
                'Date' => $booking->preferred_date ?: '—',
                'Amount' => $this->formatMoney((float) ($booking->total_amount ?? 0)),
            ],
            badgeText: 'Service Completed',
            bookingId: $booking->id,
        );
    }

    /**
     * @param  array<int, string>  $bodyLines
     * @param  array<string, string>  $metaItems
     */
    private function sendEmail(
        string $event,
        string $recipient,
        string $subject,
        string $headline,
        array $bodyLines,
        array $metaItems = [],
        string $badgeText = 'Notification',
        ?int $bookingId = null,
        ?string $logMessage = null,
    ): NotificationLog {
        $status = 'sent';
        $errorMessage = null;

        try {
            Mail::to($recipient)->send(new SystemNotificationMail(
                subjectLine: $subject,
                headline: $headline,
                bodyLines: $bodyLines,
                metaItems: $metaItems,
                badgeText: $badgeText,
                businessName: $this->getBusinessName(),
            ));
        } catch (\Throwable $e) {
            $status = 'failed';
            $errorMessage = $e->getMessage();
            Log::warning("CitiMaids email notification failed [{$event}]: {$e->getMessage()}");
        }

        return NotificationLog::create([
            'booking_id' => $bookingId,
            'event' => $event,
            'channel' => 'email',
            'recipient' => $recipient,
            'subject' => $subject,
            'message' => $logMessage ?? implode(' ', $bodyLines),
            'status' => $status,
            'error_message' => $errorMessage,
        ]);
    }

    private function sendSms(
        string $event,
        string $recipient,
        string $message,
        ?int $bookingId = null,
    ): NotificationLog {
        $status = 'logged';
        $errorMessage = null;
        $webhookUrl = config('services.sms.webhook_url');

        if (! empty($webhookUrl)) {
            try {
                $response = Http::timeout(5)->post((string) $webhookUrl, [
                    'to' => $recipient,
                    'message' => $message,
                    'event' => $event,
                ]);
                $status = $response->successful() ? 'sent' : 'failed';
                if (! $response->successful()) {
                    $errorMessage = "SMS gateway HTTP {$response->status()}";
                }
            } catch (\Throwable $e) {
                $status = 'failed';
                $errorMessage = $e->getMessage();
                Log::warning("CitiMaids SMS notification failed [{$event}]: {$e->getMessage()}");
            }
        } else {
            Log::info("[CitiMaids SMS:{$event}] To {$recipient}: {$message}");
        }

        return NotificationLog::create([
            'booking_id' => $bookingId,
            'event' => $event,
            'channel' => 'sms',
            'recipient' => $recipient,
            'subject' => 'SMS Notification',
            'message' => $message,
            'status' => $status,
            'error_message' => $errorMessage,
        ]);
    }

    private function getBusinessName(): string
    {
        return Setting::where('key', 'business_name')->value('value') ?: 'CitiMaids Cleaning Services';
    }

    private function getAdminEmail(): string
    {
        $configured = Setting::where('key', 'business_email')->value('value');
        if ($configured && filter_var($configured, FILTER_VALIDATE_EMAIL)) {
            return $configured;
        }

        return (string) config('mail.from.address', 'info@citi-maids.com');
    }

    private function getAdminPhone(): string
    {
        return Setting::where('key', 'contact_number')->value('value') ?: '+971 52 634 9461';
    }

    private function getTimezone(): string
    {
        return Setting::where('key', 'timezone')->value('value') ?: 'Asia/Dubai';
    }

    private function formatMoney(float $amount): string
    {
        $code = strtoupper((string) (Setting::where('key', 'currency')->value('value') ?: 'AED'));
        $defaultSymbol = match ($code) {
            'USD' => '$',
            'PHP' => '₱',
            default => 'AED',
        };
        $symbol = (string) (Setting::where('key', 'currency_symbol')->value('value') ?: $defaultSymbol);
        $formatted = number_format($amount, 2);

        return in_array($symbol, ['$', '₱'], true) ? "{$symbol}{$formatted}" : "{$symbol} {$formatted}";
    }

    private function getStatusLabel(string $status): string
    {
        $raw = Setting::where('key', 'booking_statuses')->value('value');
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            foreach ($decoded as $item) {
                if (is_array($item) && ($item['key'] ?? null) === $status && ! empty($item['label'])) {
                    return (string) $item['label'];
                }
            }
        }

        return ucfirst($status);
    }

    private function formatReference(int $bookingId): string
    {
        return 'CM-'.str_pad((string) $bookingId, 5, '0', STR_PAD_LEFT);
    }
}
