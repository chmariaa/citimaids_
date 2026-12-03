<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@citimaids.com'],
            [
                'name' => 'Admin',
                'password' => env('ADMIN_PASSWORD', 'Citimaids@admin!$123'),
                'role' => 'admin',
                'status' => 'active',
            ]
        );
    }
}
