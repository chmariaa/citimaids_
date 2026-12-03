<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PortfolioProject extends Model
{
    public const CATEGORIES = [
        'residential',
        'commercial',
        'specialized',
        'maintenance',
    ];

    public const STATUSES = [
        'draft',
        'published',
    ];

    protected $fillable = [
        'title',
        'slug',
        'category',
        'location',
        'client_type',
        'summary',
        'description',
        'highlights',
        'before_image_url',
        'after_image_url',
        'status',
        'is_featured',
        'display_order',
        'completed_on',
        'published_at',
        'created_by_user_id',
    ];

    protected $appends = [
        'cover_image_url',
    ];

    protected function casts(): array
    {
        return [
            'highlights' => 'array',
            'is_featured' => 'boolean',
            'display_order' => 'integer',
            'completed_on' => 'date:Y-m-d',
            'published_at' => 'datetime',
        ];
    }

    /**
     * @param  Builder<PortfolioProject>  $query
     * @return Builder<PortfolioProject>
     */
    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', 'published');
    }

    /**
     * @return HasMany<PortfolioImage, $this>
     */
    public function images(): HasMany
    {
        return $this->hasMany(PortfolioImage::class)
            ->orderByDesc('is_cover')
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function getCoverImageUrlAttribute(): ?string
    {
        $images = $this->relationLoaded('images') ? $this->images : $this->images()->get();
        $cover = $images->firstWhere('is_cover', true) ?? $images->first();

        if ($cover && $cover->image_url) {
            return $cover->image_url;
        }

        return $this->after_image_url ?: $this->before_image_url;
    }
}
