<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum MenuCategoryLayout: string
{
    case SizeColumns = 'size-columns';
    case TwoColumns = 'two-columns';
    case OneColumn = 'one-column';

    private const int LONGEST_COLUMN = 8;

    /**
     * @param list<MenuDish> $dishes
     */
    public static function for(array $dishes): self
    {
        $sizes = $dishes[0]->sizeLabels();

        return match (true) {
            count($sizes) > 1 && array_all($dishes, static fn (MenuDish $dish): bool => $dish->sizeLabels() === $sizes) => self::SizeColumns,
            count($dishes) > self::LONGEST_COLUMN => self::TwoColumns,
            default => self::OneColumn,
        };
    }
}
