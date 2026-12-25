<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Product\ProductTaxonomy;

final readonly class KnownTerm
{
    public function __construct(
        public ProductTaxonomy $taxonomy,
        public string $slug,
    ) {
    }

    public function name(): string
    {
        return $this->taxonomy->value . '/' . $this->slug;
    }

    public function find(): ?\WP_Term
    {
        $term = get_term_by('slug', $this->slug, $this->taxonomy->value);

        return $term instanceof \WP_Term ? $term : null;
    }

    public function get(): \WP_Term
    {
        return $this->find() ?? throw new \RuntimeException(sprintf('"%s" does not exist.', $this->name()));
    }
}
