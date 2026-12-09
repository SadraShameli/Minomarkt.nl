<?php

declare(strict_types=1);

namespace App\Search;

use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\Taxonomies\TaxonomyKnowledgeBaseTopic;

final class SearchableTaxonomies
{
    /**
     * @return list<string>
     */
    public static function all(): array
    {
        return [
            ...array_map(static fn (ProductTaxonomy $taxonomy): string => $taxonomy->value, ProductTaxonomy::cases()),
            TaxonomyKnowledgeBaseTopic::$taxonomyName,
        ];
    }
}
