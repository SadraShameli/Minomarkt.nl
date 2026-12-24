<?php

declare(strict_types=1);

namespace App\Pages;

use App\Listing\RequestedParameter;

enum BundleListParameter: string
{
    use RequestedParameter;

    case Search = '_bundle_search';
    case Category = '_bundle_category';
    case Page = '_paged';
}
