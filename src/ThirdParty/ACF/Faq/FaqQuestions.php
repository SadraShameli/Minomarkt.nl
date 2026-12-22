<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Faq;

use App\ThirdParty\ACF\PostTypes\PostTypeFAQ;
use App\ThirdParty\ACF\Taxonomies\TaxonomyFAQCategories;

final class FaqQuestions
{
    /**
     * @param array<array-key, mixed> $selected
     * @param array<array-key, mixed> $categories
     * @return list<array{question: string, answer: string}>
     */
    public static function fromPosts(array $selected, array $categories): array
    {
        $questions = [];
        foreach ($selected !== [] ? self::selected($selected) : self::all($categories) as $post) {
            $answer = get_field('answer', $post->ID);
            $questions[] = ['question' => $post->post_title, 'answer' => is_string($answer) ? $answer : ''];
        }

        return $questions;
    }

    /**
     * @param array<array-key, mixed> $selected
     * @return list<\WP_Post>
     */
    private static function selected(array $selected): array
    {
        $posts = array_map(
            static fn (mixed $value): ?\WP_Post => $value instanceof \WP_Post ? $value : (is_numeric($value) ? get_post((int) $value) : null),
            $selected,
        );

        return array_values(array_filter($posts));
    }

    /**
     * @param array<array-key, mixed> $categories
     * @return list<\WP_Post>
     */
    private static function all(array $categories): array
    {
        $args = [
            'post_type' => PostTypeFAQ::$postTypeName,
            'posts_per_page' => -1,
            'orderby' => 'menu_order',
            'order' => 'ASC',
        ];
        if ($categories !== []) {
            $args['tax_query'] = [['taxonomy' => TaxonomyFAQCategories::$taxonomyName, 'field' => 'term_id', 'terms' => $categories]];
        }

        return array_values(array_filter(get_posts($args), static fn (mixed $post): bool => $post instanceof \WP_Post));
    }
}
