<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

enum ItemListName: string
{
    case Catalogue = 'catalogue';
    case ProductSelection = 'product_selection';
    case RelatedProducts = 'related_products';
    case SearchResults = 'search_results';
    case Wishlist = 'wishlist';
}
