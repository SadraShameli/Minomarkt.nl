<?php

declare(strict_types=1);

namespace App\Product;

use App\Core\Bootable;

final class CategoryUpkeep implements Bootable
{
    private const string ORDER = 'order';

    /** @var array<int, array{name: string, homeName: string}> */
    private array $before = [];

    public function boot(): void
    {
        add_action('created_' . ProductTaxonomy::Category->value, [$this, 'placeLast']);
        add_action('edit_terms', [$this, 'beforeChange'], 10, 2);
        add_action('edited_' . ProductTaxonomy::Category->value, [$this, 'followNewName']);
    }

    public function placeLast(int $termId): void
    {
        if ((int) get_term_meta($termId, self::ORDER, true) > 0) {
            return;
        }

        $terms = get_terms(['taxonomy' => ProductTaxonomy::Category->value, 'hide_empty' => false, 'fields' => 'ids']);
        $orders = array_map(static fn (mixed $id): int => (int) get_term_meta((int) $id, self::ORDER, true), is_array($terms) ? $terms : []);
        update_term_meta($termId, self::ORDER, max([0, ...$orders]) + 1);
    }

    public function beforeChange(int $termId, string $taxonomy): void
    {
        $term = $taxonomy === ProductTaxonomy::Category->value ? get_term($termId, $taxonomy) : null;
        if ($term instanceof \WP_Term) {
            $this->before[$termId] = ['name' => $term->name, 'homeName' => CategoryField::HomeName->text($term)];
        }
    }

    public function followNewName(int $termId): void
    {
        $before = $this->before[$termId] ?? null;
        $term = get_term($termId, ProductTaxonomy::Category->value);
        if ($before === null || !$term instanceof \WP_Term || $term->name === $before['name']) {
            return;
        }

        if ($before['homeName'] !== '' && CategoryField::HomeName->text($term) === $before['homeName']) {
            update_term_meta($termId, CategoryField::HomeName->value, '');
        }
    }
}
