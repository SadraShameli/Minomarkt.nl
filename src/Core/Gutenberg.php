<?php

declare(strict_types=1);

namespace App\Core;

final class Gutenberg implements Bootable
{
    public static string $blockCategorySlug = 'app';

    public function boot(): void
    {
        add_filter('block_categories_all', [$this, 'registerBlockCategories']);
    }

    /**
     * @param array<mixed> $categories
     *
     * @return array<mixed>
     */
    public function registerBlockCategories(array $categories): array
    {
        $customCategories = [
            [
                'slug' => self::$blockCategorySlug,
                'title' => 'App',
            ],
        ];

        return array_merge($customCategories, $categories);
    }
}
