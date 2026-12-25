<?php

declare(strict_types=1);

namespace App\Product;

use App\Schema\RestrictedDiet;

enum ProductLabel: string
{
    case Vegetarian = 'vegetarian';
    case Spicy = 'spicy';

    /**
     * @return list<self>
     */
    public static function forProduct(int $productId): array
    {
        return array_values(array_filter(
            self::cases(),
            static fn (self $label): bool => has_term($label->termSlug(), $label->taxonomy()->value, $productId),
        ));
    }

    /**
     * @param list<string> $slugs
     * @return list<self>
     */
    public static function ofSlugs(array $slugs): array
    {
        return array_values(array_filter(self::cases(), static fn (self $label): bool => in_array($label->termSlug(), $slugs, true)));
    }

    public function taxonomy(): ProductTaxonomy
    {
        return match ($this) {
            self::Vegetarian => ProductTaxonomy::Diet,
            self::Spicy => ProductTaxonomy::Tag,
        };
    }

    public function termSlug(): string
    {
        return match ($this) {
            self::Vegetarian => RestrictedDiet::VEGETARIAN->termSlug(),
            self::Spicy => 'pittig',
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Vegetarian => __('Vegetarisch', 'minomarkt'),
            self::Spicy => __('Pittig', 'minomarkt'),
        };
    }

    public function icon(): string
    {
        return match ($this) {
            self::Vegetarian => 'leaf',
            self::Spicy => 'fire',
        };
    }
}
