<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\DishTile;
use App\Helpers\ProductSelection;
use App\Pages\PageBlocks;
use App\ThirdParty\ACF\Blocks\BlockProductSelection;

final class Favourites
{
    private const int MOST = 6;

    /**
     * @return list<int>
     */
    public static function productIds(): array
    {
        $page = get_post((int) get_option('page_on_front'));
        if (!$page instanceof \WP_Post) {
            return [];
        }

        $products = PageBlocks::of($page)->first(BlockProductSelection::$blockName)?->values('selected_products') ?? [];

        $favourites = array_filter(
            array_map(intval(...), array_filter($products, is_numeric(...))),
            has_post_thumbnail(...),
        );

        return array_slice(array_values($favourites), 0, self::MOST);
    }

    /**
     * @return list<DishTile>
     */
    public static function tiles(): array
    {
        return DishTile::listOf(ProductSelection::build(self::productIds()));
    }
}
