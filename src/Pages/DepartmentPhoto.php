<?php

declare(strict_types=1);

namespace App\Pages;

enum DepartmentPhoto: string
{
    case Groceries = 'groceries';
    case Butcher = 'butcher';

    private const string FOLDER = '/assets/images/store/';

    private const int SMALL_WIDTH = 800;

    public static function forDrawing(?Drawing $drawing): ?self
    {
        return match ($drawing) {
            Drawing::Groceries => self::Groceries,
            Drawing::Butcher => self::Butcher,
            default => null,
        };
    }

    public function width(): int
    {
        return match ($this) {
            self::Groceries => 1600,
            self::Butcher => 1500,
        };
    }

    public function height(): int
    {
        return match ($this) {
            self::Groceries => 900,
            self::Butcher => 960,
        };
    }

    public function alt(): string
    {
        return match ($this) {
            self::Groceries => __('Schappen vol boodschappen in onze winkel', 'minomarkt'),
            self::Butcher => __('Vers vlees in de vitrine van de slager', 'minomarkt'),
        };
    }

    public function url(): string
    {
        return $this->file($this->width());
    }

    public function srcset(): string
    {
        return implode(', ', array_map(
            fn (int $width): string => sprintf('%s %dw', $this->file($width), $width),
            [self::SMALL_WIDTH, $this->width()],
        ));
    }

    private function file(int $width): string
    {
        return get_theme_file_uri(sprintf('%s%s-%d.webp', self::FOLDER, $this->value, $width));
    }
}
