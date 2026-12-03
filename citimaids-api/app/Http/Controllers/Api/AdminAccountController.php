<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminAccountController extends Controller
{
    /**
     * List all administrator and staff accounts.
     */
    public function index(): JsonResponse
    {
        $admins = User::orderBy('id')->get();

        return response()->json($admins);
    }

    /**
     * Create a new administrator or staff account.
     */
    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'name' => trim((string) $request->input('name', '')),
            'email' => strtolower(trim((string) $request->input('email', ''))),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', Rule::in(User::ROLES)],
            'status' => ['sometimes', Rule::in(User::STATUSES)],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $admin = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => $validated['role'],
            'status' => $validated['status'] ?? 'active',
            'password' => $validated['password'],
        ]);

        return response()->json($admin->fresh(), 201);
    }

    /**
     * Update an existing administrator or staff account.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $admin = User::findOrFail($id);

        if ($request->has('name')) {
            $request->merge(['name' => trim((string) $request->input('name'))]);
        }
        if ($request->has('email')) {
            $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($admin->id)],
            'role' => ['sometimes', 'required', Rule::in(User::ROLES)],
            'status' => ['sometimes', 'required', Rule::in(User::STATUSES)],
            'password' => ['nullable', 'string', 'min:6'],
        ]);

        $nextStatus = $validated['status'] ?? ($admin->status ?? 'active');

        if ((int) $request->user()->id === (int) $admin->id && $nextStatus !== 'active') {
            return response()->json([
                'message' => 'You cannot deactivate your own active account.',
            ], 422);
        }

        if ($nextStatus !== 'active') {
            $otherActiveAdmins = User::where('status', 'active')
                ->where('id', '!=', $admin->id)
                ->count();

            if ($otherActiveAdmins === 0) {
                return response()->json([
                    'message' => 'At least one active admin account must remain.',
                ], 422);
            }
        }

        $updates = collect($validated)
            ->only(['name', 'email', 'role', 'status'])
            ->toArray();

        if ($request->filled('password')) {
            $updates['password'] = $validated['password'];
        }

        $admin->update($updates);

        if ($admin->status !== 'active') {
            $admin->tokens()->delete();
        }

        return response()->json($admin->fresh());
    }

    /**
     * Delete an administrator or staff account.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $admin = User::findOrFail($id);

        if ((int) $request->user()->id === (int) $admin->id) {
            return response()->json([
                'message' => 'You cannot delete your currently signed-in account.',
            ], 422);
        }

        if (User::count() <= 1) {
            return response()->json([
                'message' => 'At least one admin account must remain.',
            ], 422);
        }

        $admin->tokens()->delete();
        $admin->delete();

        return response()->json(['message' => 'Admin account deleted.']);
    }
}
