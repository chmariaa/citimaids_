<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingDetail;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

        return response()->json($query->orderBy($sortBy, $sortDir)->paginate(15));
    }

    // Public: customer submits a booking inquiry
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'contact_number' => 'nullable|string|max:50',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'required|string',
            'service_id' => 'required|exists:services,id',
            'preferred_date' => 'nullable|date',
            'date' => 'nullable|date',
            'preferred_time' => 'nullable|string|max:50',
            'time' => 'nullable|string|max:50',
            'rates' => 'nullable|numeric|min:0',
            'total_amount' => 'nullable|numeric|min:0',
            'status' => 'nullable|string|in:pending,confirmed,completed,cancelled',
            'notes' => 'nullable|string',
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

        // Create or update client record by contact number or email
        $client = Client::where('contact_number', $contactNumber)
            ->when(! empty($validated['email']), function ($q) use ($validated) {
                $q->orWhere('email', $validated['email']);
            })
            ->first();

        if ($client) {
            $client->update([
                'name' => $validated['name'],
                'contact_number' => $contactNumber,
                'email' => $validated['email'] ?? $client->email,
                'address' => $validated['address'] ?? $client->address,
            ]);
        } else {
            $client = Client::create([
                'name' => $validated['name'],
                'contact_number' => $contactNumber,
                'email' => $validated['email'] ?? null,
                'address' => $validated['address'],
            ]);
        }

        $rateAmount = $validated['rates'] ?? $validated['total_amount'] ?? $service->base_price ?? 0;
        $bookingStatus = $validated['status'] ?? 'pending';
        $timeSlot = $validated['preferred_time'] ?? $validated['time'] ?? null;

        $booking = Booking::create([
            'client_id' => $client->id,
            'service_id' => $service->id,
            'preferred_date' => $preferredDate,
            'preferred_time' => $timeSlot,
            'address' => $validated['address'],
            'notes' => $validated['notes'] ?? null,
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

        // Auto-generate invoice in payments table
        $payment = Payment::create([
            'booking_id' => $booking->id,
            'client_id' => $client->id,
            'amount' => $rateAmount,
            'currency' => 'AED',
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
                'key' => 'en_route',
                'title' => 'Crew En Route',
                'description' => 'Your cleaning specialists are on their way to your location.',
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
            'completed' => 3,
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
        $booking->update([
            'status' => $request->status,
            'processed_by_user_id' => $request->user()->id,
        ]);

        return response()->json(['message' => 'Status updated.', 'booking' => $booking->load(['client', 'service'])]);
    }

    public function update(Request $request, $id)
    {
        $booking = Booking::with(['client', 'service', 'payment'])->findOrFail($id);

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
}
