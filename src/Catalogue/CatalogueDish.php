<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Product\ProductLabel;
use App\Product\ProductTaxonomy;

final readonly class CatalogueDish
{
    /**
     * @param array<string, list<\WP_Term>> $terms
     * @param array<string, list<string>> $reach
     */
    private function __construct(
        public \WP_Post $post,
        private array $terms,
        private array $reach,
    ) {
    }

    public static function of(\WP_Post $post): self
    {
        $terms = [];
        $reach = [];
        foreach (ProductTaxonomy::cases() as $taxonomy) {
            $found = get_the_terms($post, $taxonomy->value);
            $terms[$taxonomy->value] = is_array($found) ? array_values($found) : [];
            $reach[$taxonomy->value] = self::slugs($terms[$taxonomy->value], $taxonomy);
        }

        return new self($post, $terms, $reach);
    }

    /**
     * @return list<\WP_Term>
     */
    public function terms(ProductTaxonomy $taxonomy): array
    {
        return $this->terms[$taxonomy->value];
    }

    /**
     * @param list<string> $slugs
     */
    public function hasAny(ProductTaxonomy $taxonomy, array $slugs): bool
    {
        return $slugs === [] || array_intersect($slugs, $this->reach[$taxonomy->value]) !== [];
    }

    public function hasLabel(ProductLabel $label): bool
    {
        return $this->hasAny($label->taxonomy(), [$label->termSlug()]);
    }

    /**
     * @param list<\WP_Term> $terms
     * @return list<string>
     */
    private static function slugs(array $terms, ProductTaxonomy $taxonomy): array
    {
        $slugs = array_column($terms, 'slug');
        foreach ($terms as $term) {
            foreach ($term->parent > 0 ? get_ancestors($term->term_id, $taxonomy->value, 'taxonomy') : [] as $ancestorId) {
                $ancestor = get_term($ancestorId, $taxonomy->value);
                if ($ancestor instanceof \WP_Term) {
                    $slugs[] = $ancestor->slug;
                }
            }
        }

        return array_values(array_unique($slugs));
    }
}
