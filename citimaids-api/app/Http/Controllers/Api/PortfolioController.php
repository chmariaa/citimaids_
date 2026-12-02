<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PortfolioImage;
use App\Models\PortfolioProject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PortfolioController extends Controller
{
    /**
     * Public showcase endpoint: returns only published portfolio projects.
     */
    public function index(Request $request): JsonResponse
    {
        $query = PortfolioProject::published()
            ->with('images')
            ->orderByDesc('is_featured')
            ->orderBy('display_order')
            ->orderByDesc('published_at')
            ->orderByDesc('id');

        if ($request->filled('category') && $request->input('category') !== 'all') {
            $query->where('category', (string) $request->input('category'));
        }

        if ($request->filled('location') && $request->input('location') !== 'all') {
            $query->where('location', 'like', '%'.trim((string) $request->input('location')).'%');
        }

        return response()->json($query->get());
    }

    /**
     * Serve stored portfolio image or MP4 video files reliably without requiring a storage symlink.
     */
    public function media(string $filename): BinaryFileResponse
    {
        if (! preg_match('/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/', $filename)) {
            abort(404);
        }

        $relativePath = "portfolio/{$filename}";
        if (! Storage::disk('public')->exists($relativePath)) {
            abort(404);
        }

        $fullPath = Storage::disk('public')->path($relativePath);
        $headers = [
            'Cache-Control' => 'public, max-age=86400',
        ];
        if (str_ends_with(strtolower($filename), '.mp4')) {
            $headers['Content-Type'] = 'video/mp4';
        }

        return response()->file($fullPath, $headers);
    }

    /**
     * Admin management listing: includes both drafts and published projects.
     */
    public function adminIndex(Request $request): JsonResponse
    {
        $query = PortfolioProject::with(['images', 'author:id,name'])
            ->orderByRaw("CASE WHEN status = 'published' THEN 0 ELSE 1 END")
            ->orderByDesc('is_featured')
            ->orderBy('display_order')
            ->orderByDesc('id');

        if ($request->filled('status') && in_array($request->input('status'), PortfolioProject::STATUSES, true)) {
            $query->where('status', (string) $request->input('status'));
        }

        if ($request->filled('category') && $request->input('category') !== 'all') {
            $query->where('category', (string) $request->input('category'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search): void {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('location', 'like', "%{$search}%")
                    ->orWhere('summary', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        return response()->json($query->get());
    }

    /**
     * Upload one or more portfolio image or MP4 video files cleanly and return their public media paths.
     */
    public function upload(Request $request): JsonResponse
    {
        $detectMediaInfo = static function (UploadedFile $file): array {
            $realPath = $file->getRealPath();
            $detectedMime = '';
            $hasFtypHeader = false;

            if (is_string($realPath) && is_file($realPath)) {
                if (class_exists(\finfo::class)) {
                    $finfo = new \finfo(FILEINFO_MIME_TYPE);
                    $rawMime = $finfo->file($realPath);
                    if (is_string($rawMime)) {
                        $detectedMime = strtolower($rawMime);
                    }
                }

                $head = @file_get_contents($realPath, false, null, 0, 16);
                if (is_string($head) && strlen($head) >= 8 && substr($head, 4, 4) === 'ftyp') {
                    $hasFtypHeader = true;
                }
            }

            $mime = $detectedMime !== ''
                ? $detectedMime
                : strtolower((string) ($file->getMimeType() ?: $file->getClientMimeType()));
            $ext = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: '');

            $isMp4Mime = in_array($mime, ['video/mp4', 'application/mp4', 'video/x-m4v'], true);
            $isQuickTimeOrContainerMp4 = $ext === 'mp4'
                && ($hasFtypHeader || in_array($mime, ['video/quicktime', 'application/octet-stream', ''], true));

            return [
                'mime' => $mime,
                'ext' => $ext,
                'is_video' => $isMp4Mime || $isQuickTimeOrContainerMp4,
                'is_image' => in_array($mime, ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'], true),
            ];
        };

        $validateMediaFile = static function (string $attribute, mixed $value, \Closure $fail) use ($detectMediaInfo): void {
            if (! $value instanceof UploadedFile) {
                $fail("The {$attribute} must be an uploaded media file.");

                return;
            }

            if ($value->getError() === UPLOAD_ERR_INI_SIZE || $value->getError() === UPLOAD_ERR_FORM_SIZE) {
                $limit = ini_get('upload_max_filesize') ?: '2M';
                $fail("The {$attribute} exceeds the server PHP upload limit ({$limit}). Restart php artisan serve so the 64M upload config takes effect.");

                return;
            }

            if (! $value->isValid()) {
                $fail("The {$attribute} failed to upload cleanly (code {$value->getError()}).");

                return;
            }

            $info = $detectMediaInfo($value);
            if (! $info['is_video'] && ! $info['is_image']) {
                $fail("The {$attribute} must be a JPG, PNG, WebP image or MP4 video.");

                return;
            }

            $maxBytes = $info['is_video'] ? 50 * 1024 * 1024 : 5 * 1024 * 1024;
            if ((int) $value->getSize() > $maxBytes) {
                $limitLabel = $info['is_video'] ? '50 MB' : '5 MB';
                $fail("The {$attribute} must not exceed {$limitLabel}.");
            }
        };

        $request->validate([
            'image' => ['nullable', $validateMediaFile],
            'images' => ['nullable', 'array', 'max:12'],
            'images.*' => [$validateMediaFile],
        ]);

        $uploadedFiles = [];
        if ($request->hasFile('image')) {
            $single = $request->file('image');
            if ($single !== null) {
                $uploadedFiles[] = $single;
            }
        }
        if ($request->hasFile('images')) {
            $batch = $request->file('images');
            if (is_array($batch)) {
                foreach ($batch as $file) {
                    if ($file !== null) {
                        $uploadedFiles[] = $file;
                    }
                }
            }
        }

        if ($uploadedFiles === []) {
            throw ValidationException::withMessages([
                'images' => ['Please select at least one valid image or video file (JPG, PNG, WebP max 5 MB, or MP4 max 50 MB).'],
            ]);
        }

        $stored = [];
        foreach ($uploadedFiles as $file) {
            $info = $detectMediaInfo($file);
            $ext = $info['ext'];
            if ($info['is_video']) {
                $ext = 'mp4';
            } elseif ($ext === 'jpeg' || $ext === '') {
                $ext = 'jpg';
            }
            $filename = Str::uuid()->toString().".{$ext}";
            $path = Storage::disk('public')->putFileAs('portfolio', $file, $filename);

            if (! is_string($path) || $path === '') {
                continue;
            }

            $stored[] = [
                'image_path' => $path,
                'image_url' => "/api/portfolio/media/{$filename}",
                'media_type' => $info['is_video'] ? 'video' : 'image',
            ];
        }

        return response()->json([
            'files' => $stored,
        ], 201);
    }

    /**
     * Create a new draft or published portfolio project.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateProjectPayload($request);
        $this->assertPublishableIfPublishing($validated);

        $slug = $this->generateUniqueSlug((string) $validated['title']);
        $nextOrder = (int) (PortfolioProject::max('display_order') ?? 0) + 1;
        $status = (string) ($validated['status'] ?? 'draft');

        $project = DB::transaction(function () use ($request, $validated, $slug, $nextOrder, $status): PortfolioProject {
            $project = PortfolioProject::create([
                'title' => trim((string) $validated['title']),
                'slug' => $slug,
                'category' => (string) ($validated['category'] ?? 'residential'),
                'location' => $this->nullableTrimmed($validated['location'] ?? null),
                'client_type' => $this->nullableTrimmed($validated['client_type'] ?? null),
                'summary' => $this->nullableTrimmed($validated['summary'] ?? null),
                'description' => trim((string) ($validated['description'] ?? '')),
                'highlights' => $this->normalizeHighlights($validated['highlights'] ?? []),
                'before_image_url' => $this->sanitizeImageUrl($validated['before_image_url'] ?? null),
                'after_image_url' => $this->sanitizeImageUrl($validated['after_image_url'] ?? null),
                'status' => $status,
                'is_featured' => (bool) ($validated['is_featured'] ?? false),
                'display_order' => (int) ($validated['display_order'] ?? $nextOrder),
                'completed_on' => $validated['completed_on'] ?? null,
                'published_at' => $status === 'published' ? now() : null,
                'created_by_user_id' => $request->user()?->id,
            ]);

            $this->syncProjectImages($project, $validated['images'] ?? []);

            return $project;
        });

        return response()->json($project->load(['images', 'author:id,name']), 201);
    }

    /**
     * Update an existing portfolio project and sync its image gallery.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $project = PortfolioProject::with('images')->findOrFail($id);
        $validated = $this->validateProjectPayload($request, isUpdate: true);

        $nextStatus = (string) ($validated['status'] ?? $project->status);
        $mergedForPublishCheck = [
            'status' => $nextStatus,
            'title' => $validated['title'] ?? $project->title,
            'description' => array_key_exists('description', $validated) ? $validated['description'] : $project->description,
            'images' => array_key_exists('images', $validated) ? $validated['images'] : $project->images->toArray(),
            'before_image_url' => array_key_exists('before_image_url', $validated)
                ? $validated['before_image_url']
                : $project->before_image_url,
            'after_image_url' => array_key_exists('after_image_url', $validated)
                ? $validated['after_image_url']
                : $project->after_image_url,
        ];
        $this->assertPublishableIfPublishing($mergedForPublishCheck);

        $oldPaths = $this->collectMediaPathsFromProject($project);

        DB::transaction(function () use ($project, $validated, $nextStatus): void {
            $updates = [];

            if (array_key_exists('title', $validated)) {
                $nextTitle = trim((string) $validated['title']);
                $updates['title'] = $nextTitle;
                if ($nextTitle !== $project->title) {
                    $updates['slug'] = $this->generateUniqueSlug($nextTitle, $project->id);
                }
            }
            if (array_key_exists('category', $validated)) {
                $updates['category'] = (string) $validated['category'];
            }
            if (array_key_exists('location', $validated)) {
                $updates['location'] = $this->nullableTrimmed($validated['location']);
            }
            if (array_key_exists('client_type', $validated)) {
                $updates['client_type'] = $this->nullableTrimmed($validated['client_type']);
            }
            if (array_key_exists('summary', $validated)) {
                $updates['summary'] = $this->nullableTrimmed($validated['summary']);
            }
            if (array_key_exists('description', $validated)) {
                $updates['description'] = $validated['description'] !== null ? trim((string) $validated['description']) : '';
            }
            if (array_key_exists('highlights', $validated)) {
                $updates['highlights'] = $this->normalizeHighlights($validated['highlights'] ?? []);
            }
            if (array_key_exists('before_image_url', $validated)) {
                $updates['before_image_url'] = $this->sanitizeImageUrl($validated['before_image_url']);
            }
            if (array_key_exists('after_image_url', $validated)) {
                $updates['after_image_url'] = $this->sanitizeImageUrl($validated['after_image_url']);
            }
            if (array_key_exists('is_featured', $validated)) {
                $updates['is_featured'] = (bool) $validated['is_featured'];
            }
            if (array_key_exists('display_order', $validated) && $validated['display_order'] !== null) {
                $updates['display_order'] = (int) $validated['display_order'];
            }
            if (array_key_exists('completed_on', $validated)) {
                $updates['completed_on'] = $validated['completed_on'];
            }

            $updates['status'] = $nextStatus;
            if ($nextStatus === 'published' && $project->published_at === null) {
                $updates['published_at'] = now();
            } elseif ($nextStatus === 'draft') {
                $updates['published_at'] = null;
            }

            $project->update($updates);

            if (array_key_exists('images', $validated)) {
                $this->syncProjectImages($project, $validated['images'] ?? []);
            }
        });

        $project->refresh()->load(['images', 'author:id,name']);
        $newPaths = $this->collectMediaPathsFromProject($project);
        $removedPaths = array_diff($oldPaths, $newPaths);
        $this->cleanupUnusedMedia($removedPaths);

        return response()->json($project);
    }

    /**
     * Quick toggle between draft and published states.
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $project = PortfolioProject::with('images')->findOrFail($id);

        $validated = $request->validate([
            'status' => ['required', Rule::in(PortfolioProject::STATUSES)],
        ]);

        $nextStatus = (string) $validated['status'];
        $this->assertPublishableIfPublishing([
            'status' => $nextStatus,
            'title' => $project->title,
            'description' => $project->description,
            'images' => $project->images->toArray(),
            'before_image_url' => $project->before_image_url,
            'after_image_url' => $project->after_image_url,
        ]);

        $project->update([
            'status' => $nextStatus,
            'published_at' => $nextStatus === 'published' ? ($project->published_at ?? now()) : null,
        ]);

        return response()->json($project->fresh()->load(['images', 'author:id,name']));
    }

    /**
     * Batch update portfolio project display ordering.
     */
    public function reorder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order' => ['required', 'array', 'min:1'],
            'order.*.id' => ['required', 'integer', 'exists:portfolio_projects,id'],
        ]);

        DB::transaction(function () use ($validated): void {
            foreach ($validated['order'] as $index => $item) {
                PortfolioProject::where('id', $item['id'])
                    ->update(['display_order' => $index + 1]);
            }
        });

        return response()->json(['message' => 'Portfolio order updated.']);
    }

    /**
     * Delete a portfolio project and clean up any orphaned uploaded images.
     */
    public function destroy(int $id): JsonResponse
    {
        $project = PortfolioProject::with('images')->findOrFail($id);
        $pathsToCheck = $this->collectMediaPathsFromProject($project);

        $project->delete();
        $this->cleanupUnusedMedia($pathsToCheck);

        return response()->json(['message' => 'Portfolio project deleted.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateProjectPayload(Request $request, bool $isUpdate = false): array
    {
        $urlValidator = function (string $attribute, mixed $value, \Closure $fail): void {
            if ($value === null || trim((string) $value) === '') {
                return;
            }
            if ($this->sanitizeImageUrl($value) === null) {
                $fail("The {$attribute} must be a valid HTTP(S) URL or application media path.");
            }
        };

        return $request->validate([
            'title' => [$isUpdate ? 'sometimes' : 'required', 'required', 'string', 'max:255'],
            'category' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(PortfolioProject::CATEGORIES)],
            'location' => ['nullable', 'string', 'max:120'],
            'client_type' => ['nullable', 'string', 'max:120'],
            'summary' => ['nullable', 'string', 'max:320'],
            'description' => ['nullable', 'string', 'max:10000'],
            'highlights' => ['nullable', 'array', 'max:12'],
            'highlights.*' => ['string', 'max:80'],
            'before_image_url' => ['nullable', 'string', 'max:512', $urlValidator],
            'after_image_url' => ['nullable', 'string', 'max:512', $urlValidator],
            'status' => ['sometimes', Rule::in(PortfolioProject::STATUSES)],
            'is_featured' => ['sometimes', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'completed_on' => ['nullable', 'date'],
            'images' => [$isUpdate ? 'sometimes' : 'nullable', 'array', 'max:20'],
            'images.*.image_url' => ['required', 'string', 'max:512', $urlValidator],
            'images.*.image_path' => ['nullable', 'string', 'max:512'],
            'images.*.caption' => ['nullable', 'string', 'max:255'],
            'images.*.is_cover' => ['sometimes', 'boolean'],
            'images.*.sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }

    /**
     * Require non-empty description and at least one image before publishing to the live site.
     *
     * @param  array<string, mixed>  $data
     */
    private function assertPublishableIfPublishing(array $data): void
    {
        if (($data['status'] ?? 'draft') !== 'published') {
            return;
        }

        $errors = [];
        if (trim((string) ($data['description'] ?? '')) === '') {
            $errors['description'] = ['Write a project description before publishing to the public portfolio.'];
        }

        $images = is_array($data['images'] ?? null) ? $data['images'] : [];
        $hasGalleryImage = count($images) > 0;
        $hasComparisonImage = trim((string) ($data['before_image_url'] ?? '')) !== ''
            || trim((string) ($data['after_image_url'] ?? '')) !== '';

        if (! $hasGalleryImage && ! $hasComparisonImage) {
            $errors['images'] = ['Add at least one project photo/video or before/after showcase image before publishing.'];
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    /**
     * @param  array<int, mixed>  $images
     */
    private function syncProjectImages(PortfolioProject $project, array $images): void
    {
        $project->images()->delete();

        $cleanImages = [];
        foreach (array_values($images) as $index => $item) {
            if (! is_array($item)) {
                continue;
            }
            $url = $this->sanitizeImageUrl($item['image_url'] ?? null);
            if ($url === null) {
                continue;
            }
            $rawPath = isset($item['image_path']) ? trim((string) $item['image_path']) : null;
            $derivedPath = $rawPath !== '' && $rawPath !== null ? $rawPath : $this->extractStoredMediaPath($url);

            $cleanImages[] = [
                'image_path' => $derivedPath,
                'image_url' => $url,
                'caption' => $this->nullableTrimmed($item['caption'] ?? null),
                'is_cover' => (bool) ($item['is_cover'] ?? false),
                'sort_order' => (int) ($item['sort_order'] ?? ($index + 1)),
            ];
        }

        if ($cleanImages !== [] && ! collect($cleanImages)->contains('is_cover', true)) {
            $cleanImages[0]['is_cover'] = true;
        }

        $hasAssignedCover = false;
        foreach ($cleanImages as $index => $entry) {
            $isCover = $entry['is_cover'] && ! $hasAssignedCover;
            if ($isCover) {
                $hasAssignedCover = true;
            }

            PortfolioImage::create([
                'portfolio_project_id' => $project->id,
                'image_path' => $entry['image_path'],
                'image_url' => $entry['image_url'],
                'caption' => $entry['caption'],
                'is_cover' => $isCover,
                'sort_order' => $index + 1,
            ]);
        }
    }

    private function sanitizeImageUrl(mixed $value): ?string
    {
        $trimmed = trim((string) ($value ?? ''));
        if ($trimmed === '') {
            return null;
        }

        if (str_starts_with($trimmed, '/images/') || str_starts_with($trimmed, '/api/portfolio/media/')) {
            return $trimmed;
        }

        $parsed = parse_url($trimmed);
        $scheme = strtolower((string) ($parsed['scheme'] ?? ''));
        if (in_array($scheme, ['http', 'https'], true) && filter_var($trimmed, FILTER_VALIDATE_URL)) {
            return $trimmed;
        }

        return null;
    }

    private function extractStoredMediaPath(?string $url): ?string
    {
        if ($url === null) {
            return null;
        }
        $prefix = '/api/portfolio/media/';
        if (str_starts_with($url, $prefix)) {
            $filename = substr($url, strlen($prefix));
            if (preg_match('/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/', $filename)) {
                return "portfolio/{$filename}";
            }
        }

        return null;
    }

    /**
     * @return array<int, string>
     */
    private function collectMediaPathsFromProject(PortfolioProject $project): array
    {
        $paths = [];
        foreach ($project->images as $image) {
            $path = $image->image_path ?: $this->extractStoredMediaPath($image->image_url);
            if ($path !== null && str_starts_with($path, 'portfolio/')) {
                $paths[] = $path;
            }
        }

        foreach ([$project->before_image_url, $project->after_image_url] as $edgeUrl) {
            $path = $this->extractStoredMediaPath($edgeUrl);
            if ($path !== null) {
                $paths[] = $path;
            }
        }

        return array_values(array_unique($paths));
    }

    /**
     * @param  array<int, string>  $candidatePaths
     */
    private function cleanupUnusedMedia(array $candidatePaths): void
    {
        foreach ($candidatePaths as $path) {
            if (! str_starts_with($path, 'portfolio/')) {
                continue;
            }
            $filename = basename($path);
            $mediaUrl = "/api/portfolio/media/{$filename}";

            $stillInGallery = PortfolioImage::where('image_path', $path)
                ->orWhere('image_url', $mediaUrl)
                ->exists();
            $stillComparison = PortfolioProject::where('before_image_url', $mediaUrl)
                ->orWhere('after_image_url', $mediaUrl)
                ->exists();

            if (! $stillInGallery && ! $stillComparison && Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        }
    }

    /**
     * @param  array<int, mixed>  $rawHighlights
     * @return array<int, string>
     */
    private function normalizeHighlights(array $rawHighlights): array
    {
        return array_values(array_unique(array_filter(array_map(
            static fn (mixed $item): string => trim((string) $item),
            $rawHighlights
        ), static fn (string $val): bool => $val !== '')));
    }

    private function nullableTrimmed(mixed $value): ?string
    {
        $trimmed = trim((string) ($value ?? ''));

        return $trimmed !== '' ? $trimmed : null;
    }

    private function generateUniqueSlug(string $title, ?int $ignoreId = null): string
    {
        $base = Str::slug($title) ?: 'portfolio-project';
        $candidate = $base;
        $counter = 2;

        while (PortfolioProject::where('slug', $candidate)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()
        ) {
            $candidate = "{$base}-{$counter}";
            $counter++;
        }

        return $candidate;
    }
}
