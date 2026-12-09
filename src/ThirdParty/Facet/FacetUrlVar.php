<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final class FacetUrlVar
{
    private const string DEFAULT_PREFIX = '_';

    public static function for(string $facetName): string
    {
        $prefix = function_exists('FWP') ? (string) FWP()->helper->get_setting('prefix', self::DEFAULT_PREFIX) : self::DEFAULT_PREFIX;

        return $prefix . $facetName;
    }
}
