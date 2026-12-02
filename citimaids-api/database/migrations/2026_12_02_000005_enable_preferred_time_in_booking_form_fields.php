<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('settings')) {
            return;
        }

        $raw = DB::table('settings')
            ->where('key', 'booking_form_fields')
            ->value('value');

        if (! is_string($raw) || trim($raw) === '') {
            return;
        }

        $decoded = json_decode($raw, true);
        if (! is_array($decoded)) {
            return;
        }

        $changed = false;
        foreach ($decoded as $index => $item) {
            if (! is_array($item) || ($item['id'] ?? null) !== 'preferred_time') {
                continue;
            }
            if (empty($item['enabled'])) {
                $decoded[$index]['enabled'] = true;
                $changed = true;
            }
        }

        if (! $changed) {
            return;
        }

        $encoded = json_encode($decoded, JSON_UNESCAPED_UNICODE);
        if ($encoded === false) {
            return;
        }

        $payload = ['value' => $encoded];
        if (Schema::hasColumn('settings', 'updated_at')) {
            $payload['updated_at'] = now();
        }

        DB::table('settings')
            ->where('key', 'booking_form_fields')
            ->update($payload);
    }

    public function down(): void
    {
        // Intentional no-op: do not re-disable preferred_time on rollback.
    }
};
