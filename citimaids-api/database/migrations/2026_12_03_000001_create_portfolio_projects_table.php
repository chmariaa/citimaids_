<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('portfolio_projects', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('category', 50)->default('residential')->index();
            $table->string('location', 120)->nullable();
            $table->string('client_type', 120)->nullable();
            $table->string('summary', 320)->nullable();
            $table->text('description')->nullable();
            $table->json('highlights')->nullable();
            $table->string('before_image_url', 512)->nullable();
            $table->string('after_image_url', 512)->nullable();
            $table->string('status', 20)->default('draft')->index();
            $table->boolean('is_featured')->default(false);
            $table->integer('display_order')->default(0);
            $table->date('completed_on')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('portfolio_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('portfolio_project_id')
                ->constrained('portfolio_projects')
                ->cascadeOnDelete();
            $table->string('image_path', 512)->nullable();
            $table->string('image_url', 512);
            $table->string('caption', 255)->nullable();
            $table->boolean('is_cover')->default(false);
            $table->integer('sort_order')->default(0);
            $table->timestamps();

            $table->index(['portfolio_project_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('portfolio_images');
        Schema::dropIfExists('portfolio_projects');
    }
};
