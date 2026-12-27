<?php

use App\Http\Controllers\Api\AdminAccountController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InquiryController;
use App\Http\Controllers\Api\NotificationLogController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PortfolioController;
use App\Http\Controllers\Api\ReportsController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Middleware\EnforceSessionTimeout;
use App\Http\Middleware\EnsureAdminRole;
use Illuminate\Support\Facades\Route;

// ─── Public Routes ────────────────────────────────────────────────────────────
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/two-factor/verify', [AuthController::class, 'verifyTwoFactor'])
    ->middleware('throttle:10,1');
Route::post('/auth/two-factor/resend', [AuthController::class, 'resendTwoFactor'])
    ->middleware('throttle:5,1');

// Public booking submission (customers) & calendar availability
Route::get('/bookings/availability', [BookingController::class, 'availability']);
Route::post('/bookings', [BookingController::class, 'store']);

// Public booking tracking
Route::get('/bookings/track', [BookingController::class, 'track']);

// Public services list (customer-facing; active only unless auth token present)
Route::get('/services', [ServiceController::class, 'index']);

// Public settings (business info, etc)
Route::get('/settings', [SettingController::class, 'index']);

// Public reviews (approved only; rate-limited submissions)
Route::get('/reviews', [ReviewController::class, 'index']);
Route::post('/reviews', [ReviewController::class, 'store'])->middleware('throttle:5,1');

// Public portfolio showcase (published only) & uploaded media delivery
Route::get('/portfolio', [PortfolioController::class, 'index']);
Route::get('/portfolio/media/{filename}', [PortfolioController::class, 'media'])
    ->where('filename', '[A-Za-z0-9._-]+');

// Public inquiries submission (contact / quote requests)
Route::post('/inquiries', [InquiryController::class, 'store']);

// ─── Protected Routes (Sanctum Auth Required) ─────────────────────────────────
Route::middleware(['auth:sanctum', EnforceSessionTimeout::class])->group(function () {

    // Auth
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/logout-all', [AuthController::class, 'logoutAll']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::get('/auth/security', [AuthController::class, 'security']);
    Route::put('/auth/security', [AuthController::class, 'updateSecurity']);
    Route::post('/auth/two-factor/recovery-codes', [AuthController::class, 'regenerateRecoveryCodes']);
    Route::get('/auth/login-history', [AuthController::class, 'loginHistory']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::put('/auth/password', [AuthController::class, 'updatePassword']);

    // Dashboard
    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

    // Reports (live DB calculations)
    Route::get('/reports/overview', [ReportsController::class, 'overview']);
    Route::get('/reports/bookings', [ReportsController::class, 'bookings']);
    Route::get('/reports/clients', [ReportsController::class, 'clients']);
    Route::get('/reports/services', [ReportsController::class, 'services']);
    Route::get('/reports/revenue', [ReportsController::class, 'revenue']);

    // Bookings (admin)
    Route::get('/bookings', [BookingController::class, 'index']);
    Route::get('/bookings/{id}', [BookingController::class, 'show']);
    Route::put('/bookings/{id}', [BookingController::class, 'update']);
    Route::patch('/bookings/{id}/status', [BookingController::class, 'updateStatus']);
    Route::delete('/bookings/{id}', [BookingController::class, 'destroy']);

    // Clients
    Route::get('/clients', [ClientController::class, 'index']);
    Route::get('/clients/{id}', [ClientController::class, 'show']);
    Route::post('/clients', [ClientController::class, 'store']);
    Route::put('/clients/{id}', [ClientController::class, 'update']);
    Route::delete('/clients/{id}', [ClientController::class, 'destroy']);

    Route::get('/admin/services', [ServiceController::class, 'adminIndex']);
    Route::post('/services', [ServiceController::class, 'store']);
    Route::put('/services/{id}', [ServiceController::class, 'update']);
    Route::delete('/services/{id}', [ServiceController::class, 'destroy']);
    Route::post('/services/reorder', [ServiceController::class, 'reorder']);

    // Admin-only Settings, Account Management & Notifications
    Route::middleware(EnsureAdminRole::class)->group(function () {
        Route::put('/settings', [SettingController::class, 'update']);

        // Admin Accounts (user CRUD)
        Route::get('/admin/users', [AdminAccountController::class, 'index']);
        Route::post('/admin/users', [AdminAccountController::class, 'store']);
        Route::put('/admin/users/{id}', [AdminAccountController::class, 'update']);
        Route::delete('/admin/users/{id}', [AdminAccountController::class, 'destroy']);

        // Notification Logs & Test Dispatch
        Route::get('/admin/notifications/logs', [NotificationLogController::class, 'index']);
        Route::post('/admin/notifications/test', [NotificationLogController::class, 'sendTest']);
    });

    // Reviews (admin management)
    Route::get('/admin/reviews', [ReviewController::class, 'adminIndex']);
    Route::post('/admin/reviews', [ReviewController::class, 'adminStore']);
    Route::put('/reviews/{id}', [ReviewController::class, 'update']);
    Route::patch('/reviews/{id}/status', [ReviewController::class, 'updateStatus']);
    Route::delete('/reviews/{id}', [ReviewController::class, 'destroy']);

    // Portfolio Projects (admin showcase management: drafts, uploads & publish)
    Route::get('/admin/portfolio', [PortfolioController::class, 'adminIndex']);
    Route::post('/admin/portfolio/upload', [PortfolioController::class, 'upload']);
    Route::post('/admin/portfolio/reorder', [PortfolioController::class, 'reorder']);
    Route::post('/admin/portfolio', [PortfolioController::class, 'store']);
    Route::put('/admin/portfolio/{id}', [PortfolioController::class, 'update']);
    Route::patch('/admin/portfolio/{id}/status', [PortfolioController::class, 'updateStatus']);
    Route::delete('/admin/portfolio/{id}', [PortfolioController::class, 'destroy']);

    // Inquiries (admin management & responses)
    Route::get('/admin/inquiries', [InquiryController::class, 'adminIndex']);
    Route::get('/inquiries/{id}', [InquiryController::class, 'show']);
    Route::patch('/inquiries/{id}/status', [InquiryController::class, 'updateStatus']);
    Route::put('/inquiries/{id}', [InquiryController::class, 'update']);
    Route::delete('/inquiries/{id}', [InquiryController::class, 'destroy']);

    // Payments
    Route::get('/payments', [PaymentController::class, 'index']);
    Route::get('/payments/{id}', [PaymentController::class, 'show']);
    Route::put('/payments/{id}', [PaymentController::class, 'update']);
    Route::patch('/payments/{id}', [PaymentController::class, 'update']);
    Route::post('/bookings/{id}/payment', [PaymentController::class, 'createForBooking']);
    Route::patch('/payments/{id}/status', [PaymentController::class, 'updateStatus']);
    Route::post('/payments/{id}/refund', [PaymentController::class, 'refund']);
    Route::delete('/payments/{id}', [PaymentController::class, 'destroy']);

    // Transactions
    Route::get('/transactions', [TransactionController::class, 'index']);
    Route::get('/transactions/{id}', [TransactionController::class, 'show']);
    Route::put('/transactions/{id}', [TransactionController::class, 'update']);
    Route::patch('/transactions/{id}', [TransactionController::class, 'update']);
    Route::patch('/transactions/{id}/status', [TransactionController::class, 'updateStatus']);
    Route::get('/transactions/{id}/receipt', [TransactionController::class, 'receipt']);
    Route::post('/transactions/{id}/retry', [TransactionController::class, 'retry']);
    Route::delete('/transactions/{id}', [TransactionController::class, 'destroy']);
    Route::post('/transactions/{id}/dismiss', [TransactionController::class, 'dismiss']);
    Route::get('/payments/{id}/transactions', [TransactionController::class, 'byPayment']);
});
