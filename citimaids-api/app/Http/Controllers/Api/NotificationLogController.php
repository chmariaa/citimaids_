<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NotificationLog;
use App\Services\BookingNotificationService;
use Illuminate\Http\JsonResponse;

class NotificationLogController extends Controller
{
    public function index(): JsonResponse
    {
        $logs = NotificationLog::orderByDesc('id')
            ->limit(25)
            ->get();

        return response()->json($logs);
    }

    public function sendTest(BookingNotificationService $notifications): JsonResponse
    {
        $log = $notifications->sendTestNotification();

        return response()->json([
            'message' => "Test notification dispatched to {$log->recipient}.",
            'log' => $log,
        ], 201);
    }
}
