<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingDetail;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Setting;
use App\Models\Transaction;
use App\Services\BookingNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class BookingController extends Controller
{
    // Public: list all bookings (admin) or with filters
    public function index(Request $request)
    {
        $query = Booking::with(['client', 'service', 'processedBy', 'payment']);

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        if ($request->filled('payment_status') && $request->payment_status !== 'all') {
            $query->where('payment_status', $request->payment_status);
        }

        if ($request->filled('service_id') && $request->service_id !== 'all') {
            $query->where('service_id', $request->service_id);
        }

        if ($request->filled('emirate') && $request->emirate !== 'all') {
            $emirate = $request->emirate;
            $query->where('address', 'like', "%{$emirate}%");
        }

        if ($request->filled('search')) {
            $search = trim($request->search);

            $query->where(function ($q) use ($search) {
                // Booking ID: supports '#0014', '0014', '#14', '14', 'CM-0014'
                $digits = preg_replace('/[^0-9]/', '', $search);
                if ($digits !== '') {
                    $numericId = (int) $digits;
                    if ($numericId > 0 && (str_starts_with($search, '#') || stripos($search, 'cm-') !== false || ctype_digit($search))) {
                        $q->orWhere('id', $numericId);
                    }
                }

                // Client name, email, contact number
                $q->orWhereHas('client', function ($cq) use ($search) {
                    $cq->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('contact_number', 'like', "%{$search}%");
                });

                // Service name
                $q->orWhereHas('service', function ($sq) use ($search) {
                    $sq->where('name', 'like', "%{$search}%");
                });

                // Address or status text
                $q->orWhere('address', 'like', "%{$search}%")
                    ->orWhere('status', 'like', "%{$search}%");
            });
        }

        $allowedSorts = ['id', 'created_at', 'preferred_date', 'total_amount', 'status'];
        $sortBy = in_array($request->input('sort_by'), $allowedSorts, true) ? $request->input('sort_by') : 'created_at';
        $sortDir = strtolower((string) $request->input('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';

        return response()->json($query->orderBy($sortBy, $sortDir)->paginate(Setting::resolvePerPage($request, 15)));
    }

    /**
     * Public booking rules & date availability summary for the customer booking calendar.
     */
    public function availability(): JsonResponse
    {
        $tz = $this->resolveTimezone();
        $today = Carbon::now($tz)->toDateString();
        $maxPerDay = max(0, Setting::getInt('max_bookings_per_day', 20));
        $advanceDays = max(0, Setting::getInt('advance_booking_days', 60));
        $minAdvanceHours = max(0, Setting::getInt('min_advance_hours', 2));

        $records = Booking::whereDate('preferred_date', '>=', $today)
            ->where('status', '!=', 'cancelled')
            ->pluck('preferred_date');

        $counts = [];
        foreach ($records as $date) {
            $ymd = substr((string) $date, 0, 10);
            if ($ymd !== '') {
                $counts[$ymd] = ($counts[$ymd] ?? 0) + 1;
            }
        }
        ksort($counts);

        $fullDates = [];
        if ($maxPerDay > 0) {
            foreach ($counts as $date => $total) {
                if ($total >= $maxPerDay) {
                    $fullDates[] = (string) $date;
                }
            }
        }

        return response()->json([
            'booked_counts' => $counts,
            'full_dates' => $fullDates,
            'max_bookings_per_day' => $maxPerDay,
            'advance_booking_days' => $advanceDays,
            'min_advance_hours' => $minAdvanceHours,
            'maintenance_mode' => Setting::getBool('maintenance_mode', false),
            'allow_registrations' => Setting::getBool('allow_registrations', true),
        ]);
    }

    // Public: customer submits a booking inquiry
    public function store(Request $request)
    {
        $isAdmin = $request->user('sanctum') !== null;

        if (! $isAdmin && Setting::getBool('maintenance_mode', false)) {
            return response()->json([
                'message' => 'CitiMaids is currently undergoing scheduled maintenance. Online booking is temporarily paused.',
                'maintenance_mode' => true,
            ], 503);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'contact_number' => 'nullable|string|max:50',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'service_id' => 'required|exists:services,id',
            'preferred_date' => 'nullable|date',
            'date' => 'nullable|date',
            'preferred_time' => 'nullable|string|max:50',
            'time' => 'nullable|string|max:50',
            'rates' => 'nullable|numeric|min:0',
            'total_amount' => 'nullable|numeric|min:0',
            'status' => 'nullable|string|in:pending,confirmed,completed,cancelled',
            'notes' => 'nullable|string',
            'customer_notes' => 'nullable|string',
            'property_type' => 'nullable|string|max:50',
            'rooms' => 'nullable|string|max:50',
            'promo_code' => 'nullable|string|max:64',
        ]);

        $contactNumber = $validated['contact_number'] ?? $validated['phone'] ?? $request->input('phone');
        if (empty($contactNumber)) {
            return response()->json([
                'message' => 'The contact number or phone is required.',
                'errors' => ['contact_number' => ['The phone number is required.']],
            ], 422);
        }

        $preferredDate = $validated['preferred_date'] ?? $validated['date'] ?? $request->input('date');
        if (empty($preferredDate)) {
            return response()->json([
                'message' => 'The booking date is required.',
                'errors' => ['preferred_date' => ['The booking date is required.']],
            ], 422);
        }

        // Ensure the selected service is currently active and available for customer booking
        $service = Service::where('id', $validated['service_id'])
            ->where('status', 'active')
            ->first();

        if (! $service) {
            return response()->json([
                'message' => 'The selected service is currently unavailable for booking.',
                'errors' => ['service_id' => ['The selected service is currently inactive.']],
            ], 422);
        }

        // Lookup client strictly by contact_number (never by email alone) so public forms cannot hijack another client's record
        $client = Client::where('contact_number', $contactNumber)->first();

        if (! $isAdmin && ! Setting::getBool('allow_registrations', true) && ! $client) {
            return response()->json([
                'message' => 'New client registrations via the public booking form are currently disabled. Existing clients can still book, or contact us directly.',
                'allow_registrations' => false,
            ], 403);
        }

        $timeSlot = $validated['preferred_time'] ?? $validated['time'] ?? null;
        $addressValue = trim((string) ($validated['address'] ?? ''));

        if (! $isAdmin) {
            if ($cityError = $this->validatePublicCity($validated['city'] ?? null)) {
                return $cityError;
            }
            if ($fieldError = $this->validatePublicFormFieldRequirements($validated, $timeSlot, $addressValue)) {
                return $fieldError;
            }
            if ($ruleError = $this->validatePublicBookingRules($preferredDate, $timeSlot)) {
                return $ruleError;
            }
        }

        if ($addressValue === '') {
            if ($isAdmin) {
                return response()->json([
                    'message' => 'The address field is required.',
                    'errors' => ['address' => ['The address field is required.']],
                ], 422);
            }
            $addressValue = 'Abu Dhabi, UAE';
        }

        $booking = DB::transaction(function () use (
            $client,
            $isAdmin,
            $validated,
            $contactNumber,
            $addressValue,
            $service,
            $preferredDate,
            $timeSlot,
            $request
        ): Booking {
            if ($client) {
                if ($isAdmin) {
                    $client->update([
                        'name' => $validated['name'],
                        'contact_number' => $contactNumber,
                        'email' => $validated['email'] ?? $client->email,
                        'address' => $addressValue ?: $client->address,
                    ]);
                }
            } else {
                $client = Client::create([
                    'name' => $validated['name'],
                    'contact_number' => $contactNumber,
                    'email' => $validated['email'] ?? null,
                    'address' => $addressValue,
                ]);
            }

            if ($isAdmin) {
                $rateAmount = (float) ($validated['rates'] ?? $validated['total_amount'] ?? $service->base_price ?? 0);
                $bookingStatus = $validated['status'] ?? 'pending';
            } else {
                // Public submissions cannot set price or status; always compute server-side and force pending
                $rateAmount = $this->calculatePublicBookingTotal(
                    $service,
                    $validated['property_type'] ?? null,
                    $validated['rooms'] ?? null,
                    $validated['notes'] ?? null
                );
                $bookingStatus = 'pending';
            }

            $notesValue = $validated['notes'] ?? null;
            if (! empty($validated['promo_code']) && (! $notesValue || ! str_contains($notesValue, $validated['promo_code']))) {
                $notesValue = trim(($notesValue ? "{$notesValue} | " : '').'Promo: '.trim((string) $validated['promo_code']));
            }

            $booking = Booking::create([
                'client_id' => $client->id,
                'service_id' => $service->id,
                'preferred_date' => $preferredDate,
                'preferred_time' => $timeSlot,
                'address' => $addressValue,
                'notes' => $notesValue,
                'status' => $bookingStatus,
                'total_amount' => $rateAmount,
                'payment_status' => 'unpaid',
                'payment_method' => 'Cash on Completion',
            ]);

            // Record booking detail for line-item tracking
            BookingDetail::create([
                'booking_id' => $booking->id,
                'service_id' => $service->id,
                'quantity' => 1,
                'unit_price' => $service->base_price,
                'total_price' => $rateAmount,
            ]);

            // Auto-generate invoice in payments table using configured currency
            $currency = strtoupper(Setting::getValue('currency', 'AED') ?: 'AED');
            $payment = Payment::create([
                'booking_id' => $booking->id,
                'client_id' => $client->id,
                'amount' => $rateAmount,
                'currency' => $currency,
                'payment_method' => 'cash',
                'status' => 'unpaid',
                'reference_number' => Payment::generateReference(),
                'notes' => "Auto-generated invoice for Booking #{$booking->id} ({$service->name})",
            ]);

            // Record initial pending charge in transactions ledger
            Transaction::create([
                'payment_id' => $payment->id,
                'type' => 'charge',
                'amount' => $rateAmount,
                'status' => 'pending',
                'description' => "Initial booking charge for Booking #{$booking->id}",
                'processed_by_user_id' => $request->user()?->id,
            ]);

            return $booking;
        });

        app(BookingNotificationService::class)->handleBookingCreated($booking->load(['client', 'service']));

        return response()->json([
            'message' => 'Booking request submitted successfully.',
            'booking_id' => $booking->id,
            'reference' => 'CM-'.str_pad($booking->id, 5, '0', STR_PAD_LEFT),
            'booking' => $booking->load(['client', 'service', 'payment']),
        ], 201);
    }

    /**
     * Public Booking Tracking Endpoint
     *
     * Allows customers to check the real-time status of their booking without requiring authentication.
     * Searches by either:
     *   - 'ref' or 'reference' (e.g. "CM-00001", "CM1", or numeric ID 1)
     *   - 'phone' or 'contact_number' (matched against client records)
     *
     * Features:
     *   - Generates an active 4-step dispatch timeline (Inquiry -> Confirmed -> En Route -> Completed).
     *   - Masks client names (e.g., "Sarah A.") for privacy on public queries.
     *   - Returns sanitized service, scheduling, payment status, and location details.
     *
     * @return JsonResponse
     */
    public function track(Request $request)
    {
        $query = Booking::with(['service', 'client', 'details.service']);

        $ref = $request->query('ref') ?? $request->query('reference');
        $phone = $request->query('phone') ?? $request->query('contact_number');

        if (! $ref && ! $phone) {
            return response()->json([
                'message' => 'Please provide a booking reference number or contact number.',
            ], 422);
        }

        if ($ref) {
            $cleanRef = preg_replace('/[^0-9]/', '', $ref);
            if (empty($cleanRef)) {
                return response()->json(['message' => 'Invalid reference number format.'], 404);
            }
            $query->where('id', (int) $cleanRef);
        } elseif ($phone) {
            $cleanPhone = preg_replace('/[^0-9]/', '', $phone);
            $query->whereHas('client', function ($q) use ($cleanPhone, $phone) {
                $q->where('contact_number', 'like', "%{$cleanPhone}%")
                    ->orWhere('contact_number', 'like', "%{$phone}%");
            });
        }

        $booking = $query->latest()->first();

        if (! $booking) {
            return response()->json([
                'message' => 'No booking found matching your details. Please verify your reference number or contact our dispatch team.',
            ], 404);
        }

        $steps = [
            [
                'key' => 'pending',
                'title' => 'Inquiry Received',
                'description' => 'Your booking request is logged and awaiting dispatch scheduling.',
            ],
            [
                'key' => 'confirmed',
                'title' => 'Confirmed & Scheduled',
                'description' => 'Slot confirmed. Cleaning team and supplies allocated for your slot.',
            ],
            [
                'key' => 'completed',
                'title' => 'Service Completed',
                'description' => 'Cleaning completed with inspection checklist verified.',
            ],
        ];

        $statusIndex = match ($booking->status) {
            'pending' => 0,
            'confirmed' => 1,
            'completed' => 2,
            'cancelled' => -1,
            default => 0,
        };

        $timeline = array_map(function ($step, $index) use ($statusIndex, $booking) {
            $isCancelled = $booking->status === 'cancelled';

            return [
                'key' => $step['key'],
                'title' => $step['title'],
                'description' => $step['description'],
                'done' => ! $isCancelled && $index <= $statusIndex,
                'current' => ! $isCancelled && $index === $statusIndex,
            ];
        }, $steps, array_keys($steps));

        $clientName = $booking->client?->name ?? 'Valued Client';
        $parts = explode(' ', trim($clientName));
        $maskedName = count($parts) > 1
            ? $parts[0].' '.strtoupper(substr(end($parts), 0, 1)).'.'
            : $parts[0];

        return response()->json([
            'booking_id' => $booking->id,
            'reference' => 'CM-'.str_pad($booking->id, 5, '0', STR_PAD_LEFT),
            'status' => $booking->status,
            'is_cancelled' => $booking->status === 'cancelled',
            'client_name' => $maskedName,
            'contact_number' => $booking->client?->contact_number,
            'preferred_date' => $booking->preferred_date,
            'address' => $booking->address,
            'notes' => $booking->notes,
            'total_amount' => $booking->total_amount,
            'payment_status' => $booking->payment_status ?? 'unpaid',
            'payment_method' => $booking->payment_method ?? 'Cash on Completion',
            'service' => [
                'id' => $booking->service?->id,
                'name' => $booking->service?->name,
                'rate' => $booking->service?->rate,
                'rate_type' => $booking->service?->rate_type,
            ],
            'timeline' => $timeline,
            'created_at' => $booking->created_at?->format('M d, Y h:i A'),
            'updated_at' => $booking->updated_at?->format('M d, Y h:i A'),
        ]);
    }

    public function show($id)
    {
        $booking = Booking::with([
            'client',
            'service',
            'processedBy',
            'details.service',
            'payment.transactions',
            'payments.transactions',
        ])->findOrFail($id);

        return response()->json($booking);
    }

    public function updateStatus(Request $request, $id)
    {
        $request->validate([
            'status' => 'required|in:pending,confirmed,completed,cancelled',
        ]);

        $booking = Booking::findOrFail($id);
        $previousStatus = (string) $booking->status;
        $booking->update([
            'status' => $request->status,
            'processed_by_user_id' => $request->user()->id,
        ]);

        if ($previousStatus !== $booking->status) {
            app(BookingNotificationService::class)->handleBookingStatusChanged(
                $booking->fresh(['client', 'service']),
                $previousStatus
            );
        }

        return response()->json(['message' => 'Status updated.', 'booking' => $booking->load(['client', 'service'])]);
    }

    public function update(Request $request, $id)
    {
        $booking = Booking::with(['client', 'service', 'payment'])->findOrFail($id);
        $previousStatus = (string) $booking->status;

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'contact_number' => 'required|string|max:50',
            'email' => 'nullable|email|max:255',
            'service_id' => 'required|exists:services,id',
            'preferred_date' => 'required|date',
            'address' => 'required|string|max:500',
            'status' => 'nullable|in:pending,confirmed,completed,cancelled',
            'total_amount' => 'nullable|numeric|min:0',
            'payment_status' => 'nullable|string',
            'payment_method' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        if ($booking->client) {
            $booking->client->update([
                'name' => $validated['name'],
                'contact_number' => $validated['contact_number'],
                'email' => $validated['email'] ?? $booking->client->email,
                'address' => $validated['address'] ?? $booking->client->address,
            ]);
        }

        $bookingData = [
            'service_id' => $validated['service_id'],
            'preferred_date' => $validated['preferred_date'],
            'address' => $validated['address'],
            'notes' => $validated['notes'] ?? $booking->notes,
        ];

        if (! empty($validated['status'])) {
            $bookingData['status'] = $validated['status'];
            if ($request->user()) {
                $bookingData['processed_by_user_id'] = $request->user()->id;
            }
        }
        if (isset($validated['total_amount'])) {
            $bookingData['total_amount'] = $validated['total_amount'];
        }
        if (! empty($validated['payment_status'])) {
            $bookingData['payment_status'] = $validated['payment_status'];
        }
        if (! empty($validated['payment_method'])) {
            $bookingData['payment_method'] = $validated['payment_method'];
        }

        $booking->update($bookingData);

        if ($previousStatus !== $booking->status) {
            app(BookingNotificationService::class)->handleBookingStatusChanged(
                $booking->fresh(['client', 'service']),
                $previousStatus
            );
        }

        if ($booking->payment) {
            $paymentUpdates = [];
            if (isset($validated['total_amount'])) {
                $paymentUpdates['amount'] = $validated['total_amount'];
            }
            if (! empty($validated['payment_status'])) {
                $paymentUpdates['status'] = $validated['payment_status'];
            }
            if (! empty($validated['payment_method'])) {
                $paymentUpdates['payment_method'] = $validated['payment_method'];
            }
            if (! empty($paymentUpdates)) {
                $booking->payment->update($paymentUpdates);
            }
        }

        return response()->json([
            'message' => 'Booking updated successfully.',
            'booking' => $booking->fresh()->load(['client', 'service', 'payment']),
        ]);
    }

    public function destroy($id)
    {
        Booking::findOrFail($id)->delete();

        return response()->json(['message' => 'Booking deleted.']);
    }

    private function resolveTimezone(): string
    {
        $configured = Setting::getValue('timezone', 'Asia/Dubai') ?: 'Asia/Dubai';

        return in_array($configured, timezone_identifiers_list(), true) ? $configured : 'Asia/Dubai';
    }

    private function validatePublicBookingRules(string $preferredDate, ?string $timeSlot): ?JsonResponse
    {
        $tz = $this->resolveTimezone();
        $today = Carbon::now($tz)->startOfDay();

        try {
            $bookingDay = Carbon::parse(substr($preferredDate, 0, 10), $tz)->startOfDay();
        } catch (\Throwable) {
            return null;
        }

        $daysAhead = (int) $today->diffInDays($bookingDay, false);
        if ($daysAhead < 0) {
            return response()->json([
                'message' => 'Bookings cannot be scheduled for a past date.',
                'errors' => ['preferred_date' => ['Bookings cannot be scheduled for a past date.']],
            ], 422);
        }

        $advanceDays = max(0, Setting::getInt('advance_booking_days', 60));
        if ($advanceDays > 0 && $daysAhead > $advanceDays) {
            return response()->json([
                'message' => "Bookings can only be scheduled up to {$advanceDays} days in advance.",
                'errors' => ['preferred_date' => ["Bookings can only be scheduled up to {$advanceDays} days in advance."]],
            ], 422);
        }

        $minAdvanceHours = max(0, Setting::getInt('min_advance_hours', 2));
        if ($minAdvanceHours > 0) {
            $slotMoment = null;
            if (! empty($timeSlot)) {
                try {
                    $slotMoment = Carbon::parse($bookingDay->toDateString().' '.trim($timeSlot), $tz);
                } catch (\Throwable) {
                    $slotMoment = null;
                }
            }
            if (! $slotMoment) {
                $slotMoment = $bookingDay->copy()->setTime(20, 0);
            }

            if ($slotMoment->lt(Carbon::now($tz)->addHours($minAdvanceHours))) {
                return response()->json([
                    'message' => "Bookings require at least {$minAdvanceHours} hour(s) advance notice.",
                    'errors' => ['preferred_time' => ["Bookings require at least {$minAdvanceHours} hour(s) advance notice."]],
                ], 422);
            }
        }

        $maxPerDay = max(0, Setting::getInt('max_bookings_per_day', 20));
        if ($maxPerDay > 0) {
            $bookedCount = Booking::whereDate('preferred_date', $bookingDay->toDateString())
                ->where('status', '!=', 'cancelled')
                ->count();

            if ($bookedCount >= $maxPerDay) {
                return response()->json([
                    'message' => "Daily booking capacity ({$maxPerDay}) has been reached for {$bookingDay->toDateString()}. Please choose another date.",
                    'errors' => ['preferred_date' => ["Daily booking limit reached for {$bookingDay->toDateString()}."]],
                ], 422);
            }
        }

        return null;
    }

    private function validatePublicCity(?string $city): ?JsonResponse
    {
        $normalizedCity = strtolower(trim((string) $city));
        if ($normalizedCity === '') {
            return null;
        }

        $rawCities = Setting::getValue('active_cities', 'Abu Dhabi, Dubai, Sharjah') ?: 'Abu Dhabi, Dubai, Sharjah';
        $activeCities = array_values(array_filter(array_map(
            static fn (string $item): string => strtolower(trim($item)),
            explode(',', $rawCities)
        )));

        if ($activeCities !== [] && ! in_array($normalizedCity, $activeCities, true)) {
            return response()->json([
                'message' => 'Bookings are not currently available in the selected city.',
                'errors' => ['city' => ['Selected city is outside active service territories.']],
            ], 422);
        }

        return null;
    }

    /**
     * Enforce admin-configured booking_form_fields requirements for public submissions.
     *
     * @param  array<string, mixed>  $validated
     */
    private function validatePublicFormFieldRequirements(array $validated, ?string $timeSlot, string $addressValue): ?JsonResponse
    {
        $raw = Setting::getValue('booking_form_fields');
        $decoded = is_string($raw) ? json_decode($raw, true) : null;

        $fieldMap = [
            'email' => ['enabled' => true, 'required' => false],
            'preferred_time' => ['enabled' => true, 'required' => true],
            'address' => ['enabled' => true, 'required' => true],
            'notes' => ['enabled' => true, 'required' => false],
            'number_of_rooms' => ['enabled' => false, 'required' => false],
            'promo_code' => ['enabled' => false, 'required' => false],
        ];

        if (is_array($decoded)) {
            foreach ($decoded as $item) {
                if (! is_array($item) || empty($item['id'])) {
                    continue;
                }
                $id = (string) $item['id'];
                if (isset($fieldMap[$id])) {
                    $enabled = $id === 'preferred_time'
                        ? true
                        : (array_key_exists('enabled', $item) ? (bool) $item['enabled'] : $fieldMap[$id]['enabled']);
                    $required = $enabled && ! empty($item['required']);
                    $fieldMap[$id] = ['enabled' => $enabled, 'required' => $required];
                }
            }
        }

        if ($fieldMap['email']['required'] && trim((string) ($validated['email'] ?? '')) === '') {
            return response()->json([
                'message' => 'Email address is required.',
                'errors' => ['email' => ['Email address is required.']],
            ], 422);
        }

        if ($fieldMap['preferred_time']['required'] && trim((string) $timeSlot) === '') {
            return response()->json([
                'message' => 'Preferred time is required.',
                'errors' => ['preferred_time' => ['Preferred time is required.']],
            ], 422);
        }

        if ($fieldMap['address']['required'] && $addressValue === '') {
            return response()->json([
                'message' => 'Service address is required.',
                'errors' => ['address' => ['Service address is required.']],
            ], 422);
        }

        if ($fieldMap['notes']['required']) {
            $notesCandidate = array_key_exists('customer_notes', $validated)
                ? trim((string) ($validated['customer_notes'] ?? ''))
                : trim((string) ($validated['notes'] ?? ''));

            if ($notesCandidate === '') {
                return response()->json([
                    'message' => 'Special notes or access instructions are required.',
                    'errors' => ['notes' => ['Special notes are required.']],
                ], 422);
            }
        }

        if ($fieldMap['number_of_rooms']['required'] && trim((string) ($validated['rooms'] ?? '')) === '') {
            return response()->json([
                'message' => 'Number of rooms is required.',
                'errors' => ['rooms' => ['Number of rooms is required.']],
            ], 422);
        }

        if ($fieldMap['promo_code']['required'] && trim((string) ($validated['promo_code'] ?? '')) === '') {
            return response()->json([
                'message' => 'Promo code is required.',
                'errors' => ['promo_code' => ['Promo code is required.']],
            ], 422);
        }

        return null;
    }

    /**
     * Compute booking total server-side from the service base price and property/room rules.
     */
    private function calculatePublicBookingTotal(
        Service $service,
        ?string $propertyType,
        ?string $rooms,
        ?string $notes
    ): float {
        $basePrice = (float) ($service->base_price ?? 0);
        $lowerName = strtolower((string) $service->name);

        if (str_contains($lowerName, 'move')) {
            return round($basePrice, 2);
        }

        foreach (['carpet', 'sofa', 'window', 'glass', 'building', 'landscape', 'garden', 'pool'] as $keyword) {
            if (str_contains($lowerName, $keyword)) {
                return round($basePrice, 2);
            }
        }

        $trimmedRooms = trim((string) ($rooms ?? ''));
        if ($trimmedRooms === '') {
            return round($basePrice, 2);
        }

        $isVilla = strcasecmp((string) $propertyType, 'Villa') === 0
            || ($propertyType === null && str_contains(strtolower((string) $notes), 'property: villa'));

        if ($isVilla) {
            $hours = match ($trimmedRooms) {
                '4' => 6.0,
                '5+' => 8.0,
                default => 5.0,
            };
        } else {
            $hours = match ($trimmedRooms) {
                'Studio', '1' => 2.5,
                '2' => 3.5,
                '3' => 4.5,
                default => 6.0,
            };
        }

        return (float) round($hours * $basePrice);
    }
}
