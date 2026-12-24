<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

enum MenuPhotos: int
{
    case Opening = 3;
    case Order = 2;

    public const string FIELD = 'dishes';

    /**
     * @return list<Image>
     */
    public function of(?PageBlock $block): array
    {
        return array_slice(array_values(DishPhoto::chosen($block?->values(self::FIELD) ?? [])), 0, $this->value);
    }
}
