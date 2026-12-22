<?php

declare(strict_types=1);

namespace App\Homepage;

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

    public static function fromBlock(HomeBlock $counter): ?self
    {
        foreach ($counter->rows('items', 'number', 'text') as $row) {
            if (is_numeric($row['number']) && mb_stripos($row['text'], 'google') !== false) {
                return new self((float) $row['number'], str_replace('.', ',', $row['number']) . ' ' . $row['text']);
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
