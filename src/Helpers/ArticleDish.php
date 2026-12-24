<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Homepage\Dish;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final readonly class ArticleDish
{
    private function __construct(
        public Dish $dish,
        public bool $hasAllergenConflict,
    ) {
    }

    /**
     * @param ProductCard $card
     */
    public static function fromCard(array $card): ?self
    {
        $dish = Dish::fromCard($card);

        return $dish !== null ? new self($dish, $card['hasAllergenConflict']) : null;
    }
}
