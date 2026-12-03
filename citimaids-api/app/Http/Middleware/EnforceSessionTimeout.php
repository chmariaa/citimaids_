<?php

namespace App\Http\Middleware;

use App\Services\SecurityService;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnforceSessionTimeout
{
    public function __construct(private readonly SecurityService $security) {}

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->user()?->currentAccessToken();

        if ($token instanceof PersonalAccessToken && $token->exists) {
            $timeoutMinutes = $this->security->getSessionTimeoutMinutes();

            if ($timeoutMinutes === 0) {
                if ($token->expires_at !== null) {
                    $token->forceFill(['expires_at' => null])->save();
                }
            } else {
                $nextExpiry = now()->addMinutes($timeoutMinutes);
                $expiresAt = $token->expires_at;
                if (! $expiresAt instanceof CarbonInterface || $expiresAt->lt($nextExpiry->copy()->subMinute())) {
                    $token->forceFill(['expires_at' => $nextExpiry])->save();
                }
            }
        }

        return $next($request);
    }
}
