<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('citimaids:notifications reminders')
    ->dailyAt('08:00')
    ->timezone('Asia/Dubai');

Schedule::command('citimaids:notifications daily_digest')
    ->dailyAt('20:00')
    ->timezone('Asia/Dubai');

Schedule::command('citimaids:notifications weekly_report')
    ->weeklyOn(1, '08:00')
    ->timezone('Asia/Dubai');
