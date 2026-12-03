<?php

namespace App\Console\Commands;

use App\Services\BookingNotificationService;
use Illuminate\Console\Command;

class SendScheduledNotifications extends Command
{
    protected $signature = 'citimaids:notifications {type=reminders : reminders, daily_digest, or weekly_report} {--force : Send even if preference toggle is disabled}';

    protected $description = 'Send scheduled CitiMaids booking reminders, daily digests, or weekly reports according to admin notification settings.';

    public function handle(BookingNotificationService $notifications): int
    {
        $type = (string) $this->argument('type');
        $force = (bool) $this->option('force');

        $count = match ($type) {
            'reminders' => $notifications->sendUpcomingReminders($force),
            'daily_digest' => $notifications->sendDigest('daily', $force),
            'weekly_report' => $notifications->sendDigest('weekly', $force),
            default => -1,
        };

        if ($count < 0) {
            $this->error("Unknown notification type: {$type}");

            return self::FAILURE;
        }

        $this->info("Processed {$type} ({$count} item(s)).");

        return self::SUCCESS;
    }
}
