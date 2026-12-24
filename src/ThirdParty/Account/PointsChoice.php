<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\ThirdParty\Loyalty\LedgerEntryType;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\PendingOrderPoints;

enum PointsChoice: string
{
    case Earned = 'gespaard';
    case Redeemed = 'ingewisseld';

    public function type(): LedgerEntryType
    {
        return match ($this) {
            self::Earned => LedgerEntryType::Earned,
            self::Redeemed => LedgerEntryType::Redeemed,
        };
    }

    public function includes(PendingOrderPoints|LoyaltyEntry $item): bool
    {
        return $item instanceof PendingOrderPoints ? $this === self::Earned : $item->type === $this->type();
    }

    /**
     * @return array<string, string>
     */
    public static function labels(): array
    {
        return array_combine(
            array_column(self::cases(), 'value'),
            array_map(static fn (self $choice): string => $choice->type()->label(), self::cases()),
        );
    }
}
