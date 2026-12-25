<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\Bundle;

final readonly class BundleCard
{
    private const array LIST_TONES = [BundleCardTone::Sand, BundleCardTone::Dark, BundleCardTone::Terra];

    private const array ROW_TONES = [BundleCardTone::Sand, BundleCardTone::Dark];

    private function __construct(
        public BundleView $bundle,
        public BundleCardTone $tone,
        public bool $isWide = false,
        public bool $isFlipped = false,
        public ?int $squareImageId = null,
        public bool $isAlone = false,
    ) {
    }

    /**
     * @param list<Bundle> $bundles
     * @return list<self>
     */
    public static function inList(array $bundles): array
    {
        $group = count(self::LIST_TONES);
        $last = count($bundles) - 1;
        $cards = [];
        foreach ($bundles as $index => $bundle) {
            $place = $index % $group;
            $isWide = $place === 0 || ($place === 1 && $index === $last);
            $cards[] = new self(
                BundleView::of($bundle),
                self::LIST_TONES[$place],
                isWide: $isWide,
                isFlipped: $index % ($group * 2) === $group,
                squareImageId: $isWide ? $bundle->squareImageId() : null,
            );
        }

        return $cards;
    }

    private static function alone(Bundle $bundle): self
    {
        return new self(BundleView::of($bundle), BundleCardTone::Sand, isWide: true, squareImageId: $bundle->squareImageId(), isAlone: true);
    }

    /**
     * @param list<Bundle> $bundles
     * @param non-empty-list<BundleCardTone> $tones
     * @return list<self>
     */
    public static function inRow(array $bundles, array $tones = self::ROW_TONES): array
    {
        if (count($bundles) === 1) {
            return [self::alone($bundles[0])];
        }

        $cards = [];
        foreach ($bundles as $index => $bundle) {
            $cards[] = new self(BundleView::of($bundle), $tones[$index % count($tones)]);
        }

        return $cards;
    }
}
