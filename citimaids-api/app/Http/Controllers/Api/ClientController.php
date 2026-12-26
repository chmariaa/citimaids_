<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Payment;
use App\Models\Setting;
use Illuminate\Http\Request;

class ClientController extends Controller
{
    public function index(Request $request)
    {
        $query = Client::query()
            ->select('clients.*')
            ->selectRaw('(SELECT COUNT(*) FROM bookings WHERE bookings.client_id = clients.id) as bookings_count')
            ->selectRaw('(SELECT MAX(preferred_date) FROM bookings WHERE bookings.client_id = clients.id) as last_booking_date')
            ->selectRaw('COALESCE((SELECT SUM(total_amount) FROM bookings WHERE bookings.client_id = clients.id), 0) as total_spend');

        $allowedSorts = ['bookings_count', 'total_spend', 'name', 'created_at'];
        $sortBy = in_array($request->input('sort_by'), $allowedSorts, true)
            ? $request->input('sort_by')
            : 'created_at';
        $sortDir = strtolower((string) $request->input('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';

        if ($sortBy === 'bookings_count') {
            $query->orderByRaw("(SELECT COUNT(*) FROM bookings WHERE bookings.client_id = clients.id) {$sortDir}");
        } elseif ($sortBy === 'total_spend') {
            $query->orderByRaw("(SELECT COALESCE(SUM(total_amount), 0) FROM bookings WHERE bookings.client_id = clients.id) {$sortDir}");
        } elseif ($sortBy === 'name') {
            $query->orderBy('clients.name', $sortDir);
        } else {
            $query->orderBy('clients.created_at', $sortDir);
        }

        if ($request->filled('emirate') && $request->emirate !== 'all') {
            $emirate = $request->emirate;
            $query->where(function ($q) use ($emirate) {
                $q->where('clients.address', 'like', "%{$emirate}%")
                    ->orWhereRaw('EXISTS (SELECT 1 FROM bookings WHERE bookings.client_id = clients.id AND bookings.address LIKE ?)', ["%{$emirate}%"]);
            });
        }

        if ($request->filled('client_type') && $request->client_type !== 'all') {
            $type = $request->client_type;
            if ($type === 'repeat') {
                $query->has('bookings', '>=', 2);
            } elseif ($type === 'first_time') {
                $query->has('bookings', '=', 1);
            } elseif ($type === 'no_bookings') {
                $query->doesntHave('bookings');
            }
        }

        if ($request->filled('search')) {
            $s = '%'.$request->search.'%';
            $query->where(function ($q) use ($s) {
                $q->where('clients.name', 'like', $s)
                    ->orWhere('clients.contact_number', 'like', $s)
                    ->orWhere('clients.email', 'like', $s);
            });
        }

        if ($request->boolean('all') || $request->get('per_page') === 'all') {
            return response()->json($query->get());
        }

        $perPage = Setting::resolvePerPage($request, 15);

        return response()->json($query->paginate($perPage));
    }

    public function show($id)
    {
        $client = Client::with(['bookings.service'])->findOrFail($id);

        return response()->json($client);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'contact_number' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
        ]);

        $client = Client::create($validated);

        return response()->json(['message' => 'Client created.', 'client' => $client], 201);
    }

    public function destroy($id)
    {
        $client = Client::findOrFail($id);

        if ($client->bookings()->exists() || Payment::where('client_id', $client->id)->exists()) {
            return response()->json([
                'message' => 'Cannot delete a client with existing bookings or payment history.',
            ], 409);
        }

        $client->delete();

        return response()->json(['message' => 'Client deleted.']);
    }

    public function update(Request $request, $id)
    {
        $client = Client::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'contact_number' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
        ]);

        $client->update($validated);

        return response()->json(['message' => 'Client updated.', 'client' => $client]);
    }
}
