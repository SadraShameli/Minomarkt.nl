<?php

declare(strict_types=1);

namespace App\Missing;

enum MissingDish: string
{
    case Pizza = 'pizza';
    case TurkishPizza = 'turkse-pizza';
    case Baklava = 'baklava';

    private const string FOLDER = 'missing/';

    public function label(): string
    {
        return match ($this) {
            self::Pizza => __('pizza', 'minomarkt'),
            self::TurkishPizza => __('Turkse pizza', 'minomarkt'),
            self::Baklava => __('baklava', 'minomarkt'),
        };
    }

    public function drawing(): string
    {
        return self::FOLDER . $this->value;
    }

    public function drawingUrl(): string
    {
        return get_theme_file_uri('/assets/icons/' . $this->drawing() . '.svg');
    }
}
