<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Setting;
use App\Services\SecurityService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;

class SettingController extends Controller
{
    private const PUBLIC_KEYS = [
        'business_name',
        'contact_number',
        'additional_number',
        'business_email',
        'additional_email',
        'business_address',
        'facebook_url',
        'tiktok_url',
        'description',
        'operating_hours_weekdays',
        'operating_hours_sunday',
        'response_time',
        'homes_cleaned_base',
        'booking_time_slots',
        'booking_statuses',
        'active_cities',
        'booking_form_fields',
        'timezone',
        'language',
        'currency',
        'currency_symbol',
        'date_format',
        'time_format',
        'items_per_page',
        'maintenance_mode',
        'allow_registrations',
        'max_bookings_per_day',
        'advance_booking_days',
        'min_advance_hours',
    ];

    private const ADMIN_ONLY_KEYS = [
        'notification_preferences',
        'session_timeout_minutes',
    ];

    public function __construct(private readonly SecurityService $security) {}

    public function index(Request $request)
    {
        $allowedKeys = $request->user('sanctum') !== null
            ? array_merge(self::PUBLIC_KEYS, self::ADMIN_ONLY_KEYS)
            : self::PUBLIC_KEYS;

        $settings = Setting::whereIn('key', $allowedKeys)->pluck('value', 'key');

        $completedBookings = Booking::where('status', 'completed')->count();
        $base = isset($settings['homes_cleaned_base']) ? (int) $settings['homes_cleaned_base'] : 500;
        $settings['completed_cleanings_count'] = (string) ($base + $completedBookings);

        return response()->json($settings);
    }

    public function update(Request $request)
    {
        $writableKeys = array_merge(self::PUBLIC_KEYS, self::ADMIN_ONLY_KEYS);
        $unknownKeys = array_diff(array_keys($request->all()), $writableKeys);

        if (! empty($unknownKeys)) {
            return response()->json([
                'message' => 'Unknown setting key(s): '.implode(', ', $unknownKeys),
                'errors' => ['settings' => ['One or more setting keys are not allowed.']],
            ], 422);
        }

        $data = $request->validate([
            'business_name' => 'sometimes|nullable|string|max:255',
            'contact_number' => 'sometimes|nullable|string|max:50',
            'additional_number' => 'sometimes|nullable|string|max:50',
            'business_email' => 'sometimes|nullable|email|max:255',
            'additional_email' => 'sometimes|nullable|email|max:255',
            'business_address' => 'sometimes|nullable|string|max:500',
            'facebook_url' => 'sometimes|nullable|url|max:500',
            'tiktok_url' => 'sometimes|nullable|url|max:500',
            'description' => 'sometimes|nullable|string|max:2000',
            'operating_hours_weekdays' => 'sometimes|nullable|string|max:255',
            'operating_hours_sunday' => 'sometimes|nullable|string|max:255',
            'response_time' => 'sometimes|nullable|string|max:100',
            'homes_cleaned_base' => 'sometimes|nullable|integer|min:0|max:1000000',
            'booking_time_slots' => 'sometimes|nullable|string|max:2000',
            'booking_statuses' => 'sometimes|nullable|json',
            'active_cities' => 'sometimes|nullable|string|max:1000',
            'booking_form_fields' => 'sometimes|nullable|json',
            'notification_preferences' => 'sometimes|nullable|json',
            'session_timeout_minutes' => ['sometimes', 'nullable', 'integer', Rule::in(SecurityService::VALID_TIMEOUT_MINUTES)],
            'timezone' => 'sometimes|nullable|string|max:100',
            'language' => 'sometimes|nullable|string|in:en,ar,tl',
            'currency' => 'sometimes|nullable|string|max:10',
            'currency_symbol' => 'sometimes|nullable|string|max:10',
            'date_format' => 'sometimes|nullable|string|max:50',
            'time_format' => 'sometimes|nullable|string|in:12h,24h',
            'items_per_page' => 'sometimes|nullable|integer|min:1|max:100',
            'maintenance_mode' => ['sometimes', 'nullable', function (string $attr, mixed $val, \Closure $fail): void {
                if (! is_bool($val) && ! in_array((string) $val, ['true', 'false', '1', '0', ''], true)) {
                    $fail("The {$attr} field must be a boolean.");
                }
            }],
            'allow_registrations' => ['sometimes', 'nullable', function (string $attr, mixed $val, \Closure $fail): void {
                if (! is_bool($val) && ! in_array((string) $val, ['true', 'false', '1', '0', ''], true)) {
                    $fail("The {$attr} field must be a boolean.");
                }
            }],
            'max_bookings_per_day' => 'sometimes|nullable|integer|min:0|max:1000',
            'advance_booking_days' => 'sometimes|nullable|integer|min:0|max:365',
            'min_advance_hours' => 'sometimes|nullable|integer|min:0|max:720',
        ]);

        foreach ($data as $key => $value) {
            $normalized = is_bool($value)
                ? ($value ? 'true' : 'false')
                : ($value === null ? null : (string) $value);

            Setting::updateOrCreate(['key' => $key], ['value' => $normalized]);
        }

        if (array_key_exists('session_timeout_minutes', $data) && is_numeric($data['session_timeout_minutes'])) {
            $currentToken = $request->user()?->currentAccessToken();
            $activeTokenId = ($currentToken instanceof PersonalAccessToken && $currentToken->exists)
                ? $currentToken->getKey()
                : null;
            $this->security->syncTokensTimeout((int) $data['session_timeout_minutes'], is_int($activeTokenId) ? $activeTokenId : null);
        }

        return response()->json(['message' => 'Settings saved.']);
    }
}
