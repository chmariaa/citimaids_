<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('payments')) {
            return;
        }

        if (! Schema::hasColumn('payments', 'refunded_amount')) {
            Schema::table('payments', function (Blueprint $table): void {
                $table->decimal('refunded_amount', 10, 2)->default(0)->after('amount');
            });
        }

        $driver = DB::getDriverName();

        if ($driver === 'pgsql') {
            DB::statement('ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check');
            DB::statement("ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('pending', 'paid', 'unpaid', 'failed', 'partially_refunded', 'refunded', 'expired'))");

            if (Schema::hasTable('bookings')) {
                DB::statement('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check');
                DB::statement("ALTER TABLE bookings ADD CONSTRAINT bookings_payment_status_check CHECK (payment_status IN ('unpaid', 'partial', 'paid', 'partially_refunded', 'refunded'))");
            }
        } elseif ($driver === 'mysql') {
            DB::statement("ALTER TABLE payments MODIFY COLUMN status ENUM('pending', 'paid', 'unpaid', 'failed', 'partially_refunded', 'refunded', 'expired') NOT NULL DEFAULT 'pending'");

            if (Schema::hasTable('bookings')) {
                DB::statement("ALTER TABLE bookings MODIFY COLUMN payment_status ENUM('unpaid', 'partial', 'paid', 'partially_refunded', 'refunded') NOT NULL DEFAULT 'unpaid'");
            }
        } elseif ($driver === 'sqlite') {
            Schema::disableForeignKeyConstraints();
            try {
                Schema::table('payments', function (Blueprint $table): void {
                    $table->enum('status', ['pending', 'paid', 'unpaid', 'failed', 'partially_refunded', 'refunded', 'expired'])
                        ->default('pending')
                        ->change();
                });

                if (Schema::hasTable('bookings')) {
                    Schema::table('bookings', function (Blueprint $table): void {
                        $table->enum('payment_status', ['unpaid', 'partial', 'paid', 'partially_refunded', 'refunded'])
                            ->default('unpaid')
                            ->change();
                    });
                }
            } finally {
                Schema::enableForeignKeyConstraints();
            }
        }

        Schema::table('payments', function (Blueprint $table): void {
            $table->unique('booking_id', 'payments_booking_id_unique');
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('payments')) {
            return;
        }

        Schema::table('payments', function (Blueprint $table): void {
            $table->dropUnique('payments_booking_id_unique');
        });

        if (Schema::hasColumn('payments', 'refunded_amount')) {
            Schema::table('payments', function (Blueprint $table): void {
                $table->dropColumn('refunded_amount');
            });
        }

        $driver = DB::getDriverName();

        if ($driver === 'pgsql') {
            DB::statement('ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check');
            DB::statement("ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('pending', 'paid', 'unpaid', 'failed', 'refunded', 'expired'))");

            if (Schema::hasTable('bookings')) {
                DB::statement('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check');
                DB::statement("ALTER TABLE bookings ADD CONSTRAINT bookings_payment_status_check CHECK (payment_status IN ('unpaid', 'partial', 'paid', 'refunded'))");
            }
        } elseif ($driver === 'mysql') {
            DB::statement("ALTER TABLE payments MODIFY COLUMN status ENUM('pending', 'paid', 'unpaid', 'failed', 'refunded', 'expired') NOT NULL DEFAULT 'pending'");

            if (Schema::hasTable('bookings')) {
                DB::statement("ALTER TABLE bookings MODIFY COLUMN payment_status ENUM('unpaid', 'partial', 'paid', 'refunded') NOT NULL DEFAULT 'unpaid'");
            }
        } elseif ($driver === 'sqlite') {
            Schema::disableForeignKeyConstraints();
            try {
                Schema::table('payments', function (Blueprint $table): void {
                    $table->enum('status', ['pending', 'paid', 'unpaid', 'failed', 'refunded', 'expired'])
                        ->default('pending')
                        ->change();
                });

                if (Schema::hasTable('bookings')) {
                    Schema::table('bookings', function (Blueprint $table): void {
                        $table->enum('payment_status', ['unpaid', 'partial', 'paid', 'refunded'])
                            ->default('unpaid')
                            ->change();
                    });
                }
            } finally {
                Schema::enableForeignKeyConstraints();
            }
        }
    }
};
