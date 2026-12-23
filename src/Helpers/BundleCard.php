<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\Bundle;

final readonly class BundleCard
{
    private const array LIST_TONES = [BundleCardTone::Sand, BundleCardTone::Dark, BundleCardTone::Terra];

    private const array ROW_TONES = [BundleCardTone::Sand, BundleCardTone::Dark];

    /**
     * @param array<string, mixed> $bundle
     */
    private function __construct(
        public array $bundle,
        public BundleCardTone $tone,
        public bool $isWide = false,
        public bool $isFlipped = false,
        public ?int $squareImageId = null,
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
            $cards[] = new self(
                BundleContext::build($bundle),
                self::LIST_TONES[$place],
                isWide: $place === 0 || ($place === 1 && $index === $last),
                isFlipped: $index % ($group * 2) === $group,
            );
        }

        return $cards;
    }

    public static function alone(Bundle $bundle): self
    {
        return new self(BundleContext::build($bundle), BundleCardTone::Sand, isWide: true, squareImageId: $bundle->squareImageId());
    }

    /**
     * @param list<Bundle> $bundles
     * @param non-empty-list<BundleCardTone> $tones
     * @return list<self>
     */
    public static function inRow(array $bundles, array $tones = self::ROW_TONES): array
    {
        $cards = [];
        foreach ($bundles as $index => $bundle) {
            $cards[] = new self(BundleContext::build($bundle), $tones[$index % count($tones)]);
        }

        return $cards;
    }
}
