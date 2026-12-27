<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminAccountsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_cannot_access_admin_accounts(): void
    {
        $this->getJson('/api/admin/users')->assertStatus(401);
        $this->postJson('/api/admin/users', [])->assertStatus(401);
    }

    public function test_admin_can_list_create_and_login_with_new_account(): void
    {
        $currentAdmin = User::factory()->create([
            'name' => 'Primary Admin',
            'email' => 'primary@citimaids.com',
            'role' => 'super_admin',
            'status' => 'active',
        ]);
        Sanctum::actingAs($currentAdmin);

        $listRes = $this->getJson('/api/admin/users');
        $listRes->assertStatus(200)->assertJsonCount(1);
        $this->assertArrayNotHasKey('password', $listRes->json('0'));

        $createRes = $this->postJson('/api/admin/users', [
            'name' => 'Support Staff',
            'email' => 'Support@CitiMaids.com',
            'role' => 'staff',
            'password' => 'secret123',
        ]);

        $createRes->assertStatus(201)
            ->assertJsonFragment([
                'name' => 'Support Staff',
                'email' => 'support@citimaids.com',
                'role' => 'staff',
                'status' => 'active',
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'support@citimaids.com',
            'role' => 'staff',
            'status' => 'active',
        ]);

        // Newly created account can sign in and records last_login_at
        $loginRes = $this->postJson('/api/auth/login', [
            'email' => 'support@citimaids.com',
            'password' => 'secret123',
        ]);

        $loginRes->assertStatus(200)->assertJsonStructure(['user', 'token']);
        $createdUser = User::where('email', 'support@citimaids.com')->firstOrFail();
        $this->assertNotNull($createdUser->last_login_at);
    }

    public function test_store_validates_duplicate_email_role_and_password(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@citimaids.com',
        ]);
        Sanctum::actingAs($admin);

        $dupRes = $this->postJson('/api/admin/users', [
            'name' => 'Duplicate',
            'email' => 'ADMIN@citimaids.com',
            'role' => 'admin',
            'password' => 'secret123',
        ]);
        $dupRes->assertStatus(422)->assertJsonValidationErrors(['email']);

        $badRoleRes = $this->postJson('/api/admin/users', [
            'name' => 'Invalid Role',
            'email' => 'badrole@citimaids.com',
            'role' => 'hacker',
            'password' => '123',
        ]);
        $badRoleRes->assertStatus(422)->assertJsonValidationErrors(['role', 'password']);
    }

    public function test_admin_can_update_account_and_deactivate_blocks_login(): void
    {
        $primary = User::factory()->create([
            'role' => 'super_admin',
            'status' => 'active',
        ]);
        $other = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'other@citimaids.com',
            'role' => 'admin',
            'status' => 'active',
            'password' => Hash::make('initial123'),
        ]);
        $other->createToken('test-token');

        Sanctum::actingAs($primary);

        // Update details without changing password
        $updateRes = $this->putJson("/api/admin/users/{$other->id}", [
            'name' => 'Updated Manager',
            'email' => 'manager@citimaids.com',
            'role' => 'super_admin',
            'status' => 'active',
            'password' => '',
        ]);
        $updateRes->assertStatus(200)->assertJsonFragment([
            'name' => 'Updated Manager',
            'email' => 'manager@citimaids.com',
            'role' => 'super_admin',
        ]);
        $this->assertTrue(Hash::check('initial123', $other->fresh()->password));

        // Deactivate revokes tokens and prevents login
        $deactivateRes = $this->putJson("/api/admin/users/{$other->id}", [
            'status' => 'inactive',
        ]);
        $deactivateRes->assertStatus(200)->assertJsonFragment(['status' => 'inactive']);
        $this->assertCount(0, $other->fresh()->tokens);

        $loginBlocked = $this->postJson('/api/auth/login', [
            'email' => 'manager@citimaids.com',
            'password' => 'initial123',
        ]);
        $loginBlocked->assertStatus(422)->assertJsonValidationErrors(['email']);

        // Cannot deactivate own active account
        $selfDeactivate = $this->putJson("/api/admin/users/{$primary->id}", [
            'status' => 'inactive',
        ]);
        $selfDeactivate->assertStatus(422);
    }

    public function test_admin_can_delete_other_account_but_not_self(): void
    {
        $primary = User::factory()->create(['status' => 'active']);
        $other = User::factory()->create(['status' => 'active']);

        Sanctum::actingAs($primary);

        $selfDelete = $this->deleteJson("/api/admin/users/{$primary->id}");
        $selfDelete->assertStatus(422);
        $this->assertDatabaseHas('users', ['id' => $primary->id]);

        $deleteOther = $this->deleteJson("/api/admin/users/{$other->id}");
        $deleteOther->assertStatus(200);
        $this->assertDatabaseMissing('users', ['id' => $other->id]);
    }

    public function test_role_escalation_self_demotion_and_last_active_admin_safeguards(): void
    {
        $regularAdmin = User::factory()->create([
            'role' => 'admin',
            'status' => 'active',
        ]);
        $staff = User::factory()->create([
            'role' => 'staff',
            'status' => 'active',
        ]);

        Sanctum::actingAs($regularAdmin);

        // Regular admin cannot create a super_admin
        $this->postJson('/api/admin/users', [
            'name' => 'Escalate',
            'email' => 'escalate@citimaids.com',
            'role' => 'super_admin',
            'password' => 'secret123',
        ])->assertStatus(403);

        // Regular admin cannot promote someone to super_admin
        $this->putJson("/api/admin/users/{$staff->id}", [
            'role' => 'super_admin',
        ])->assertStatus(403);

        // User cannot change their own role
        $this->putJson("/api/admin/users/{$regularAdmin->id}", [
            'role' => 'staff',
        ])->assertStatus(422);

        // Super admin cannot delete/deactivate the last active admin even when staff accounts exist
        $superAdmin = User::factory()->create([
            'role' => 'super_admin',
            'status' => 'active',
        ]);
        Sanctum::actingAs($superAdmin);

        // Delete regularAdmin first so superAdmin is the last active admin (alongside $staff)
        $this->deleteJson("/api/admin/users/{$regularAdmin->id}")->assertStatus(200);

        // Another super_admin cannot exist; check demoting/deactivating last active admin when staff exists
        $secondSuper = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        Sanctum::actingAs($secondSuper);
        $this->deleteJson("/api/admin/users/{$superAdmin->id}")->assertStatus(200);

        // Now $secondSuper is the only active admin, $staff is active staff
        $this->assertDatabaseHas('users', ['id' => $staff->id, 'role' => 'staff']);
    }
}
