<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class Setting extends Model
{
    protected $fillable = [
        'key',
        'value',
    ];

    public static function getValue(string $key, ?string $default = null): ?string
    {
        $value = static::where('key', $key)->value('value');

        return $value !== null && $value !== '' ? (string) $value : $default;
    }

    public static function getBool(string $key, bool $default = false): bool
    {
        $raw = static::where('key', $key)->value('value');
        if ($raw === null || $raw === '') {
            return $default;
        }

        return in_array(strtolower(trim((string) $raw)), ['1', 'true', 'yes', 'on'], true);
    }

    public static function getInt(string $key, int $default = 0): int
    {
        $raw = static::where('key', $key)->value('value');
        if ($raw === null || $raw === '' || ! is_numeric($raw)) {
            return $default;
        }

        return (int) $raw;
    }

    public static function resolvePerPage(Request $request, int $fallback = 15): int
    {
        $raw = $request->filled('per_page')
            ? (int) $request->input('per_page')
            : static::getInt('items_per_page', $fallback);

        return max(1, min($raw > 0 ? $raw : $fallback, 100));
    }
}
