<?php

namespace Tests\Feature;

use App\Mail\SystemNotificationMail;
use App\Models\NotificationLog;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecuritySettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_save_security_settings_and_receive_recovery_codes(): void
    {
        $admin = User::factory()->create([
            'role' => 'super_admin',
            'status' => 'active',
            'two_factor_enabled' => false,
        ]);

        $tokenResult = $admin->createToken('citimaids-admin');
        $plainToken = $tokenResult->plainTextToken;

        $response = $this->withToken($plainToken)->putJson('/api/auth/security', [
            'two_factor_enabled' => true,
            'session_timeout_minutes' => 30,
        ]);

        $response->assertStatus(200)
            ->assertJsonFragment([
                'two_factor_enabled' => true,
                'session_timeout_minutes' => 30,
                'recovery_codes_remaining' => 6,
            ]);

        $recoveryCodes = $response->json('recovery_codes');
        $this->assertIsArray($recoveryCodes);
        $this->assertCount(6, $recoveryCodes);
        $this->assertArrayNotHasKey('two_factor_recovery_codes', $response->json('user'));
        $this->assertArrayNotHasKey('two_factor_code', $response->json('user'));

        $this->assertSame('30', Setting::where('key', 'session_timeout_minutes')->value('value'));
        $this->assertTrue((bool) $admin->fresh()->two_factor_enabled);
        $this->assertNotNull($tokenResult->accessToken->fresh()->expires_at);
    }

    public function test_two_factor_login_dispatches_otp_and_accepts_otp_or_recovery_code(): void
    {
        Mail::fake();

        $admin = User::factory()->create([
            'email' => 'security@citimaids.com',
            'password' => Hash::make('secret123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        Sanctum::actingAs($admin);
        $secRes = $this->putJson('/api/auth/security', [
            'two_factor_enabled' => true,
            'session_timeout_minutes' => 60,
        ]);
        $secRes->assertStatus(200);
        $recoveryCodes = $secRes->json('recovery_codes');

        // Login with password triggers 2FA challenge without returning a bearer token
        $loginRes = $this->withHeaders([
            'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
        ])->postJson('/api/auth/login', [
            'email' => 'security@citimaids.com',
            'password' => 'secret123',
        ]);

        $loginRes->assertStatus(200)
            ->assertJson([
                'two_factor_required' => true,
            ]);
        $this->assertArrayNotHasKey('token', $loginRes->json());
        $challengeToken = $loginRes->json('challenge_token');
        $this->assertNotEmpty($challengeToken);

        $capturedCode = null;
        Mail::assertSent(SystemNotificationMail::class, function (SystemNotificationMail $mail) use ($admin, &$capturedCode) {
            $capturedCode = $mail->metaItems['Verification Code'] ?? null;

            return $mail->hasTo($admin->email) && ! empty($capturedCode);
        });

        // Raw OTP must not appear in NotificationLog
        $log = NotificationLog::where('event', 'two_factor_login_code')->firstOrFail();
        $this->assertStringNotContainsString((string) $capturedCode, (string) $log->message);

        // Wrong code fails and logs failed attempt
        $this->postJson('/api/auth/two-factor/verify', [
            'challenge_token' => $challengeToken,
            'code' => '000000',
        ])->assertStatus(422);

        $this->assertDatabaseHas('login_histories', [
            'email' => 'security@citimaids.com',
            'status' => 'failed',
            'failure_reason' => 'Invalid 2FA verification code',
        ]);

        // Valid OTP completes login and records success login history
        $verifyRes = $this->withHeaders([
            'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
        ])->postJson('/api/auth/two-factor/verify', [
            'challenge_token' => $challengeToken,
            'code' => $capturedCode,
        ]);

        $verifyRes->assertStatus(200)->assertJsonStructure(['user', 'token']);
        $this->assertDatabaseHas('login_histories', [
            'user_id' => $admin->id,
            'device' => 'Chrome on Windows',
            'status' => 'success',
        ]);

        // Single-use backup recovery code works on subsequent challenge
        $secondLoginRes = $this->postJson('/api/auth/login', [
            'email' => 'security@citimaids.com',
            'password' => 'secret123',
        ]);
        $secondChallenge = $secondLoginRes->json('challenge_token');

        $recoveryVerify = $this->postJson('/api/auth/two-factor/verify', [
            'challenge_token' => $secondChallenge,
            'code' => $recoveryCodes[0],
        ]);
        $recoveryVerify->assertStatus(200)->assertJsonStructure(['user', 'token']);
        $this->assertCount(5, $admin->fresh()->two_factor_recovery_codes);
    }

    public function test_session_timeout_rejects_expired_tokens_and_logout_all_revokes_sanctum_tokens(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $otherAdmin = User::factory()->create(['role' => 'admin', 'status' => 'active']);

        Setting::updateOrCreate(['key' => 'session_timeout_minutes'], ['value' => '15']);

        $expiredToken = $superAdmin->createToken('expired', ['*'], now()->subMinute());
        $this->withToken($expiredToken->plainTextToken)
            ->getJson('/api/auth/security')
            ->assertStatus(401);

        $activeToken1 = $superAdmin->createToken('active-1', ['*'], now()->addMinutes(15));
        $activeToken2 = $otherAdmin->createToken('active-2', ['*'], now()->addMinutes(15));

        // Force Logout All revokes all active Sanctum tokens
        $this->withToken($activeToken1->plainTextToken)
            ->postJson('/api/auth/logout-all')
            ->assertStatus(200);

        $this->assertSame(0, PersonalAccessToken::count());

        $this->app['auth']->forgetGuards();
        $this->withToken($activeToken2->plainTextToken)
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_login_history_tracks_all_accounts_for_admins_and_scopes_staff(): void
    {
        $admin = User::factory()->create([
            'name' => 'Lead Admin',
            'email' => 'history@citimaids.com',
            'password' => Hash::make('correct-pass'),
            'role' => 'admin',
            'status' => 'active',
        ]);
        $staff = User::factory()->create([
            'name' => 'Desk Staff',
            'email' => 'staff@citimaids.com',
            'password' => Hash::make('staff-pass'),
            'role' => 'staff',
            'status' => 'active',
        ]);

        // Failed login attempt against admin email
        $this->withHeaders([
            'User-Agent' => 'Mozilla/5.0 (Linux; Android 14) Chrome/128.0.0.0',
        ])->postJson('/api/auth/login', [
            'email' => 'history@citimaids.com',
            'password' => 'wrong-pass',
        ])->assertStatus(422);

        // Successful admin login
        $adminLogin = $this->withHeaders([
            'User-Agent' => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605.1.15',
        ])->postJson('/api/auth/login', [
            'email' => 'history@citimaids.com',
            'password' => 'correct-pass',
        ])->assertStatus(200);

        // Successful staff login
        $staffLogin = $this->withHeaders([
            'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/131.0',
        ])->postJson('/api/auth/login', [
            'email' => 'staff@citimaids.com',
            'password' => 'staff-pass',
        ])->assertStatus(200);

        // Admin sees all 3 entries with account info
        $adminHistory = $this->withToken($adminLogin->json('token'))
            ->getJson('/api/auth/login-history');
        $adminHistory->assertStatus(200)->assertJsonCount(3);

        $rows = $adminHistory->json();
        $this->assertSame('staff@citimaids.com', $rows[0]['email']);
        $this->assertSame('Desk Staff', $rows[0]['user']['name']);
        $this->assertSame('Firefox on Windows', $rows[0]['device']);
        $this->assertSame('Safari on macOS', $rows[1]['device']);
        $this->assertSame('success', $rows[1]['status']);
        $this->assertSame('Chrome on Android', $rows[2]['device']);
        $this->assertSame('failed', $rows[2]['status']);
        $this->assertSame('Invalid credentials', $rows[2]['failure_reason']);

        // Staff sees only their own account entries
        $this->app['auth']->forgetGuards();
        $staffHistory = $this->withToken($staffLogin->json('token'))
            ->getJson('/api/auth/login-history');
        $staffHistory->assertStatus(200)->assertJsonCount(1);
        $this->assertSame($staff->id, $staffHistory->json('0.user_id'));
    }

    public function test_staff_cannot_modify_global_settings_or_manage_admins_and_2fa_verify_is_throttled(): void
    {
        $staff = User::factory()->create([
            'role' => 'staff',
            'status' => 'active',
            'two_factor_enabled' => false,
        ]);

        Setting::updateOrCreate(['key' => 'session_timeout_minutes'], ['value' => '60']);

        Sanctum::actingAs($staff);

        // Staff is blocked from global settings, admin accounts, and admin notification endpoints
        $this->putJson('/api/settings', ['business_name' => 'Hijacked'])->assertStatus(403);
        $this->getJson('/api/admin/users')->assertStatus(403);
        $this->postJson('/api/admin/users', [
            'name' => 'Rogue',
            'email' => 'rogue@citimaids.com',
            'role' => 'super_admin',
            'password' => 'secret123',
        ])->assertStatus(403);
        $this->getJson('/api/admin/notifications/logs')->assertStatus(403);
        $this->postJson('/api/admin/notifications/test')->assertStatus(403);

        // Staff may update their own 2FA toggle, while global session timeout stays unchanged
        $secRes = $this->putJson('/api/auth/security', [
            'two_factor_enabled' => true,
            'session_timeout_minutes' => 15,
        ]);
        $secRes->assertStatus(200)
            ->assertJsonPath('two_factor_enabled', true)
            ->assertJsonPath('session_timeout_minutes', 60);

        $this->assertTrue((bool) $staff->fresh()->two_factor_enabled);
        $this->assertSame('60', Setting::where('key', 'session_timeout_minutes')->value('value'));

        // Public 2FA verification endpoint enforces rate limiting
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/auth/two-factor/verify', [
                'challenge_token' => 'invalid-token',
                'code' => '000000',
            ])->assertStatus(422);
        }

        $this->postJson('/api/auth/two-factor/verify', [
            'challenge_token' => 'invalid-token',
            'code' => '000000',
        ])->assertStatus(429);
    }
}
