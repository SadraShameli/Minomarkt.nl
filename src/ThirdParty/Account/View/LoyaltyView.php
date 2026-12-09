<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class LoyaltyView
{
    /**
     * @param array<int, array{label: string, points: int, valueHtml: string, date: string, orderNumber: string, orderUrl: string}> $entries
     * @param list<array{points: int, valueHtml: string, orderNumber: string, orderUrl: string}> $pending
     */
    public function __construct(
        public bool $enabled,
        public int $balance,
        public string $valueHtml,
        public array $entries,
        public string $pointsPerEuro,
        public int $rewardPoints,
        public string $rewardValueHtml,
        public int $pointsToReward,
        public int $progressPercent,
        public string $redeemValueHtml,
        public array $pending = [],
    ) {
    }
}
