<?php

declare(strict_types=1);

namespace App\ThirdParty\Search;

use App\Search\SiteSearch;
use App\ThirdParty\Algolia\AlgoliaSearchEngine;

final class SiteSearchFactory
{
    public static function create(): SiteSearch
    {
        return new SiteSearch([new AlgoliaSearchEngine(), new RelevanssiSearchEngine()]);
    }
}
