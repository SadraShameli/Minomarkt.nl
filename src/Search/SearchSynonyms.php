<?php

declare(strict_types=1);

namespace App\Search;

final class SearchSynonyms
{
    /**
     * @return list<SearchSynonym>
     */
    public static function all(): array
    {
        return [
            new SearchSynonym('kip', 'chicken'),
            new SearchSynonym('chicken', 'kip'),
            new SearchSynonym('friet', 'patat'),
            new SearchSynonym('patat', 'friet'),
            new SearchSynonym('frites', 'friet'),
            new SearchSynonym('shawarma', 'shoarma'),
            new SearchSynonym('shoarma', 'shawarma'),
            new SearchSynonym('vega', 'vegetarisch'),
            new SearchSynonym('vegetarisch', 'vega'),
            new SearchSynonym('veggie', 'vegetarisch'),
            new SearchSynonym('drinken', 'drank'),
            new SearchSynonym('frisdrank', 'drank'),
        ];
    }
}
