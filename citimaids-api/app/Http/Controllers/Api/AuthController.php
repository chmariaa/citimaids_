<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoginHistory;
use App\Models\Setting;
use App\Models\User;
use App\Services\BookingNotificationService;
use App\Services\SecurityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function __construct(
        private readonly SecurityService $security,
        private readonly BookingNotificationService $notifications,
    ) {}

    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $email = strtolower(trim((string) $request->input('email')));
        $user = User::where('email', $email)->first()
            ?? User::where('email', $request->input('email'))->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            $this->security->recordLoginAttempt($request, $email, $user, 'failed', 'Invalid credentials');

            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if (($user->status ?? 'active') !== 'active') {
            $this->security->recordLoginAttempt($request, $user->email, $user, 'failed', 'Inactive account');

            throw ValidationException::withMessages([
                'email' => ['This admin account is inactive. Please contact an administrator.'],
            ]);
        }

        if ($user->two_factor_enabled) {
            $challenge = $this->issueTwoFactorChallenge($user);

            return response()->json([
                'two_factor_required' => true,
                'challenge_token' => $challenge['challenge_token'],
                'email' => $this->maskEmail($user->email),
                'message' => $challenge['delivery_failed']
                    ? 'Verification email could not be delivered. Enter a backup recovery code to sign in.'
                    : 'A 6-digit verification code has been sent to your email.',
            ]);
        }

        return $this->completeLogin($request, $user);
    }

    public function verifyTwoFactor(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'challenge_token' => 'required|string',
            'code' => 'required|string|max:32',
        ]);

        $tokenHash = hash('sha256', $validated['challenge_token']);
        $user = User::where('two_factor_challenge_token', $tokenHash)->first();

        if (! $user || ! $user->two_factor_enabled) {
            throw ValidationException::withMessages([
                'code' => ['This verification session is invalid or expired. Please sign in again.'],
            ]);
        }

        if (($user->status ?? 'active') !== 'active') {
            $this->security->recordLoginAttempt($request, $user->email, $user, 'failed', 'Inactive account');

            throw ValidationException::withMessages([
                'code' => ['This admin account is inactive. Please contact an administrator.'],
            ]);
        }

        if (! $user->two_factor_expires_at || $user->two_factor_expires_at->isPast()) {
            $this->security->recordLoginAttempt($request, $user->email, $user, 'failed', 'Expired 2FA code');

            throw ValidationException::withMessages([
                'code' => ['Your verification code has expired. Request a new code or sign in again.'],
            ]);
        }

        $candidate = $this->security->normalizeCode($validated['code']);
        $verifiedWithOtp = $candidate !== ''
            && $user->two_factor_code
            && Hash::check($candidate, $user->two_factor_code);

        $recoveryHashes = is_array($user->two_factor_recovery_codes) ? $user->two_factor_recovery_codes : [];
        $candidateHash = $candidate !== '' ? hash('sha256', $candidate) : '';
        $matchedRecovery = $candidateHash !== '' && in_array($candidateHash, $recoveryHashes, true);

        if (! $verifiedWithOtp && ! $matchedRecovery) {
            $this->security->recordLoginAttempt($request, $user->email, $user, 'failed', 'Invalid 2FA verification code');

            throw ValidationException::withMessages([
                'code' => ['The verification code or backup code is invalid.'],
            ]);
        }

        if ($matchedRecovery) {
            $user->two_factor_recovery_codes = array_values(
                array_filter($recoveryHashes, fn (string $storedHash): bool => $storedHash !== $candidateHash)
            );
        }

        $user->two_factor_code = null;
        $user->two_factor_expires_at = null;
        $user->two_factor_challenge_token = null;
        $user->save();

        return $this->completeLogin($request, $user);
    }

    public function resendTwoFactor(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'challenge_token' => 'required|string',
        ]);

        $tokenHash = hash('sha256', $validated['challenge_token']);
        $user = User::where('two_factor_challenge_token', $tokenHash)->first();

        if (! $user || ! $user->two_factor_enabled) {
            throw ValidationException::withMessages([
                'code' => ['This verification session is invalid or expired. Please sign in again.'],
            ]);
        }

        $challenge = $this->issueTwoFactorChallenge($user, $validated['challenge_token']);

        return response()->json([
            'message' => $challenge['delivery_failed']
                ? 'Verification email could not be delivered. Use a backup recovery code or contact an administrator.'
                : 'A new 6-digit verification code has been sent to your email.',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json(['message' => 'Logged out successfully.']);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $user = $request->user();

        if (in_array($user->role, ['super_admin', 'admin'], true)) {
            PersonalAccessToken::query()->delete();

            return response()->json(['message' => 'All active admin sessions have been terminated.']);
        }

        $user->tokens()->delete();

        return response()->json(['message' => 'All your active sessions have been terminated.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }

    public function security(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'session_timeout_minutes' => $this->security->getSessionTimeoutMinutes(),
            'active_sessions_count' => $this->security->getActiveSessionsCount($user),
            'recovery_codes_remaining' => count($user->two_factor_recovery_codes ?? []),
        ]);
    }

    public function updateSecurity(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'two_factor_enabled' => ['required', 'boolean'],
            'session_timeout_minutes' => ['required', 'integer', Rule::in(SecurityService::VALID_TIMEOUT_MINUTES)],
        ]);

        $user = $request->user();
        $wasEnabled = (bool) $user->two_factor_enabled;
        $nextEnabled = (bool) $validated['two_factor_enabled'];
        $recoveryCodes = null;

        if (! $wasEnabled && $nextEnabled) {
            $generated = $this->security->generateRecoveryCodes();
            $user->two_factor_recovery_codes = $generated['hashed'];
            $recoveryCodes = $generated['plain'];
        } elseif ($wasEnabled && ! $nextEnabled) {
            $user->two_factor_recovery_codes = null;
            $user->two_factor_code = null;
            $user->two_factor_expires_at = null;
            $user->two_factor_challenge_token = null;
        }

        $user->two_factor_enabled = $nextEnabled;
        $user->save();

        $isAdminRole = in_array($user->role, ['super_admin', 'admin'], true);
        $timeoutMinutes = $this->security->getSessionTimeoutMinutes();

        if ($isAdminRole) {
            $timeoutMinutes = (int) $validated['session_timeout_minutes'];
            Setting::updateOrCreate(
                ['key' => 'session_timeout_minutes'],
                ['value' => (string) $timeoutMinutes]
            );

            $currentToken = $user->currentAccessToken();
            $activeTokenId = ($currentToken instanceof PersonalAccessToken && $currentToken->exists)
                ? $currentToken->getKey()
                : null;
            $this->security->syncTokensTimeout($timeoutMinutes, is_int($activeTokenId) ? $activeTokenId : null);
        }

        return response()->json([
            'message' => 'Security settings saved.',
            'user' => $user->fresh(),
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'session_timeout_minutes' => $timeoutMinutes,
            'active_sessions_count' => $this->security->getActiveSessionsCount($user),
            'recovery_codes_remaining' => count($user->two_factor_recovery_codes ?? []),
            'recovery_codes' => $recoveryCodes,
        ]);
    }

    public function regenerateRecoveryCodes(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->two_factor_enabled) {
            return response()->json([
                'message' => 'Enable Two-Factor Authentication before generating backup recovery codes.',
            ], 422);
        }

        $generated = $this->security->generateRecoveryCodes();
        $user->two_factor_recovery_codes = $generated['hashed'];
        $user->save();

        return response()->json([
            'message' => 'New backup recovery codes generated.',
            'recovery_codes' => $generated['plain'],
            'recovery_codes_remaining' => count($generated['hashed']),
        ]);
    }

    public function loginHistory(Request $request): JsonResponse
    {
        $user = $request->user();
        $canMonitorAll = in_array($user->role, ['super_admin', 'admin'], true);

        $query = LoginHistory::with('user:id,name,email,role');

        if (! $canMonitorAll) {
            $email = strtolower($user->email);
            $query->where(function ($q) use ($user, $email): void {
                $q->where('user_id', $user->id)
                    ->orWhere('email', $email);
            });
        }

        $history = $query->latest('created_at')->orderByDesc('id')->limit(25)->get();

        return response()->json($history);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email,'.$user->id,
        ]);

        $user->update($validated);

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => $user->fresh(),
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->validate([
            'current_password' => 'required|string',
            'new_password' => 'required|string|min:6',
        ]);

        if (! Hash::check($request->current_password, $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password entered is incorrect.'],
            ]);
        }

        $user->update([
            'password' => Hash::make($request->new_password),
        ]);

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }

    private function completeLogin(Request $request, User $user): JsonResponse
    {
        $user->forceFill(['last_login_at' => now()])->save();
        $this->security->recordLoginAttempt($request, $user->email, $user, 'success');

        $timeoutMinutes = $this->security->getSessionTimeoutMinutes();
        $expiresAt = $timeoutMinutes > 0 ? now()->addMinutes($timeoutMinutes) : null;
        $token = $user->createToken('citimaids-admin', ['*'], $expiresAt)->plainTextToken;

        return response()->json([
            'user' => $user->fresh(),
            'token' => $token,
        ]);
    }

    /**
     * @return array{challenge_token: string, delivery_failed: bool}
     */
    private function issueTwoFactorChallenge(User $user, ?string $existingChallengeToken = null): array
    {
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $plainChallengeToken = $existingChallengeToken ?? bin2hex(random_bytes(32));

        $user->forceFill([
            'two_factor_code' => Hash::make($code),
            'two_factor_expires_at' => now()->addMinutes(10),
            'two_factor_challenge_token' => hash('sha256', $plainChallengeToken),
        ])->save();

        $mailLog = $this->notifications->sendSecurityVerificationCode($user, $code);

        return [
            'challenge_token' => $plainChallengeToken,
            'delivery_failed' => $mailLog->status === 'failed',
        ];
    }

    private function maskEmail(string $email): string
    {
        if (! str_contains($email, '@')) {
            return $email;
        }

        [$local, $domain] = explode('@', $email, 2);
        $prefix = substr($local, 0, min(2, strlen($local)));

        return $prefix.'***@'.$domain;
    }
}
