<?php

declare(strict_types=1);

namespace App\Core;

final class Gutenberg implements Bootable
{
    public static string $blockCategorySlug = 'app';

    public function boot(): void
    {
        add_filter('block_categories_all', [$this, 'registerBlockCategories']);
        add_filter('render_block', [&$this, 'modifyBlockOutput'], 10, 2);
    }

    /**
     * @param array<string, mixed> $block
     */
    public function modifyBlockOutput(string $block_content, array $block): string
    {
        return match ($block['blockName']) {
            'complianz/document' => sprintf(
                '<section class="mino-complianz-document">
                    <div class="container">
                        <div class="row">
                            <div class="col-12 col-lg-10 col-xl-8 offset-lg-1 offset-xl-2 mt-5">
                                <h1>%s</h1>
                                %s
                            </div>
                        </div>
                    </div>
                </section>',
                esc_html(get_the_title(get_queried_object_id())),
                $block_content,
            ),
            default => $block_content,
        };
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
