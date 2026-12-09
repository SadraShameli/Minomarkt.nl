<?php

declare(strict_types=1);

namespace App\Product;

final readonly class ProductRating
{
    public const MAX_STARS = 5;

    public const CARD_MIN_RATINGS = 1;

    public function __construct(
        public float $average,
        public int $ratingCount,
        public int $reviewCount,
    ) {
    }

    public static function fromProduct(\WC_Product $product): self
    {
        return new self(
            (float) $product->get_average_rating(),
            (int) $product->get_rating_count(),
            (int) $product->get_review_count(),
        );
    }

    public function hasRatings(): bool
    {
        return $this->ratingCount > 0 && $this->average > 0;
    }

    public function showOnCard(): bool
    {
        return $this->hasRatings() && $this->ratingCount >= self::CARD_MIN_RATINGS;
    }

    public function stars(): int
    {
        return max(0, min(self::MAX_STARS, (int) round($this->average)));
    }

    /**
     * @return array{average: float, averageLabel: string, ratingCount: int, reviewCount: int, stars: int, hasRatings: bool, showOnCard: bool}
     */
    public function toArray(): array
    {
        return [
            'average' => $this->average,
            'averageLabel' => number_format_i18n($this->average, 1),
            'ratingCount' => $this->ratingCount,
            'reviewCount' => $this->reviewCount,
            'stars' => $this->stars(),
            'hasRatings' => $this->hasRatings(),
            'showOnCard' => $this->showOnCard(),
        ];
    }
}
