<?php

namespace App\Services;

use App\Models\LoginHistory;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\PersonalAccessToken;

class SecurityService
{
    public const VALID_TIMEOUT_MINUTES = [0, 15, 30, 60, 120, 480];

    public const DEFAULT_TIMEOUT_MINUTES = 60;

    public function getSessionTimeoutMinutes(): int
    {
        $raw = Setting::where('key', 'session_timeout_minutes')->value('value');
        if ($raw === null || $raw === '' || ! is_numeric($raw)) {
            return self::DEFAULT_TIMEOUT_MINUTES;
        }

        $minutes = (int) $raw;

        return $minutes >= 0 ? $minutes : self::DEFAULT_TIMEOUT_MINUTES;
    }

    /**
     * Align active Sanctum token expiration timestamps with the configured inactivity timeout.
     */
    public function syncTokensTimeout(int $timeoutMinutes, ?int $activeTokenId = null): void
    {
        if ($timeoutMinutes <= 0) {
            PersonalAccessToken::query()->whereNotNull('expires_at')->update(['expires_at' => null]);

            return;
        }

        if ($activeTokenId !== null) {
            PersonalAccessToken::whereKey($activeTokenId)->update([
                'expires_at' => now()->addMinutes($timeoutMinutes),
            ]);
        }

        PersonalAccessToken::query()
            ->when($activeTokenId !== null, fn ($q) => $q->where('id', '!=', $activeTokenId))
            ->get()
            ->each(function (PersonalAccessToken $token) use ($timeoutMinutes): void {
                $anchor = $token->last_used_at ?? $token->created_at ?? now();
                $token->forceFill([
                    'expires_at' => Carbon::parse($anchor)->addMinutes($timeoutMinutes),
                ])->save();
            });
    }

    public function getActiveSessionsCount(User $user): int
    {
        $query = PersonalAccessToken::query()->where(function ($q): void {
            $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
        });

        if (! in_array($user->role, ['super_admin', 'admin'], true)) {
            $query->where('tokenable_type', User::class)->where('tokenable_id', $user->id);
        }

        return $query->count();
    }

    /**
     * Generate human-readable backup recovery codes alongside SHA-256 hashes for storage.
     *
     * @return array{plain: array<int, string>, hashed: array<int, string>}
     */
    public function generateRecoveryCodes(int $count = 6): array
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $maxIndex = strlen($alphabet) - 1;
        $plain = [];
        $hashed = [];

        for ($i = 0; $i < $count; $i++) {
            $raw = '';
            for ($c = 0; $c < 8; $c++) {
                $raw .= $alphabet[random_int(0, $maxIndex)];
            }
            $formatted = substr($raw, 0, 4).'-'.substr($raw, 4, 4);
            $plain[] = $formatted;
            $hashed[] = hash('sha256', $raw);
        }

        return [
            'plain' => $plain,
            'hashed' => $hashed,
        ];
    }

    public function normalizeCode(string $code): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', trim($code)) ?? '');
    }

    public function recordLoginAttempt(
        Request $request,
        string $email,
        ?User $user,
        string $status,
        ?string $failureReason = null,
    ): LoginHistory {
        $userAgent = $request->userAgent();

        return LoginHistory::create([
            'user_id' => $user?->id,
            'email' => strtolower(trim($email)),
            'device' => LoginHistory::parseDevice($userAgent),
            'user_agent' => $userAgent,
            'ip_address' => $request->ip(),
            'status' => $status,
            'failure_reason' => $failureReason,
        ]);
    }
}
