<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

use App\Helpers\ProductArchiveContext;
use App\Product\ProductTaxonomy;

final class FacetArchivePreselector
{
    /**
     * @param array<string, mixed> $urlVars
     * @return array<string, mixed>
     */
    public function preselect(array $urlVars): array
    {
        $term = ProductArchiveContext::term();
        if (!$term instanceof \WP_Term) {
            return $urlVars;
        }

        $facetName = ProductTaxonomy::tryFrom($term->taxonomy)?->facetName();
        if ($facetName !== null && empty($urlVars[$facetName])) {
            $urlVars[$facetName] = [$term->slug];
        }

        return $urlVars;
    }

    /**
     * @param array<string, mixed> $queryArgs
     * @return array<string, mixed>
     */
    public function constrainArchive(array $queryArgs, \FacetWP_Renderer $renderer): array
    {
        $term = ProductArchiveContext::term();
        if (!$term instanceof \WP_Term) {
            return $queryArgs;
        }

        $constraint = ProductArchiveContext::constraint($term);
        $existing = $queryArgs['tax_query'] ?? [];
        $queryArgs['tax_query'] = is_array($existing) && $existing !== []
            ? ['relation' => 'AND', $existing, $constraint]
            : [$constraint];

        $facetName = ProductTaxonomy::tryFrom($term->taxonomy)?->facetName();
        if ($facetName !== null && isset($renderer->facets[$facetName]) && empty($renderer->facets[$facetName]['selected_values'])) {
            $renderer->facets[$facetName]['selected_values'] = [$term->slug];
        }

        return $queryArgs;
    }
}
