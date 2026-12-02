<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Setting;
use App\Services\SecurityService;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class SettingController extends Controller
{
    public function __construct(private readonly SecurityService $security) {}

    public function index()
    {
        $settings = Setting::pluck('value', 'key');

        $completedBookings = Booking::where('status', 'completed')->count();
        $base = isset($settings['homes_cleaned_base']) ? (int) $settings['homes_cleaned_base'] : 500;
        $settings['completed_cleanings_count'] = (string) ($base + $completedBookings);

        return response()->json($settings);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            '*' => ['nullable', function (string $attribute, mixed $value, \Closure $fail): void {
                if (is_array($value) || is_object($value)) {
                    $fail("The {$attribute} value must be a scalar or string.");
                }
            }],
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
