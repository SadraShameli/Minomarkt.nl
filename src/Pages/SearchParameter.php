<?php

declare(strict_types=1);

namespace App\Pages;

use App\Listing\RequestedParameter;

enum SearchParameter: string
{
    use RequestedParameter;

    case Group = '_site_type';
    case Page = '_paged';
}
