<?php

declare(strict_types=1);

namespace App\Product;

use App\Core\Content\PostStatus;

final readonly class DepositAuditQuery
{
    private const CATEGORY_TAXONOMY = 'product_cat';

    /** @var list<string> */
    private const STATUSES = [PostStatus::Publish->value, PostStatus::Private->value, PostStatus::Draft->value, PostStatus::Pending->value, PostStatus::Future->value];

    public function categoryExists(string $slug): bool
    {
        return $this->category($slug) !== null;
    }

    public function category(string $slug): ?\WP_Term
    {
        $term = get_term_by('slug', $slug, self::CATEGORY_TAXONOMY);

        return $term instanceof \WP_Term ? $term : null;
    }

    /** @return list<\WP_Term> */
    public function categories(): array
    {
        $terms = get_terms([
            'taxonomy' => self::CATEGORY_TAXONOMY,
            'hide_empty' => false,
            'orderby' => 'name',
        ]);

        return is_array($terms) ? array_values(array_filter($terms, static fn ($term): bool => $term instanceof \WP_Term)) : [];
    }

    public function report(string $category = ''): DepositAuditReport
    {
        $inCategory = $category === '' ? [] : array_flip($this->productIds(['category' => [$category]]));

        return new DepositAuditReport($this->rows($this->productIds([]), $inCategory), $category);
    }

    public function categoryReport(string $category): DepositAuditReport
    {
        $ids = $this->productIds(['category' => [$category]]);

        return new DepositAuditReport($this->rows($ids, array_flip($ids)), $category);
    }

    /**
     * @param list<int>       $ids
     * @param array<int,int>  $includeWithoutDeposit
     * @return list<DepositAuditRow>
     */
    private function rows(array $ids, array $includeWithoutDeposit): array
    {
        $rows = [];
        foreach ($ids as $productId) {
            $product = Product::find($productId);
            if ($product === null) {
                continue;
            }

            $class = $product->depositClass();
            if ($class === DepositClass::None && !isset($includeWithoutDeposit[$productId])) {
                continue;
            }

            $rows[] = new DepositAuditRow(
                productId: $product->id(),
                name: html_entity_decode($product->name(), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                price: (string) $product->wc()->get_price(),
                class: $class,
                optionGroups: count($product->optionGroupBindings()),
            );
        }

        return $rows;
    }

    /**
     * @param array<string, mixed> $query
     * @return list<int>
     */
    private function productIds(array $query): array
    {
        $productIds = wc_get_products(array_merge([
            'limit' => -1,
            'return' => 'ids',
            'status' => self::STATUSES,
        ], $query));

        return is_array($productIds) ? array_values(array_map('intval', $productIds)) : [];
    }
}
