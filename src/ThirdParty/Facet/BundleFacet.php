<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

enum BundleFacet: string
{
    case Search = 'bundle_search';
    case Category = 'bundle_category';
    case Count = 'bundle_count';

    public const string TEMPLATE = 'bundle_overview';

    public const string CATEGORY_SOURCE = 'bundle/product_cat';
}
