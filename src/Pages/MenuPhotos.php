<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

enum MenuPhotos
{
    case Opening;
    case Order;

    public const string FIELD = 'dishes';

    /**
     * @return list<Image>
     */
    public function of(?PageBlock $block): array
    {
        $photos = DishPhoto::chosen($block?->values(self::FIELD) ?? []);
        if (count($photos) < $this->places()) {
            $photos += DishPhoto::named($this->usualDishes());
        }

        return array_slice(array_values($photos), 0, $this->places());
    }

    public function places(): int
    {
        return count($this->usualDishes());
    }

    /**
     * @return list<string>
     */
    public function usualDishes(): array
    {
        return match ($this) {
            self::Opening => ['mino-king-kebab-special', 'kalfsdoner', 'mino-burger-speciaal'],
            self::Order => ['mino-steak-special', 'chickenburger'],
        };
    }
}
