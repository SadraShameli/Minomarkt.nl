<?php

declare(strict_types=1);

namespace App\Product;

final class ProductOrder
{
    public const string POST_TYPE = 'product';

    public const string FIELD = 'menu_order';

    /** @return array<string, 'ASC'|'DESC'> */
    public static function query(SortDirection $direction = SortDirection::Ascending): array
    {
        return [self::FIELD => $direction->value, 'ID' => SortDirection::Ascending->value];
    }

    /**
     * @param array<int, int> $ids
     * @return list<int>
     */
    public static function sortIds(array $ids): array
    {
        if ($ids === []) {
            return [];
        }

        _prime_post_caches($ids);

        $posts = [];
        foreach (array_unique($ids) as $id) {
            $post = get_post($id);
            if ($post instanceof \WP_Post && $post->post_type === self::POST_TYPE) {
                $posts[] = $post;
            }
        }

        usort($posts, static fn (\WP_Post $a, \WP_Post $b): int => ($a->menu_order <=> $b->menu_order) ?: ($a->ID <=> $b->ID));

        return array_map(static fn (\WP_Post $post): int => $post->ID, $posts);
    }
}
