<?php

declare(strict_types=1);

namespace App\Product;

enum CategoryPlace: string
{
    case Home = 'home';
    case Header = 'header';
    case Menu = 'menu';

    public function label(): string
    {
        return match ($this) {
            self::Home => 'Homepage, bij de gerechten',
            self::Header => 'Menubalk, onder Eten bestellen (links die je zelf in het menu zette, blijven staan)',
            self::Menu => 'Menukaart',
        };
    }

    public function shows(\WP_Term $category): bool
    {
        $hidden = CategoryField::HiddenPlaces->of($category);

        return !is_array($hidden) || !in_array($this->value, $hidden, true);
    }
}
