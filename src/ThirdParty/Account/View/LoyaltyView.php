<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class LoyaltyView
{
    /**
     * @param list<LoyaltyRow> $rows
     */
    public function __construct(
        public int $balance,
        public string $value,
        public LoyaltyGoal $goal,
        public LoyaltyRules $rules,
        public array $rows,
        public OrderListPager $pager,
        public string $overviewId,
        public string $orderUrl,
    ) {
    }
}
