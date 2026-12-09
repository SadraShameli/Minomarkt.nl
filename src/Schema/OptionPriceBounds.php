<?php

declare(strict_types=1);

namespace App\Schema;

use App\ThirdParty\Woo\ProductOptions\ResolvedOption;
use App\ThirdParty\Woo\ProductOptions\ResolvedOptionGroup;
use App\ThirdParty\Woo\ProductOptions\SelectionType;

final readonly class OptionPriceBounds
{
    public function __construct(
        public float $minimum,
    ) {
    }

    /**
     * @param array<int, ResolvedOptionGroup> $groups
     */
    public static function forGroups(array $groups): ?self
    {
        $minimum = 0.0;

        foreach ($groups as $group) {
            if ($group->condition !== null) {
                return null;
            }

            $bounds = self::forGroup($group);
            if ($bounds === null) {
                return null;
            }
            $minimum += $bounds->minimum;
        }

        return new self($minimum);
    }

    private static function forGroup(ResolvedOptionGroup $group): ?self
    {
        $prices = array_map(
            static fn (ResolvedOption $option): float => $option->priceDelta,
            array_values(array_filter($group->options, static fn (ResolvedOption $option): bool => $option->available)),
        );
        sort($prices, SORT_NUMERIC);

        $availableCount = count($prices);
        $maximumCount = $group->selectionType === SelectionType::Single ? min(1, $availableCount) : $availableCount;
        if ($group->maxSelections > 0) {
            $maximumCount = min($maximumCount, $group->maxSelections);
        }
        $minimumCount = max(1, $group->minSelections);
        if ($minimumCount > $maximumCount) {
            return $group->isRequired ? null : new self(0.0);
        }

        $minimum = $group->isRequired ? null : 0.0;
        $lowest = 0.0;

        for ($count = 1; $count <= $maximumCount; ++$count) {
            $lowest += $prices[$count - 1];
            if ($count < $minimumCount) {
                continue;
            }
            $minimum = $minimum === null ? $lowest : min($minimum, $lowest);
        }

        return $minimum === null ? null : new self($minimum);
    }
}
