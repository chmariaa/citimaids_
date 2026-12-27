<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Review;
use App\Models\Service;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function stats()
    {
        // ── Booking Pipeline Metrics ──
        $total = Booking::count();
        $pending = Booking::where('status', 'pending')->count();
        $confirmed = Booking::where('status', 'confirmed')->count();
        $completed = Booking::where('status', 'completed')->count();
        $cancelled = Booking::where('status', 'cancelled')->count();

        // ── Client CRM Metrics ──
        $total_clients = Client::count();
        $new_clients_month = Client::where('created_at', '>=', Carbon::now()->startOfMonth())->count();
        $repeat_clients = Client::has('bookings', '>', 1)->count();
        $repeat_client_rate = $total_clients > 0 ? round(($repeat_clients / $total_clients) * 100, 1) : 0;

        // ── Service Catalog Metrics ──
        $active_services = Service::where('status', 'active')->count();

        // ── Dispatched / In-Field Specialist Metrics ──
        $today = Carbon::today()->toDateString();
        $dispatched = Booking::where('status', 'confirmed')
            ->where(function ($q) use ($today) {
                $q->whereDate('preferred_date', '<=', $today);
            })->count();

        // ── Live Revenue Calculations (Actual ledger sums — no fabricated fallbacks) ──
        $paidPaymentsSum = (float) Payment::whereIn('status', ['paid', 'partially_refunded'])
            ->selectRaw('COALESCE(SUM(amount - COALESCE(refunded_amount, 0)), 0) as net')
            ->value('net');

        $total_revenue = round(max(0.0, $paidPaymentsSum), 2);

        // Pipeline / upcoming revenue (confirmed bookings waiting completion)
        $pipeline_revenue = round((float) Booking::where('status', 'confirmed')->sum('total_amount'), 2);

        // ── Demand Breakdown by Service (Real Booked Revenue) ──
        $serviceBookings = Booking::with('service')
            ->whereNotNull('service_id')
            ->selectRaw('service_id, count(*) as count, sum(coalesce(total_amount, 0)) as total_rev')
            ->groupBy('service_id')
            ->orderByDesc('count')
            ->get();

        $totalWithService = $serviceBookings->sum('count');
        $colors = ['#059669', '#7c3aed', '#dc2626', '#2563eb', '#d97706'];

        if ($serviceBookings->isNotEmpty() && $totalWithService > 0) {
            $demand_distribution = $serviceBookings->map(function ($row, $idx) use ($totalWithService, $colors) {
                $svc = $row->service;
                $pct = round(($row->count / $totalWithService) * 100);
                $revenue = (float) $row->total_rev;
                $revStr = 'AED '.number_format($revenue, 0);

                return [
                    'name' => $svc ? $svc->name : 'General Service',
                    'count' => (int) $row->count,
                    'pct' => (int) $pct,
                    'revenue' => $revStr,
                    'rate' => $revStr,
                    'color' => $colors[$idx % count($colors)],
                ];
            })->values();
        } else {
            $demand_distribution = collect();
        }

        // ── Emirate Coverage Breakdown (Aggregated without hydrating full models) ──
        $emirateCounts = [
            'Dubai' => 0,
            'Abu Dhabi' => 0,
            'Sharjah' => 0,
        ];

        $addresses = DB::table('bookings')
            ->leftJoin('clients', 'bookings.client_id', '=', 'clients.id')
            ->selectRaw('COALESCE(NULLIF(bookings.address, \'\'), clients.address, \'\') as resolved_address')
            ->cursor();

        foreach ($addresses as $row) {
            $lower = strtolower((string) $row->resolved_address);
            if (str_contains($lower, 'dubai') || str_contains($lower, 'marina') || str_contains($lower, 'jbr') || str_contains($lower, 'downtown') || str_contains($lower, 'jumeirah') || str_contains($lower, 'deira') || str_contains($lower, 'business bay')) {
                $emirateCounts['Dubai']++;
            } elseif (str_contains($lower, 'sharjah') || str_contains($lower, 'nahda') || str_contains($lower, 'majaz') || str_contains($lower, 'qasimia')) {
                $emirateCounts['Sharjah']++;
            } else {
                $emirateCounts['Abu Dhabi']++;
            }
        }

        $totalEmirate = array_sum($emirateCounts);
        $emirateColors = [
            'Dubai' => '#2563eb',
            'Abu Dhabi' => '#059669',
            'Sharjah' => '#d97706',
        ];
        $emirate_coverage = [];
        foreach ($emirateCounts as $name => $count) {
            $pct = $totalEmirate > 0 ? round(($count / $totalEmirate) * 100) : 0;
            $emirate_coverage[] = [
                'name' => $name,
                'count' => $count,
                'pct' => $pct,
                'color' => $emirateColors[$name],
            ];
        }

        // ── Customer Satisfaction (Live from approved reviews only) ──
        $approvedReviewsQuery = Review::approved();
        $approvedCount = $approvedReviewsQuery->count();
        $avgStars = $approvedCount > 0 ? (float) $approvedReviewsQuery->avg('stars') : 0.0;
        $customer_satisfaction = $approvedCount > 0 ? number_format($avgStars, 1).' / 5.0' : null;

        // ── Recent 5 Bookings (Eager-loaded) ──
        $recent = Booking::with(['client', 'service'])
            ->latest()
            ->take(5)
            ->get();

        // ── Today / Active Field Dispatch Schedule ──
        $todayDispatch = Booking::with(['client', 'service'])
            ->where(function ($q) use ($today) {
                $q->whereDate('preferred_date', $today)
                    ->orWhere('status', 'confirmed');
            })
            ->latest('preferred_date')
            ->take(5)
            ->get();

        return response()->json([
            'stats' => [
                'total' => $total,
                'total_bookings' => $total,
                'pending' => $pending,
                'confirmed' => $confirmed,
                'completed' => $completed,
                'cancelled' => $cancelled,
                'active_services' => $active_services,
                'total_clients' => $total_clients,
                'new_clients_month' => $new_clients_month,
                'repeat_clients' => $repeat_clients,
                'repeat_client_rate' => $repeat_client_rate,
                'dispatched' => $dispatched,
                'total_revenue' => $total_revenue,
                'pipeline_revenue' => $pipeline_revenue,
                'customer_satisfaction' => $customer_satisfaction,
            ],
            'demand_distribution' => $demand_distribution,
            'emirate_coverage' => $emirate_coverage,
            'top_districts' => $emirate_coverage,
            'recent_bookings' => $recent,
            'today_dispatch' => $todayDispatch,
        ]);
    }
}
