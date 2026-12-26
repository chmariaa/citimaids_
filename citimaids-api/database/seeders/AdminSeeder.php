<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $password = (string) env('ADMIN_PASSWORD', '');
        if ($password === '') {
            throw new \RuntimeException(
                'ADMIN_PASSWORD must be set in .env before running AdminSeeder.'
            );
        }

        $email = (string) env('ADMIN_EMAIL', 'admin@citimaids.com');

        User::updateOrCreate(
            ['email' => $email],
            [
                'name' => 'Admin',
                'password' => $password,
                'role' => 'admin',
                'status' => 'active',
            ]
        );
    }
}
