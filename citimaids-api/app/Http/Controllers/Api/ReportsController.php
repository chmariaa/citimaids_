<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Client;
use App\Models\Service;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportsController extends Controller
{
    private function range(Request $request): array
    {
        $isAllTime = $request->boolean('all_time')
            || (! $request->filled('from') && ! $request->filled('to'));

        if ($isAllTime) {
            $minCandidates = collect([
                Booking::min('created_at'),
                Booking::whereNotNull('preferred_date')->min('preferred_date'),
                Client::min('created_at'),
            ])->filter()->map(fn ($d) => Carbon::parse($d));

            $maxCandidates = collect([
                now(),
                Booking::max('created_at'),
                Booking::whereNotNull('preferred_date')->max('preferred_date'),
                Client::max('created_at'),
            ])->filter()->map(fn ($d) => Carbon::parse($d));

            $from = $minCandidates->isNotEmpty()
                ? $minCandidates->min()->copy()->startOfDay()
                : now()->startOfMonth()->startOfDay();
            $to = $maxCandidates->isNotEmpty()
                ? $maxCandidates->max()->copy()->endOfDay()
                : now()->endOfDay();

            return [$from, $to, true];
        }

        $from = $request->filled('from')
            ? Carbon::parse($request->from)->startOfDay()
            : now()->startOfMonth()->startOfDay();
        $to = $request->filled('to')
            ? Carbon::parse($request->to)->endOfDay()
            : now()->endOfDay();

        if ($from->gt($to)) {
            [$from, $to] = [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
        }

        return [$from, $to, false];
    }

    private function applyBookingPeriodScope($query, Carbon $from, Carbon $to, string $prefix = ''): void
    {
        $createdCol = $prefix ? "{$prefix}.created_at" : 'created_at';
        $preferredCol = $prefix ? "{$prefix}.preferred_date" : 'preferred_date';
        $fromDate = $from->toDateString();
        $toDate = $to->toDateString();

        $query->where(function ($q) use ($createdCol, $preferredCol, $from, $to, $fromDate, $toDate) {
            $q->whereBetween($createdCol, [$from, $to])
                ->orWhereBetween($preferredCol, [$fromDate, $toDate]);
        });
    }

    /** GET /api/reports/overview */
    public function overview(Request $request)
    {
        [$from, $to, $isAllTime] = $this->range($request);
        $avgBase = (float) (Service::avg('base_price') ?: 350);

        $baseQuery = fn () => Booking::query()->tap(fn ($q) => $this->applyBookingPeriodScope($q, $from, $to));

        $total = $baseQuery()->count();
        $completed = $baseQuery()->where('status', 'completed')->count();
        $pending = $baseQuery()->where('status', 'pending')->count();
        $confirmed = $baseQuery()->where('status', 'confirmed')->count();
        $cancelled = $baseQuery()->where('status', 'cancelled')->count();

        $revenue = (float) $baseQuery()->where('status', 'completed')->sum('total_amount');
        if ($revenue == 0 && $completed > 0) {
            $revenue = $completed * $avgBase;
        }

        $potentialRevenue = (float) $baseQuery()
            ->whereIn('status', ['pending', 'confirmed'])
            ->selectRaw('COALESCE(SUM(CASE WHEN total_amount > 0 THEN total_amount ELSE ? END), 0) as total', [$avgBase])
            ->value('total');

        $cancellationLoss = (float) $baseQuery()
            ->where('status', 'cancelled')
            ->selectRaw('COALESCE(SUM(CASE WHEN total_amount > 0 THEN total_amount ELSE ? END), 0) as total', [$avgBase])
            ->value('total');

        $totalClients = Client::count();
        $newClientsInPeriod = Client::whereBetween('created_at', [$from, $to])->count();
        $completionRate = $total > 0 ? round(($completed / $total) * 100, 1) : 0;
        $cancellationRate = $total > 0 ? round(($cancelled / $total) * 100, 1) : 0;

        $bookingChange = null;
        $revenueChange = null;
        $clientChange = null;

        if (! $isAllTime) {
            // Prior period comparison
            $days = max((int) $from->diffInDays($to), 1);
            $prevFrom = $from->copy()->subDays($days);
            $prevTo = $from->copy()->subSecond();

            $prevBaseQuery = fn () => Booking::query()->tap(fn ($q) => $this->applyBookingPeriodScope($q, $prevFrom, $prevTo));
            $prevTotal = $prevBaseQuery()->count();
            $prevDone = $prevBaseQuery()->where('status', 'completed')->count();
            $prevRevenue = (float) $prevBaseQuery()->where('status', 'completed')->sum('total_amount');
            if ($prevRevenue == 0 && $prevDone > 0) {
                $prevRevenue = $prevDone * $avgBase;
            }
            $prevClients = Client::whereBetween('created_at', [$prevFrom, $prevTo])->count();

            $bookingChange = $prevTotal > 0 ? round((($total - $prevTotal) / $prevTotal) * 100, 1) : null;
            $revenueChange = $prevRevenue > 0 ? round((($revenue - $prevRevenue) / $prevRevenue) * 100, 1) : null;
            $clientChange = $prevClients > 0 ? round((($newClientsInPeriod - $prevClients) / $prevClients) * 100, 1) : null;
        }

        // Trend buckets across the selected period
        $weeklyTrend = $this->weeklyBuckets($from, $to);

        return response()->json([
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'all_time' => $isAllTime],
            'bookings' => [
                'total' => $total, 'completed' => $completed, 'pending' => $pending,
                'confirmed' => $confirmed, 'cancelled' => $cancelled,
                'completion_rate' => $completionRate, 'cancellation_rate' => $cancellationRate,
                'change' => $bookingChange,
            ],
            'clients' => ['total' => $totalClients, 'new_in_period' => $newClientsInPeriod, 'change' => $clientChange],
            'revenue' => [
                'total' => round($revenue, 2),
                'potential' => round($potentialRevenue, 2),
                'lost' => round($cancellationLoss, 2),
                'change' => $revenueChange,
            ],
            'weekly_trend' => $weeklyTrend,
        ]);
    }

    /** GET /api/reports/bookings */
    public function bookings(Request $request)
    {
        [$from, $to, $isAllTime] = $this->range($request);

        $bookings = Booking::with(['client:id,name', 'service:id,name,base_price'])
            ->tap(fn ($q) => $this->applyBookingPeriodScope($q, $from, $to))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $byStatus = $bookings->groupBy('status')->map->count();

        // Smart volume buckets covering the full selected range
        $volumeBuckets = $this->volumeBuckets($from, $to);

        $avgLead = $bookings->filter(fn ($b) => $b->preferred_date)
            ->map(function ($b) {
                $created = Carbon::parse($b->created_at)->startOfDay();
                $preferred = Carbon::parse($b->preferred_date)->startOfDay();

                return max(0, $created->diffInDays($preferred, false));
            })
            ->avg() ?? 0;

        $isPgsql = DB::getDriverName() === 'pgsql';
        $dowExpr = $isPgsql
            ? "TO_CHAR(preferred_date, 'Day') as dow"
            : 'DAYNAME(preferred_date) as dow';

        $byDow = Booking::selectRaw("{$dowExpr}, COUNT(*) as count")
            ->whereNotNull('preferred_date')
            ->tap(fn ($q) => $this->applyBookingPeriodScope($q, $from, $to))
            ->groupBy('dow')->orderByDesc('count')->get();

        return response()->json([
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'all_time' => $isAllTime],
            'summary' => [
                'total' => $bookings->count(),
                'completed' => $byStatus['completed'] ?? 0,
                'pending' => $byStatus['pending'] ?? 0,
                'confirmed' => $byStatus['confirmed'] ?? 0,
                'cancelled' => $byStatus['cancelled'] ?? 0,
                'avg_lead_days' => round($avgLead, 1),
            ],
            'volume_buckets' => $volumeBuckets,
            'by_day_of_week' => $byDow,
            'recent' => $bookings->take(10)->values(),
        ]);
    }

    /** GET /api/reports/clients */
    public function clients(Request $request)
    {
        [$from, $to, $isAllTime] = $this->range($request);

        $totalClients = Client::count();
        $newInPeriod = Client::whereBetween('created_at', [$from, $to])->count();
        $repeatClients = Client::has('bookings', '>', 1)->count();
        $repeatRate = $totalClients > 0 ? round(($repeatClients / $totalClients) * 100, 1) : 0;
        $active = Client::whereHas('bookings', fn ($q) => $q->whereIn('status', ['pending', 'confirmed']))->count();

        $topClients = Client::query()
            ->withCount('bookings')
            ->withSum('bookings as lifetime_value', 'total_amount')
            ->orderByDesc('bookings_count')
            ->take(10)
            ->get();

        $isPgsqlC = DB::getDriverName() === 'pgsql';
        $monthExprC = $isPgsqlC
            ? "TO_CHAR(created_at, 'YYYY-MM') as month"
            : "DATE_FORMAT(created_at,'%Y-%m') as month";

        $monthlyGrowth = Client::selectRaw("{$monthExprC}, COUNT(*) as new_clients")
            ->where('created_at', '>=', now()->subMonths(6)->startOfMonth())
            ->groupBy('month')->orderBy('month')->get();

        return response()->json([
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'all_time' => $isAllTime],
            'summary' => [
                'total' => $totalClients,
                'new_in_period' => $newInPeriod,
                'repeat' => $repeatClients,
                'repeat_rate' => $repeatRate,
                'active' => $active,
            ],
            'top_clients' => $topClients,
            'monthly_growth' => $monthlyGrowth,
        ]);
    }

    /** GET /api/reports/services */
    public function services(Request $request)
    {
        [$from, $to, $isAllTime] = $this->range($request);
        $fromDate = $from->toDateString();
        $toDate = $to->toDateString();

        $services = Service::select('services.id', 'services.name', 'services.status', 'services.base_price')
            ->selectRaw('COUNT(b.id) as total_bookings')
            ->selectRaw("SUM(CASE WHEN b.status='completed' THEN 1 ELSE 0 END) as completed_bookings")
            ->selectRaw('COUNT(b.id) as period_bookings')
            ->selectRaw("SUM(CASE WHEN b.status='completed' THEN COALESCE(b.total_amount,0) ELSE 0 END) as revenue")
            ->leftJoin('bookings as b', function ($join) use ($from, $to, $fromDate, $toDate) {
                $join->on('b.service_id', '=', 'services.id')
                    ->where(function ($q) use ($from, $to, $fromDate, $toDate) {
                        $q->whereBetween('b.created_at', [$from, $to])
                            ->orWhereBetween('b.preferred_date', [$fromDate, $toDate]);
                    });
            })
            ->groupBy('services.id', 'services.name', 'services.status', 'services.base_price')
            ->get()
            ->sortByDesc('total_bookings')->values();

        $totalBk = $services->sum('total_bookings');
        $totalRev = $services->sum('revenue');

        $metrics = $services->map(function ($s) use ($totalBk, $totalRev) {
            $compRate = $s->total_bookings > 0 ? round(($s->completed_bookings / $s->total_bookings) * 100, 1) : 0;
            $revShare = $totalRev > 0 ? round(($s->revenue / $totalRev) * 100, 1) : 0;
            $bkShare = $totalBk > 0 ? round(($s->total_bookings / $totalBk) * 100, 1) : 0;

            return [
                'id' => $s->id, 'name' => $s->name, 'status' => $s->status,
                'base_price' => $s->base_price,
                'total_bookings' => (int) $s->total_bookings,
                'period_bookings' => (int) $s->period_bookings,
                'completed_bookings' => (int) $s->completed_bookings,
                'completion_rate' => $compRate,
                'revenue' => round((float) $s->revenue, 2),
                'revenue_share' => $revShare,
                'booking_share' => $bkShare,
            ];
        });

        return response()->json([
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'all_time' => $isAllTime],
            'summary' => [
                'total' => $services->count(),
                'active' => $services->where('status', 'active')->count(),
                'total_bookings' => (int) $totalBk,
                'total_revenue' => round((float) $totalRev, 2),
                'top_service' => $services->firstWhere('total_bookings', '>', 0)?->name ?? $services->first()?->name,
            ],
            'services' => $metrics,
        ]);
    }

    /** GET /api/reports/revenue */
    public function revenue(Request $request)
    {
        [$from, $to, $isAllTime] = $this->range($request);
        $fromDate = $from->toDateString();
        $toDate = $to->toDateString();
        $avgBase = (float) (Service::avg('base_price') ?: 350);

        $baseQuery = fn () => Booking::query()->tap(fn ($q) => $this->applyBookingPeriodScope($q, $from, $to));

        $gross = (float) $baseQuery()->where('status', 'completed')->sum('total_amount');
        $completedCnt = $baseQuery()->where('status', 'completed')->count();
        if ($gross == 0 && $completedCnt > 0) {
            $gross = $completedCnt * $avgBase;
        }

        $outstanding = (float) $baseQuery()
            ->where('status', 'confirmed')
            ->selectRaw('COALESCE(SUM(CASE WHEN total_amount > 0 THEN total_amount ELSE ? END), 0) as total', [$avgBase])
            ->value('total');

        $lost = (float) $baseQuery()
            ->where('status', 'cancelled')
            ->selectRaw('COALESCE(SUM(CASE WHEN total_amount > 0 THEN total_amount ELSE ? END), 0) as total', [$avgBase])
            ->value('total');

        $avgBooking = $completedCnt > 0 ? round($gross / $completedCnt, 2) : $avgBase;

        $isPgsqlR = DB::getDriverName() === 'pgsql';
        $monthExprR = $isPgsqlR
            ? "TO_CHAR(COALESCE(preferred_date, created_at), 'YYYY-MM') as month"
            : "DATE_FORMAT(COALESCE(preferred_date, created_at),'%Y-%m') as month";

        $monthlyFrom = $isAllTime
            ? $from
            : ($from->lt(now()->subMonths(6)->startOfMonth()) ? $from : now()->subMonths(6)->startOfMonth());

        $monthly = Booking::selectRaw("
            {$monthExprR},
            SUM(CASE WHEN status='completed' THEN COALESCE(NULLIF(total_amount, 0), {$avgBase}) ELSE 0 END) as revenue,
            COUNT(*) as bookings,
            SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed
        ")->tap(fn ($q) => $this->applyBookingPeriodScope($q, $monthlyFrom, $to))
            ->groupBy('month')->orderBy('month')->get();

        $byService = Service::select('services.id', 'services.name', 'services.base_price')
            ->selectRaw("COUNT(CASE WHEN b.status='completed' THEN 1 END) as completed_count")
            ->selectRaw("SUM(CASE WHEN b.status='completed' THEN COALESCE(NULLIF(b.total_amount, 0), services.base_price) ELSE 0 END) as revenue")
            ->leftJoin('bookings as b', function ($join) use ($from, $to, $fromDate, $toDate) {
                $join->on('b.service_id', '=', 'services.id')
                    ->where(function ($q) use ($from, $to, $fromDate, $toDate) {
                        $q->whereBetween('b.created_at', [$from, $to])
                            ->orWhereBetween('b.preferred_date', [$fromDate, $toDate]);
                    });
            })
            ->groupBy('services.id', 'services.name', 'services.base_price')
            ->get()
            ->map(fn ($s) => ['name' => $s->name, 'revenue' => round((float) $s->revenue, 2), 'count' => (int) $s->completed_count])
            ->sortByDesc('revenue')->values();

        return response()->json([
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'all_time' => $isAllTime],
            'summary' => [
                'gross_revenue' => round($gross, 2),
                'outstanding' => round($outstanding, 2),
                'lost_revenue' => round($lost, 2),
                'avg_booking_value' => $avgBooking,
                'completed_bookings' => $completedCnt,
            ],
            'monthly_trend' => $monthly,
            'by_service' => $byService,
        ]);
    }

    /**
     * Build contiguous date buckets across the requested period [$from, $to].
     * Uses Mon-Sun calendar weeks when span <= 35 days; otherwise divides
     * the full span evenly into $count intervals so no bookings are truncated.
     */
    private function buildDateBuckets(Carbon $from, Carbon $to, int $count): array
    {
        $startDay = $from->copy()->startOfDay();
        $endDay = $to->copy()->startOfDay();
        $totalDays = max($startDay->diffInDays($endDay) + 1, 1);
        $buckets = [];

        if ($totalDays <= 35) {
            $cursor = $startDay->copy()->startOfWeek(Carbon::MONDAY);
            for ($i = 0; $i < $count; $i++) {
                $bEnd = $cursor->copy()->addDays(6);
                $buckets[] = [$cursor->copy(), $bEnd];
                $cursor->addDays(7);
            }

            return $buckets;
        }

        for ($i = 0; $i < $count; $i++) {
            $offsetStart = (int) floor(($i * $totalDays) / $count);
            $offsetEnd = (int) floor((($i + 1) * $totalDays) / $count) - 1;
            if ($i === $count - 1 || $offsetEnd < $offsetStart) {
                $offsetEnd = $i === $count - 1 ? $totalDays - 1 : $offsetStart;
            }
            $bStart = $startDay->copy()->addDays($offsetStart);
            $bEnd = $startDay->copy()->addDays(min($offsetEnd, $totalDays - 1));
            $buckets[] = [$bStart, $bEnd];
        }

        return $buckets;
    }

    private function weeklyBuckets(Carbon $from, Carbon $to): array
    {
        $dateExpr = DB::getDriverName() === 'pgsql'
            ? 'COALESCE(preferred_date::date, created_at::date)'
            : 'COALESCE(preferred_date, DATE(created_at))';

        $intervals = $this->buildDateBuckets($from, $to, 4);
        $isShort = $from->copy()->startOfDay()->diffInDays($to->copy()->startOfDay()) <= 34;
        $weeks = [];

        foreach ($intervals as $idx => [$bStart, $bEnd]) {
            $rows = Booking::selectRaw('status, COUNT(*) as cnt')
                ->whereRaw("{$dateExpr} BETWEEN ? AND ?", [$bStart->toDateString(), $bEnd->toDateString()])
                ->groupBy('status')->pluck('cnt', 'status');

            $rangeLabel = $bStart->format('M j').' – '.$bEnd->format('M j');

            $weeks[] = [
                'label' => $isShort ? 'Week '.($idx + 1) : 'Period '.($idx + 1),
                'range' => $rangeLabel,
                'new' => (int) ($rows['pending'] ?? 0),
                'confirmed' => (int) ($rows['confirmed'] ?? 0),
                'completed' => (int) ($rows['completed'] ?? 0),
                'cancelled' => (int) ($rows['cancelled'] ?? 0),
            ];
        }

        return $weeks;
    }

    /**
     * Smart volume buckets for the Bookings panel covering the full selected range.
     */
    private function volumeBuckets(Carbon $from, Carbon $to): array
    {
        $dateExpr = DB::getDriverName() === 'pgsql'
            ? 'COALESCE(preferred_date::date, created_at::date)'
            : 'COALESCE(preferred_date, DATE(created_at))';

        $intervals = $this->buildDateBuckets($from, $to, 5);
        $buckets = [];

        foreach ($intervals as [$bStart, $bEnd]) {
            $count = Booking::whereRaw("{$dateExpr} BETWEEN ? AND ?", [$bStart->toDateString(), $bEnd->toDateString()])
                ->count();

            $endLabel = $bStart->month === $bEnd->month
                ? $bEnd->format('j')
                : $bEnd->format('M j');

            $buckets[] = [
                'label' => $bStart->format('M j').'–'.$endLabel,
                'count' => $count,
            ];
        }

        return $buckets;
    }
}
