<?php

declare(strict_types=1);

namespace App\Homepage;

final readonly class DishGroup
{
    /**
     * @param non-empty-list<Dish> $dishes
     */
    public function __construct(
        public DishCategory $category,
        public array $dishes,
    ) {
    }
}
