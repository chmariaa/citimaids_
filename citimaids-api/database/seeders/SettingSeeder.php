<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            'business_name' => 'CitiMaids Cleaning Services',
            'contact_number' => '+971 52 634 9461',
            'additional_number' => '+971 58 175 3958',
            'business_email' => 'info@citi-maids.com',
            'additional_email' => 'citimaidsuae@gmail.com',
            'business_address' => 'Aljazeera Tower, Room 45, Hamdan St, Abu Dhabi, UAE',
            'facebook_url' => 'https://web.facebook.com/people/CitiMaids-Cleaning-Services/61550129471847/',
            'tiktok_url' => 'https://www.tiktok.com/@citimaids?_t=8pO7VCQjaUy&_r=1',
            'description' => 'Luxury residential, commercial, and maintenance services tailored across Abu Dhabi.',
            'operating_hours_weekdays' => 'Monday – Saturday: 7:00 AM – 9:00 PM',
            'operating_hours_sunday' => 'Sunday: 8:00 AM – 6:00 PM',
            'response_time' => 'under 15 minutes',
            'homes_cleaned_base' => '500',
            'booking_time_slots' => '8:00 AM, 10:00 AM, 12:00 PM, 2:00 PM, 4:00 PM, 6:00 PM',
            'booking_statuses' => json_encode([
                ['key' => 'pending', 'label' => 'Pending', 'color' => '#f59e0b', 'description' => 'Awaiting admin review'],
                ['key' => 'confirmed', 'label' => 'Confirmed', 'color' => '#3b82f6', 'description' => 'Booking is confirmed'],
                ['key' => 'completed', 'label' => 'Completed', 'color' => '#10b981', 'description' => 'Service has been completed'],
                ['key' => 'cancelled', 'label' => 'Cancelled', 'color' => '#ef4444', 'description' => 'Booking was cancelled'],
            ]),
            'notification_preferences' => json_encode([
                'email_new_booking' => true,
                'email_status_change' => true,
                'email_booking_reminder' => false,
                'sms_new_booking' => false,
                'sms_status_change' => false,
                'daily_digest' => true,
                'weekly_report' => false,
                'notify_client_on_confirm' => true,
                'notify_client_on_complete' => true,
            ]),
            'active_cities' => 'Abu Dhabi, Dubai, Sharjah',
            'booking_form_fields' => json_encode([
                ['id' => 'full_name', 'label' => 'Full Name', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'contact_number', 'label' => 'Contact Number', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'email', 'label' => 'Email Address', 'required' => false, 'enabled' => true, 'locked' => false],
                ['id' => 'service', 'label' => 'Service Selection', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'preferred_date', 'label' => 'Preferred Date', 'required' => true, 'enabled' => true, 'locked' => true],
                ['id' => 'preferred_time', 'label' => 'Preferred Time', 'required' => true, 'enabled' => true, 'locked' => false, 'enabledLocked' => true],
                ['id' => 'address', 'label' => 'Service Address', 'required' => true, 'enabled' => true, 'locked' => false],
                ['id' => 'notes', 'label' => 'Special Notes / Instructions', 'required' => false, 'enabled' => true, 'locked' => false],
                ['id' => 'number_of_rooms', 'label' => 'Number of Rooms', 'required' => false, 'enabled' => false, 'locked' => false],
                ['id' => 'promo_code', 'label' => 'Promo Code', 'required' => false, 'enabled' => false, 'locked' => false],
            ]),
            'session_timeout_minutes' => '60',
            'timezone' => 'Asia/Dubai',
            'language' => 'en',
            'currency' => 'AED',
            'currency_symbol' => 'AED',
            'date_format' => 'MMM DD, YYYY',
            'time_format' => '12h',
            'items_per_page' => '10',
            'maintenance_mode' => 'false',
            'allow_registrations' => 'true',
            'max_bookings_per_day' => '20',
            'advance_booking_days' => '60',
            'min_advance_hours' => '2',
        ];

        foreach ($settings as $key => $value) {
            Setting::updateOrCreate(['key' => $key], ['value' => $value]);
        }
    }
}
