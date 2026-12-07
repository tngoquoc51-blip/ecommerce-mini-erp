<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AuthPortalTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(string $email, ?string $role, string $type = 'staff'): User
    {
        $user = User::create(['name' => $email, 'email' => $email, 'password' => 'secret123', 'is_active' => true]);
        $user->forceFill(['user_type' => $type])->save();

        if ($role) {
            DB::table('roles')->updateOrInsert(['code' => $role], ['name' => $role]);
            DB::table('user_branch_roles')->insert([
                'user_id' => $user->id, 'branch_id' => null, 'role_id' => DB::table('roles')->where('code', $role)->value('id'),
            ]);
        }

        return $user;
    }

    private function login(string $portal, string $email, string $password = 'secret123')
    {
        return $this->postJson('/api/v1/auth/login', ['portal' => $portal, 'email' => $email, 'password' => $password]);
    }

    public function test_cashier_can_use_staff_portal_but_not_admin_portal(): void
    {
        $this->makeUser('thungan@test.vn', 'cashier');

        $this->login('staff', 'thungan@test.vn')->assertOk()->assertJsonStructure(['token', 'user']);
        $this->login('admin', 'thungan@test.vn')->assertStatus(403)->assertJsonPath('code', 'WRONG_PORTAL');
    }

    public function test_owner_can_use_admin_portal(): void
    {
        $this->makeUser('chu@test.vn', 'owner');

        $this->login('admin', 'chu@test.vn')->assertOk();
    }

    public function test_customer_is_limited_to_customer_portal(): void
    {
        $this->makeUser('khach@test.vn', null, 'customer');

        $this->login('customer', 'khach@test.vn')->assertOk();
        $this->login('staff', 'khach@test.vn')->assertStatus(403);
    }

    public function test_account_locks_after_five_wrong_passwords(): void
    {
        $this->makeUser('khoa@test.vn', 'cashier');

        for ($i = 0; $i < 5; $i++) {
            $this->login('staff', 'khoa@test.vn', 'sai-mat-khau')->assertStatus(422);
        }

        // Dù đúng mật khẩu, vẫn bị khóa tạm
        $this->login('staff', 'khoa@test.vn')->assertStatus(423)->assertJsonPath('code', 'ACCOUNT_LOCKED');
    }

    public function test_customer_token_cannot_call_staff_endpoints(): void
    {
        $this->makeUser('khach2@test.vn', null, 'customer');
        $token = $this->login('customer', 'khach2@test.vn')->json('token');

        $this->withToken($token)->getJson('/api/v1/products')->assertStatus(403);
        $this->withToken($token)->getJson('/api/v1/account/summary')->assertOk();
    }

    public function test_register_creates_customer_account(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Khách Mới', 'email' => 'moi@test.vn', 'phone' => '0912345678',
            'password' => 'matkhau123', 'password_confirmation' => 'matkhau123',
        ])->assertStatus(201)->assertJsonPath('user.user_type', 'customer');

        $this->assertDatabaseHas('customers', ['phone' => '0912345678']);
    }

    public function test_staff_cannot_create_users(): void
    {
        $this->makeUser('nv@test.vn', 'cashier');
        $token = $this->login('staff', 'nv@test.vn')->json('token');

        $this->withToken($token)->getJson('/api/v1/users')->assertStatus(403);
    }
}