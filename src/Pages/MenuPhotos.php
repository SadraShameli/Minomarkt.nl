<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

enum MenuPhotos
{
    case Opening;
    case Order;

    /**
     * @return list<Image>
     */
    public function all(): array
    {
        return array_values(array_filter(array_map(DishPhoto::of(...), $this->dishes())));
    }

    /**
     * @return list<string>
     */
    private function dishes(): array
    {
        return match ($this) {
            self::Opening => ['mino-king-kebab-special', 'kalfsdoner', 'mino-burger-speciaal'],
            self::Order => ['mino-steak-special', 'chickenburger'],
        };
    }
}
