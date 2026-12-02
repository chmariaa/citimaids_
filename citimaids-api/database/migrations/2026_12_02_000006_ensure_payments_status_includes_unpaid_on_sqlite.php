<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'sqlite' || ! Schema::hasTable('payments')) {
            return;
        }

        Schema::disableForeignKeyConstraints();
        try {
            Schema::table('payments', function (Blueprint $table): void {
                $table->enum('status', ['pending', 'paid', 'unpaid', 'failed', 'refunded', 'expired'])
                    ->default('pending')
                    ->change();
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite' || ! Schema::hasTable('payments')) {
            return;
        }

        Schema::disableForeignKeyConstraints();
        try {
            Schema::table('payments', function (Blueprint $table): void {
                $table->enum('status', ['pending', 'paid', 'failed', 'refunded', 'expired'])
                    ->default('pending')
                    ->change();
            });
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }
};
