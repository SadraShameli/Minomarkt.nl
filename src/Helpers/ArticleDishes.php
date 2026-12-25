<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Addresses\CategoryAddress;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;

final class ArticleDishes
{
    private const int LIMIT = 4;

    private const string PRODUCT_LINK = '~href="[^"]*/product/([^/"]+)/?"~';

    private const string CATEGORY_LINK = '~href="[^"]*/product-category/(?:[^/"]+/)*?([^/"]+)/?"~';

    /**
     * @return list<ArticleDish>
     */
    public static function linkedIn(string $content): array
    {
        $linked = self::linkedProducts($content);
        $ids = count($linked) < self::LIMIT ? [...$linked, ...self::popularInCategories($content, $linked)] : $linked;
        if ($ids === []) {
            return [];
        }

        return array_slice(array_values(array_filter(array_map(ArticleDish::fromCard(...), ProductSelection::build($ids)))), 0, self::LIMIT);
    }

    /**
     * @return list<int>
     */
    private static function linkedProducts(string $content): array
    {
        $ids = [];
        foreach (self::slugs(self::PRODUCT_LINK, $content) as $slug) {
            $product = get_page_by_path($slug, OBJECT, PostType::Product->value);
            if ($product instanceof \WP_Post) {
                $ids[] = $product->ID;
            }
        }

        return $ids;
    }

    /**
     * @param list<int> $linked
     * @return list<int>
     */
    private static function popularInCategories(string $content, array $linked): array
    {
        $categories = CategoryAddress::current(self::slugs(self::CATEGORY_LINK, $content));
        $ranked = array_map(static fn (string $category): array => self::popularIn($category, $linked), $categories);
        $ids = [];
        for ($rank = 0; $rank < self::LIMIT; ++$rank) {
            $ids = [...$ids, ...array_column($ranked, $rank)];
        }

        return array_values(array_unique($ids));
    }

    /**
     * @param list<int> $linked
     * @return list<int>
     */
    private static function popularIn(string $category, array $linked): array
    {
        $ids = wc_get_products([
            'status' => PostStatus::Publish->value,
            'visibility' => 'catalog',
            'stock_status' => 'instock',
            'category' => [$category],
            'orderby' => 'popularity',
            'order' => 'DESC',
            'limit' => self::LIMIT,
            'exclude' => $linked,
            'return' => 'ids',
        ]);

        return is_array($ids) ? array_values(array_filter($ids, is_int(...))) : [];
    }

    /**
     * @return list<string>
     */
    private static function slugs(string $pattern, string $content): array
    {
        preg_match_all($pattern, $content, $matches);

        return array_values(array_unique($matches[1]));
    }
}
