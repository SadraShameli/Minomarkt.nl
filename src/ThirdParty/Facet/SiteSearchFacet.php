<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

enum SiteSearchFacet: string
{
    case Type = 'site_type';
    case Count = 'site_count';

    public const string TEMPLATE = 'search_results';

    public function urlVar(): string
    {
        return FacetUrlVar::for($this->value);
    }
}
