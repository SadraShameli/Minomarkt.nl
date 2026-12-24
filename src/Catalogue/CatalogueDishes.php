<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\Blocks\BlockProductOverview;

final class CatalogueDishes
{
    /** @var list<CatalogueDish>|null */
    private static ?array $all = null;

    /**
     * @return list<CatalogueDish>
     */
    public static function all(): array
    {
        return self::$all ??= self::inOrder(array_map(CatalogueDish::of(...), self::posts()));
    }

    /**
     * @return list<\WP_Post>
     */
    private static function posts(): array
    {
        $query = new \WP_Query([
            'ignore_sticky_posts' => true,
            'no_found_rows' => true,
            'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC'],
            'post_status' => PostStatus::Publish->value,
            'post_type' => PostType::Product->value,
            'posts_per_page' => -1,
            'tax_query' => [[
                'taxonomy' => 'product_visibility',
                'field' => 'name',
                'terms' => ['exclude-from-catalog'],
                'operator' => 'NOT IN',
            ]],
        ]);

        return array_values(array_filter($query->posts ?? [], static fn (mixed $post): bool => $post instanceof \WP_Post));
    }

    /**
     * @param list<CatalogueDish> $dishes
     * @return list<CatalogueDish>
     */
    private static function inOrder(array $dishes): array
    {
        $first = CataloguePage::overview()?->values(BlockProductOverview::PRIORITY_CATEGORIES_FIELD) ?? [];
        $ranks = array_flip(array_values(array_unique(array_map(intval(...), array_filter($first, is_numeric(...))))));
        $rank = static function (CatalogueDish $dish) use ($ranks): int {
            $term = array_find(
                $dish->terms(ProductTaxonomy::Category),
                static fn (\WP_Term $term): bool => isset($ranks[$term->term_id]),
            );

            return $term !== null ? $ranks[$term->term_id] : PHP_INT_MAX;
        };
        usort($dishes, static fn (CatalogueDish $first, CatalogueDish $second): int => $rank($first) <=> $rank($second));

        return $dishes;
    }
}
