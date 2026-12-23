<?php

declare(strict_types=1);

namespace App\Photos;

use App\Helpers\HtmlText;
use App\Pages\Drawing;

enum ThemePhoto: string implements Photo
{
    case Shop = 'home/shop';
    case Catering = 'home/catering';
    case Groceries = 'store/groceries';
    case Butcher = 'store/butcher';
    case Front = 'contact/front';

    private const string FILE = '/assets/images/%s-%d.%s';

    private const string WEBP = 'webp';

    private const string AVIF = 'avif';

    public static function forDrawing(?Drawing $drawing): ?self
    {
        return match ($drawing) {
            Drawing::Groceries => self::Groceries,
            Drawing::Butcher => self::Butcher,
            default => null,
        };
    }

    public function src(): string
    {
        return $this->url($this->width(), self::WEBP);
    }

    public function srcset(): string
    {
        return $this->sources(self::WEBP);
    }

    public function avifSrcset(): string
    {
        return $this->sources(self::AVIF);
    }

    public function width(): int
    {
        return max($this->widths());
    }

    public function height(): int
    {
        return match ($this) {
            self::Shop => 1125,
            self::Catering => 1800,
            self::Groceries => 900,
            self::Butcher => 960,
            self::Front => 600,
        };
    }

    public function alt(): string
    {
        return match ($this) {
            self::Shop => __('Achter de toonbank bij Mino Grill & Toast', 'minomarkt'),
            self::Catering => sprintf(__('Döner aan de spit bij %s', 'minomarkt'), HtmlText::plain((string) get_bloginfo('name'))),
            self::Groceries => __('Schappen vol boodschappen in onze winkel', 'minomarkt'),
            self::Butcher => __('Vers vlees in de vitrine van de slager', 'minomarkt'),
            self::Front => __('De gevel van onze winkel in winkelcentrum De Mare', 'minomarkt'),
        };
    }

    /**
     * @return non-empty-list<int>
     */
    private function widths(): array
    {
        return match ($this) {
            self::Shop => [800, 1100, 1400, 2000],
            self::Catering => [480, 800, 1100, 1350],
            self::Groceries => [480, 800, 1200, 1600],
            self::Butcher => [480, 800, 1150, 1500],
            self::Front => [480, 840],
        };
    }

    private function sources(string $format): string
    {
        return implode(', ', array_map(
            fn (int $width): string => sprintf('%s %dw', $this->url($width, $format), $width),
            $this->widths(),
        ));
    }

    private function url(int $width, string $format): string
    {
        return get_theme_file_uri(sprintf(self::FILE, $this->value, $width, $format));
    }
}
