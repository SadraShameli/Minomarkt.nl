<?php

declare(strict_types=1);

namespace App\Product;

use App\Schema\RestrictedDiet;

final class DietProducts
{
    /**
     * @return list<string>
     */
    public static function names(RestrictedDiet $diet, int $limit): array
    {
        $posts = get_posts([
            'post_type' => ProductOrder::POST_TYPE,
            'post_status' => 'publish',
            'posts_per_page' => $limit,
            'orderby' => 'menu_order title',
            'order' => 'ASC',
            'no_found_rows' => true,
            'tax_query' => [[
                'taxonomy' => RestrictedDiet::TAXONOMY,
                'field' => 'slug',
                'terms' => [$diet->termSlug()],
            ]],
        ]);

        $names = [];
        foreach ($posts as $post) {
            if ($post instanceof \WP_Post) {
                $names[] = html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5);
            }
        }

        return $names;
    }

    public static function count(RestrictedDiet $diet): int
    {
        $term = get_term_by('slug', $diet->termSlug(), RestrictedDiet::TAXONOMY);

        return $term instanceof \WP_Term ? $term->count : 0;
    }
}
