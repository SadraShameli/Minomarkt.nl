<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Pages\PageBlock;

final readonly class StarRating
{
    private const int STARS = 5;

    private const float STAR_LEFT = 2.33;

    private const float STAR_WIDTH = 35.34;

    private function __construct(
        private float $value,
        public string $label,
    ) {
    }

    public static function fromBlock(PageBlock $counter): ?self
    {
        foreach ($counter->rows('items') as $row) {
            $number = $row->text('number');
            $text = $row->text('text');
            if (is_numeric($number) && mb_stripos($text, 'google') !== false) {
                return new self((float) $number, str_replace('.', ',', $number) . ' ' . $text);
            }
        }

        return null;
    }

    /**
     * @return list<float>
     */
    public function starWidths(): array
    {
        return array_map(
            fn (int $star): float => round(self::STAR_LEFT + self::STAR_WIDTH * min(1, max(0, $this->value - $star)), 2),
            range(0, self::STARS - 1),
        );
    }
}
